import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';
const { DEMO_PASSWORD:password }=parse(readFileSync('apps/api/.env','utf8'));
const base=process.env.TEST_API_URL || 'http://localhost:4000/api';
async function call(path,{ cookie,method='GET',body }={}) { const response=await fetch(base+path,{method,headers:{Origin:'http://localhost:3000',...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]}; }
async function login(account) { const result=await call('/auth/login',{method:'POST',body:{email:account+'@demo.societyos.test',password}});assert.equal(result.status,200);return result.cookie; }
test('Frontend additions preserve scope, ownership and provider settings',async t => {
  const resident=await login('resident11'); const other=await login('resident21'); const provider=await login('provider11'); const admin=await login('admin1');
  await t.test('selected society is checked on every scoped read',async () => { for(const path of ['/requests','/bookings','/dashboard','/providers','/campaigns','/reviews']) assert.equal((await call(path+'?societyId=demo-society-1',{cookie:resident})).status,403,path); for(const path of ['/users','/societies','/reports']) assert.equal((await call(path+'?societyId=demo-society-1',{cookie:admin})).status,403,path); });
  await t.test('booking and campaign detail endpoints enforce ownership',async () => { const bookings=await call('/bookings',{cookie:resident}); const id=bookings.body.items[0].id; assert.equal((await call('/bookings/'+id,{cookie:resident})).status,200); assert.equal((await call('/bookings/'+id,{cookie:other})).status,404); assert.equal((await call('/campaigns/demo-campaign-0',{cookie:resident})).status,200); assert.equal((await call('/campaigns/demo-campaign-0',{cookie:other})).status,404); });
  await t.test('quotes and feedback endpoints restrict roles and data',async () => { const quotes=await call('/quotes',{cookie:provider}); assert.equal(quotes.status,200); assert.ok(quotes.body.items.length); assert.equal((await call('/quotes',{cookie:resident})).status,403); const reviews=await call('/reviews',{cookie:provider}); assert.equal(reviews.status,200); assert.ok(reviews.body.items.every(item=>!('residentId' in item))); });
  await t.test('provider categories, availability and pending coverage persist',async () => {
    const options=(await call('/public/options')).body; const email=`frontend-provider-${Date.now()}@demo.societyos.test`;
    const form=new FormData();form.append('details',JSON.stringify({name:'Frontend integration provider',email,password,role:'PROVIDER',societyId:'demo-society-0',businessName:'Frontend integration services',categoryIds:[options.categories[0].id]}));
    form.append('cnic',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')],{type:'image/png'}),'Synthetic CNIC.png');
    const registered=await fetch(base+'/auth/register',{method:'POST',headers:{Origin:'http://localhost:3000'},body:form}); assert.equal(registered.status,201);
    const signed=await call('/auth/login',{method:'POST',body:{email,password}});assert.equal(signed.status,200);const cookie=signed.cookie;
    assert.equal((await call('/profile',{cookie,method:'PATCH',body:{name:'Frontend integration provider',categoryIds:[options.categories[1].id],available:false}})).status,200);
    const me=(await call('/auth/me',{cookie})).body.user; assert.equal(me.provider.available,false);assert.equal(me.provider.categories[0].categoryId,options.categories[1].id);
    assert.equal((await call('/profile',{cookie,method:'PATCH',body:{name:me.name,categoryIds:['not-a-category']}})).status,400);
    const coverage=await call('/profile/coverage',{cookie,method:'POST',body:{societyId:'demo-society-1'}});assert.equal(coverage.status,200);assert.equal(coverage.body.item.status,'PENDING');
    assert.equal((await call('/providers/eligibility/'+coverage.body.item.id,{cookie,method:'PATCH',body:{status:'VERIFIED',reason:'Self approval must be refused'}})).status,403);
    assert.equal((await call('/requests?societyId=demo-society-1',{cookie})).status,403);
  });
});
