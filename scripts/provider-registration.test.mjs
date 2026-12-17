import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';

const env=parse(readFileSync('apps/api/.env','utf8'));
if(env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(new URL(env.DATABASE_URL).hostname)) throw new Error('Local development tests only.');
const base=(process.env.TEST_API_URL||'http://localhost:4000/api')+'/v1';const origin=env.WEB_ORIGIN||'http://localhost:3000';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
const email=()=>`synthetic-cnic-signup-${randomUUID()}@demo.societyos.test`;
async function signup(path,details,{bytes=png,type='image/png',file=true,json=false,second=false,malformed=false}={}) {
  const body=new FormData();body.append('details',malformed?'{broken':JSON.stringify(details));
  if(file)body.append('cnic',new Blob([bytes],{type}),'Synthetic CNIC.png');
  if(second)body.append('cnic',new Blob([png],{type:'image/png'}),'Extra.png');
  return fetch(base+path,{method:'POST',headers:{Origin:origin,...(json?{'Content-Type':'application/json'}:{})},body:json?JSON.stringify(details):body});
}
test('provider signup requires an atomic private CNIC upload; resident signup does not',async t=>{
  const db=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}}});
  try {
    const options=(await(await fetch(base+'/public/options')).json()).data;
    const society=options.societies.find(item=>item.id==='demo-society-0');
    const input=()=>({name:'Synthetic CNIC registration',email:email(),password:env.DEMO_PASSWORD,role:'PROVIDER',societyId:society.id,businessName:'Synthetic CNIC services',categoryIds:[options.categories[0].id]});
    await t.test('missing CNIC fails for versioned and legacy provider signup without creating an account',async()=>{
      for(const path of ['/auth/register/provider','/auth/register']) {
        const details=input();assert.equal((await signup(path,details,{json:true})).status,422);
        assert.equal(await db.user.count({where:{email:details.email}}),0);
      }
      const details=input();assert.equal((await signup('/auth/register/provider',details,{file:false})).status,422);assert.equal(await db.user.count({where:{email:details.email}}),0);
    });
    await t.test('invalid, oversized, extra and malformed uploads leave no partial account',async()=>{
      for(const settings of [{bytes:Buffer.from('%PDF-1.7 synthetic'),type:'application/pdf'},{type:'image/jpeg'},{bytes:Buffer.alloc(5*1024*1024+1)},{second:true},{malformed:true}]) {
        const details=input();assert.equal((await signup('/auth/register/provider',details,settings)).status,settings.bytes?.length>5*1024*1024?413:422);
        assert.equal(await db.user.count({where:{email:details.email}}),0);
      }
    });
    await t.test('residents register without CNIC and cannot submit CNIC through their registration alias',async()=>{
      const details={...input(),role:'RESIDENT',unitId:society.units[0].id};
      assert.equal((await signup('/auth/register/resident',details)).status,422);assert.equal(await db.user.count({where:{email:details.email}}),0);
      assert.equal((await signup('/auth/register/resident',details,{json:true})).status,201);
      const resident=await db.user.findUniqueOrThrow({where:{email:details.email}});assert.equal(await db.userImage.count({where:{userId:resident.id,kind:'CNIC'}}),0);
    });
    let provider;
    await t.test('valid signup stores exact private image bytes together with a pending provider and audit',async()=>{
      const details={...input(),role:'SUPER_ADMIN'};
      const response=await signup('/auth/register/provider',details);assert.equal(response.status,201);provider=(await response.json()).data.user;assert.equal(provider.role,'PROVIDER');
      const image=await db.userImage.findUniqueOrThrow({where:{userId_kind:{userId:provider.id,kind:'CNIC'}}});assert.deepEqual(Buffer.from(image.data),png);assert.equal(image.sha256,createHash('sha256').update(png).digest('hex'));
      const eligibility=await db.providerSocietyEligibility.findFirstOrThrow({where:{provider:{userId:provider.id}}});assert.equal(eligibility.status,'PENDING');
      assert.equal(await db.auditLog.count({where:{actorId:provider.id,entityId:image.id,action:'CNIC_IMAGE_UPLOADED'}}),1);
      const login=await fetch(base+'/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:details.email,password:env.DEMO_PASSWORD})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
      const me=(await(await fetch(base+'/auth/me',{headers:{Cookie:cookie}})).json()).data.user;assert.equal(me.images.find(item=>item.kind==='CNIC').id,image.id);
      assert.equal((await fetch(base+'/profile/images/CNIC/content')).status,401);
    });
    await t.test('duplicate registration creates no extra account, CNIC or provider rows',async()=>{
      const before=await db.userImage.count();const response=await signup('/auth/register/provider',{...input(),email:provider.email});assert.equal(response.status,409);
      assert.equal(await db.user.count({where:{email:provider.email}}),1);assert.equal(await db.userImage.count(),before);
    });
  } finally {await db.$disconnect();}
});
