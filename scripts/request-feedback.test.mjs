import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const env=parse(readFileSync('apps/api/.env','utf8'));
if(env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(new URL(env.DATABASE_URL).hostname))throw new Error('Local development fixtures only.');
const base=(process.env.TEST_API_URL||'http://localhost:4000/api')+'/v1';const origin='http://localhost:3000';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
const mp4=readFileSync('scripts/fixtures/synthetic-request.mp4');const webm=readFileSync('scripts/fixtures/synthetic-request.webm');
async function call(path,cookie,method='GET',body) {const response=await fetch(base+path,{method,headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};}
async function upload(id,cookie,bytes,type) {const body=new FormData();body.append('file',new Blob([bytes],{type}),'Synthetic evidence'+(type==='video/mp4'?'.mp4':type==='video/webm'?'.webm':'.png'));const response=await fetch(base+`/requests/${id}/media`,{method:'POST',headers:{Origin:origin,Cookie:cookie},body});return {status:response.status,body:await response.json()};}

test('private pre-quotation media and completed-job feedback are scoped end to end',async t=>{
 const db=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}}});
 try {
  const template=await db.user.findUniqueOrThrow({where:{email:'super@demo.societyos.test'},select:{passwordHash:true}});
  const category=await db.serviceCategory.findFirstOrThrow({where:{active:true}});
  const societyA=await db.society.create({data:{name:'Synthetic feedback A '+randomUUID(),address:'Fictional test location',units:{create:{label:'Test A-1'}}},include:{units:true}});
  const societyB=await db.society.create({data:{name:'Synthetic feedback B '+randomUUID(),address:'Fictional test location',units:{create:{label:'Test B-1'}}},include:{units:true}});
  async function actor(role,society,{verified=true,coverageBoth=false}={}) {
   const user=await db.user.create({data:{name:'Synthetic feedback '+role,email:`synthetic-feedback-${randomUUID()}@demo.societyos.test`,passwordHash:template.passwordHash,role,...(role==='PROVIDER'?{provider:{create:{businessName:'Synthetic service '+randomUUID(),description:'Synthetic feedback fixture',categories:{create:{categoryId:category.id}},eligibility:{create:[{societyId:society.id,status:verified?'VERIFIED':'PENDING'},...(coverageBoth?[{societyId:societyB.id,status:'VERIFIED'}]:[])]}}}}:{memberships:{create:{societyId:society.id,unitId:society.units[0].id,approved:true,status:'APPROVED'}}})},include:{provider:true}});
   const signed=await call('/auth/login',null,'POST',{email:user.email,password:env.DEMO_PASSWORD});assert.equal(signed.status,200);return {...user,cookie:signed.cookie};
  }
  const resident=await actor('RESIDENT',societyA),otherResident=await actor('RESIDENT',societyB),admin=await actor('SOCIETY_ADMIN',societyA),otherAdmin=await actor('SOCIETY_ADMIN',societyB);
  const provider=await actor('PROVIDER',societyA,{coverageBoth:true}),competitor=await actor('PROVIDER',societyA),pending=await actor('PROVIDER',societyA,{verified:false});
  const superAdmin=(await call('/auth/login',null,'POST',{email:'super@demo.societyos.test',password:env.DEMO_PASSWORD})).cookie;
  async function request(title) {const result=await call('/requests',resident.cookie,'POST',{societyId:societyA.id,categoryId:category.id,title,description:'Synthetic service request for media and feedback.'});assert.equal(result.status,201);return result.body.data.id;}
  async function quote(id,who) {const result=await call(`/requests/${id}/quotes`,who.cookie,'POST',{amount:1000,scope:'Synthetic quote only',exclusions:'No real work',durationHours:1,proposedAt:new Date(Date.now()+86400000).toISOString()});assert.equal(result.status,201);return result.body.data.id;}
  async function complete(id) {for(const status of ['ACCEPTED','IN_PROGRESS','COMPLETED'])assert.equal((await call(`/bookings/${id}/status`,provider.cookie,'PATCH',{status})).status,200);}
  const requestId=await request('Synthetic AC evidence '+randomUUID());let imageId,videoId,bookingId,secondBooking;
  await t.test('eligible verified providers preview photos and videos before making a quotation; admins cannot',async()=>{
   for(const [bytes,type] of [[png,'image/png'],[mp4,'video/mp4'],[webm,'video/webm']]) {const saved=await upload(requestId,resident.cookie,bytes,type);assert.equal(saved.status,201);if(type==='image/png')imageId=saved.body.data.id;if(type==='video/mp4')videoId=saved.body.data.id;}
   for(const who of [resident,provider,competitor]) {const list=await call(`/requests/${requestId}/media`,who.cookie);assert.equal(list.status,200);assert.equal(list.body.data.length,3);assert.equal((await fetch(base+`/media/${imageId}/preview`,{headers:{Cookie:who.cookie}})).status,200);}
   for(const cookie of [admin.cookie,otherAdmin.cookie,otherResident.cookie,pending.cookie,superAdmin]) {assert.equal((await call(`/requests/${requestId}/media`,cookie)).status,404);for(const mode of ['content','preview'])assert.equal((await fetch(base+`/media/${videoId}/${mode}`,{headers:{Cookie:cookie}})).status,404);}
   const video=await fetch(base+`/media/${videoId}/preview`,{headers:{Cookie:provider.cookie,Range:'bytes=0-15'}});assert.equal(video.status,206);assert.equal(video.headers.get('content-type'),'video/mp4');assert.match(video.headers.get('cache-control'),/no-store/);assert.equal(video.headers.get('cross-origin-resource-policy'),'same-site');assert.deepEqual(Buffer.from(await video.arrayBuffer()),mp4.subarray(0,16));
  });
  await t.test('eligibility, availability, category and invitation checks also protect direct preview URLs',async()=>{
   await db.providerProfile.update({where:{id:provider.provider.id},data:{available:false}});assert.equal((await call(`/requests/${requestId}/media`,provider.cookie)).status,404);await db.providerProfile.update({where:{id:provider.provider.id},data:{available:true}});
   await db.providerSocietyEligibility.update({where:{providerId_societyId:{providerId:provider.provider.id,societyId:societyA.id}},data:{status:'SUSPENDED'}});assert.equal((await fetch(base+`/media/${imageId}/preview`,{headers:{Cookie:provider.cookie}})).status,404);await db.providerSocietyEligibility.update({where:{providerId_societyId:{providerId:provider.provider.id,societyId:societyA.id}},data:{status:'VERIFIED'}});
   await db.providerServiceCategory.delete({where:{providerId_categoryId:{providerId:provider.provider.id,categoryId:category.id}}});assert.equal((await call(`/requests/${requestId}/media`,provider.cookie)).status,404);await db.providerServiceCategory.create({data:{providerId:provider.provider.id,categoryId:category.id}});
   const late=await actor('PROVIDER',societyA);assert.equal((await call(`/requests/${requestId}/media`,late.cookie)).status,404);
  });
  await t.test('video uploads have separate size limits and MIME checks',async()=>{
   const padding=Buffer.alloc(6*1024*1024);padding.writeUInt32BE(padding.length,0);padding.write('free',4);assert.equal((await upload(requestId,resident.cookie,Buffer.concat([mp4,padding]),'video/mp4')).status,201);
   assert.equal((await upload(requestId,resident.cookie,mp4,'image/png')).status,422);
   const tooLarge=Buffer.alloc(25*1024*1024+1);mp4.copy(tooLarge);assert.equal((await upload(requestId,resident.cookie,tooLarge,'video/mp4')).status,413);
  });
  await t.test('booking selection restricts evidence to the resident and selected verified provider',async()=>{
   const selected=await quote(requestId,provider);await quote(requestId,competitor);
   const result=await call(`/quotes/${selected}/select`,resident.cookie,'POST');assert.equal(result.status,201);bookingId=result.body.data.id;
   assert.equal((await call(`/requests/${requestId}/media`,provider.cookie)).status,200);assert.equal((await call(`/requests/${requestId}/media`,competitor.cookie)).status,404);assert.equal((await upload(requestId,resident.cookie,png,'image/png')).status,409);
   assert.equal((await call(`/bookings/${bookingId}/review`,resident.cookie,'POST',{rating:5,comment:'Too early'})).status,404);
   await complete(bookingId);
  });
  await t.test('only the job owner can rate completed work, with one review under concurrent submissions',async()=>{
   for(const who of [provider,admin])assert.equal((await call(`/bookings/${bookingId}/review`,who.cookie,'POST',{rating:5,comment:'Invalid reviewer'})).status,403);
   assert.equal((await call(`/bookings/${bookingId}/review`,otherResident.cookie,'POST',{rating:5,comment:'Not my job'})).status,404);
   assert.equal((await call(`/bookings/${bookingId}/review`,resident.cookie,'POST',{rating:6,comment:'Invalid rating'})).status,422);
   const results=await Promise.all([1,2].map(()=>call(`/bookings/${bookingId}/review`,resident.cookie,'POST',{rating:5,comment:'Synthetic excellent AC service'})));assert.deepEqual(results.map(item=>item.status).sort(),[201,409]);
   assert.equal(await db.review.count({where:{bookingId}}),1);
   const second=await request('Synthetic second completed job '+randomUUID());const offer=await quote(second,provider);secondBooking=(await call(`/quotes/${offer}/select`,resident.cookie,'POST')).body.data.id;await complete(secondBooking);
  });
  await t.test('actual React media, star-review and rating screens work for the three affected roles',async()=>{
   const previewRequest=await request('Synthetic before-quote preview '+randomUUID());
   assert.equal((await upload(previewRequest,resident.cookie,png,'image/png')).status,201);assert.equal((await upload(previewRequest,resident.cookie,mp4,'video/mp4')).status,201);
   const dom=new JSDOM('<div id="root"></div>',{url:origin});const nativeFetch=globalThis.fetch;let cookie=resident.cookie,root;
   Object.assign(globalThis,{window:dom.window,document:dom.window.document,FormData:dom.window.FormData,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});window.scrollTo=()=>{};
   globalThis.fetch=(url,options={})=>{const headers=new Headers(options.headers);headers.set('Origin',origin);headers.set('Cookie',cookie);return nativeFetch(url,{...options,headers});};
   mkdirSync('.local-tests',{recursive:true});const output=resolve('.local-tests/request-feedback-dom.mjs');await build({entryPoints:['scripts/frontend-test-entry.jsx'],outfile:output,bundle:true,platform:'node',format:'esm',jsx:'automatic',packages:'external',define:{'import.meta.env.VITE_API_URL':JSON.stringify(base)}});
   const {act,mount,clearQueryCache}=await import(pathToFileURL(output));const container=document.getElementById('root');
   async function until(check){const deadline=Date.now()+8000;while(Date.now()<deadline){if(check())return;await act(async()=>{await new Promise(resolve=>setTimeout(resolve,25));});}assert.fail('UI did not settle: '+container.textContent.slice(-1000));}
   async function show(who,path){if(root)await act(async()=>root.unmount());cookie=who.cookie;clearQueryCache();await act(async()=>{root=mount(container,path);});await until(()=>container.querySelector('.society-selector select')?.options.length);const select=container.querySelector('.society-selector select');if([...select.options].some(item=>item.value===societyA.id)&&select.value!==societyA.id)await act(async()=>{select.value=societyA.id;select.dispatchEvent(new window.Event('change',{bubbles:true}));});}
   try {
    await show(provider,`/provider/requests/${previewRequest}`);await until(()=>container.querySelector('.private-files video')&&container.querySelector('.private-files img'));assert.ok(container.querySelector('video').controls);assert.ok(container.querySelector('textarea[name="scope"]'),'media is visible while the quotation form is available');
    await show(competitor,`/provider/requests/${requestId}`);await until(()=>container.querySelector('.request-detail-panel'));assert.equal(container.querySelector('.private-files'),null);
    await show(admin,`/society-admin/requests/${requestId}`);await until(()=>container.querySelector('.request-detail-panel'));assert.equal(container.querySelector('.private-files'),null);
    await show(resident,`/resident/bookings/${secondBooking}`);await until(()=>container.querySelector('.booking-review-form'));
    assert.equal(container.querySelectorAll('input[name="rating"]').length,5);await act(async()=>container.querySelector('input[name="rating"][value="3"]').click());
    const comment=container.querySelector('.booking-review-form textarea');await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(comment,'Synthetic three-star follow-up service');comment.dispatchEvent(new window.Event('input',{bubbles:true}));comment.form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));});
    await until(()=>container.querySelector('.submitted-review')?.textContent.includes('Synthetic three-star follow-up service'));assert.equal(container.querySelector('.booking-review-form'),null);
    await show(provider,'/provider/profile');await until(()=>container.querySelector('.provider-feedback')?.textContent.includes('Synthetic three-star follow-up service'));assert.match(container.querySelector('.provider-feedback').textContent,/4\.0 \/ 5/);
    await show(admin,'/society-admin/provider-reviews');await until(()=>container.querySelector('.resource-card')?.textContent.includes('Synthetic three-star follow-up service'));assert.ok(container.querySelector(`.sidebar a[href="/society-admin/provider-reviews"]`));
   }finally{if(root)await act(async()=>root.unmount());globalThis.fetch=nativeFetch;dom.window.close();}
  });
  await t.test('profile ratings aggregate real reviews and society admins see only verified local feedback',async()=>{
   const own=await call(`/providers/${provider.provider.id}/reviews`,provider.cookie);assert.equal(own.status,200);assert.deepEqual(own.body.data.rating,{average:4,count:2});
   const local=await call(`/providers/${provider.provider.id}/reviews?societyId=${societyA.id}`,admin.cookie);assert.equal(local.body.data.total,2);assert.ok(local.body.data.reviews.every(review=>review.booking.request.society.id===societyA.id));assert.ok(!JSON.stringify(local.body).includes(resident.email));
   const foreign=await call(`/providers/${provider.provider.id}/reviews`,otherAdmin.cookie);assert.equal(foreign.body.data.total,0);assert.deepEqual(foreign.body.data.rating,{average:null,count:0});
   assert.equal((await call(`/providers/${provider.provider.id}/reviews`,competitor.cookie)).status,404);
   const listing=await call(`/providers?societyId=${societyA.id}`,admin.cookie);assert.deepEqual(listing.body.data.find(item=>item.id===provider.provider.id).rating,{average:4,count:2});
   await db.providerSocietyEligibility.update({where:{providerId_societyId:{providerId:provider.provider.id,societyId:societyA.id}},data:{status:'SUSPENDED'}});
   assert.equal((await call(`/providers/${provider.provider.id}/reviews`,admin.cookie)).status,404);assert.equal((await call('/reviews',admin.cookie)).body.data.some(review=>review.booking.provider.id===provider.provider.id),false);
   await db.providerSocietyEligibility.update({where:{providerId_societyId:{providerId:provider.provider.id,societyId:societyA.id}},data:{status:'VERIFIED'}});
  });
 }finally{await db.$disconnect();}
});
