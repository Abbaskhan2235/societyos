import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { parse } from 'dotenv';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const env = parse(readFileSync('apps/api/.env','utf8'));
const base = process.env.TEST_API_URL || 'http://localhost:4000/api';
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost:3000' });
const nativeFetch = globalThis.fetch;
const NativeFormData = globalThis.FormData;
Object.assign(globalThis, { window: dom.window, document: dom.window.document, FormData: dom.window.FormData, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis,'navigator',{ value: dom.window.navigator, configurable: true });
window.scrollTo = () => {};
window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
window.cancelAnimationFrame = id => window.clearTimeout(id);
window.HTMLElement.prototype.scrollIntoView = () => {};
let cookie = ''; let root;
// Node's HTTP transport supplies a test cookie jar and Origin. This is DOM testing,
// not a claim about browser CORS/cookie enforcement or visual layout.
globalThis.fetch = async (url, options = {}) => {
  if(options.body instanceof window.FormData) {
    const body=new NativeFormData();
    for(const [key,value] of options.body) {
      if(typeof value==='string') body.append(key,value);
      else { const bytes=await new Promise((resolve,reject)=>{const reader=new window.FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsArrayBuffer(value);});body.append(key,new Blob([bytes],{type:value.type}),value.name); }
    }
    options={...options,body};
  }
  const headers = new Headers(options.headers); headers.set('Origin','http://localhost:3000'); if(cookie) headers.set('Cookie',cookie);
  const response = await nativeFetch(url,{ ...options, headers });
  const session = response.headers.get('set-cookie'); if(session) cookie = session.split(';')[0];
  return response;
};
mkdirSync('.local-tests',{ recursive: true });
const output = resolve('.local-tests/frontend-test-entry.mjs');
await build({ entryPoints:['scripts/frontend-test-entry.jsx'], outfile:output, bundle:true, platform:'node', format:'esm', jsx:'automatic', packages:'external', define:{ 'import.meta.env.VITE_API_URL':JSON.stringify(base) } });
const { act,mount,clearQueryCache } = await import(pathToFileURL(output));
const container = document.getElementById('root');
async function show(path) { if(root) await act(async () => root.unmount()); clearQueryCache(); await act(async () => { root = mount(container,path); }); }
async function until(check) { const deadline=Date.now()+8000; while(Date.now()<deadline) { if(check()) return; await act(async () => { await new Promise(resolve => setTimeout(resolve,20)); }); } assert.fail('React view did not settle: '+container.textContent.slice(0,350)); }
async function signIn(account) { if(root) { await act(async () => root.unmount()); root=undefined; } const response=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account+'@demo.societyos.test',password:env.DEMO_PASSWORD})}); assert.equal(response.status,200); }
async function fill(name,value) { const field=container.querySelector(`[name="${name}"]`); assert.ok(field,name); const prototype=field.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : field.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype; await act(async () => { Object.getOwnPropertyDescriptor(prototype,'value').set.call(field,value); field.dispatchEvent(new window.Event(field.tagName === 'SELECT' ? 'change' : 'input',{bubbles:true})); }); }
function assertThemeDidNotAddControls() {
  assert.equal(container.querySelector('input[name="remember"], input[name="rememberMe"], input[autocomplete="webauthn"]'), null);
  const controlLabels = [...container.querySelectorAll('button,a,label')].map(element => element.textContent.trim());
  assert.ok(!controlLabels.some(text => /remember me|(?:sign in|sign up|continue) with (?:google|facebook|apple|microsoft)/i.test(text)));
  assert.equal(container.querySelector('.topbar input, .topbar [role="searchbox"], .public-header input, .public-header [role="searchbox"]'), null, 'reference-only global search must not be added');
}
async function showWorkspace(path, ready) {
  await show(path);
  await until(() => container.querySelector('.dashboard-content') && !container.querySelector('.dashboard-content .loading') && ready());
  assert.equal(container.querySelector('.dashboard-content .alert.error'), null, 'existing module must load without an API error');
  assertThemeDidNotAddControls();
}
after(async () => { if(root) await act(async () => root.unmount()); globalThis.fetch=nativeFetch; dom.window.close(); });

test('React Router frontend with the actual Express/MariaDB API',async t => {
  await t.test('public redesign retains navigation, header login and existing information pages',async () => {
    cookie=''; await show('/'); await until(() => container.querySelector('.hero h1'));
    assert.match(container.querySelector('.hero h1').textContent,/Good neighbours\./);
    for(const href of ['/#how','/#services','/#about','/#help','/login','#how','/privacy','/terms','/register?role=PROVIDER']) assert.ok(container.querySelector(`a[href="${href}"]`),href);
    assert.ok(container.querySelector('.public-header .button[href="/login"]'));
    assert.equal(container.querySelector('.public-header a[href="/register/resident"]'),null);
    assert.equal(container.querySelector('#workspaces, .landing-page .role-access-card'), null);
    assert.equal(container.querySelectorAll('.faq details').length,9);
    assertThemeDidNotAddControls();
    for(const path of ['/how-it-works','/services','/about','/help']) { await show(path); await until(() => container.querySelector('.landing-page')); assert.ok(container.querySelector('#help a[href="/forgot-password"]')); }
    for(const [path,title] of [['/privacy','Privacy notice'],['/terms','Terms of use']]) {
      await show(path); await until(() => container.querySelector('main h1')?.textContent === title);
      assert.ok(container.querySelector('.public-header a[href="/login"]'));
      assertThemeDidNotAddControls();
      if(['/privacy','/terms'].includes(path)) assert.match(container.querySelector('main').textContent,/development placeholder/i);
    }
  });
  await t.test('all four redesigned sign-in forms keep credential and recovery controls',async () => {
    cookie='';
    for(const [slug,label] of [['super-admin','Super Admin'],['society-admin','Society Admin'],['resident','Resident'],['provider','Provider']]) {
      await show('/login/'+slug); await until(() => container.querySelector('form input[name="password"]'));
      const form=container.querySelector('form');
      assert.equal(form.querySelector('input[name="email"]').type,'email');
      assert.equal(form.querySelector('input[name="password"]').type,'password');
      assert.ok(form.querySelector('input[name="email"]').required);
      assert.ok(form.querySelector('input[name="password"]').required);
      assert.match(form.querySelector('button').textContent,new RegExp('Sign in as '+label));
      assert.ok(form.querySelector('a[href="/forgot-password"]'));
      assert.ok(form.querySelector('a[href="/login"]'));
      assert.equal(form.querySelectorAll('input').length,2);
      if(slug === 'resident') assert.ok(form.querySelector('a[href="/register"]'));
      if(slug === 'provider') assert.ok(form.querySelector('a[href="/register?role=PROVIDER"]'));
      assertThemeDidNotAddControls();
    }
  });
  await t.test('services loads actual public categories on the landing page',async () => { await show('/services'); await until(() => container.querySelector('#services')?.textContent.includes('Plumbing')); assert.ok(container.querySelector('#services a[href="/register"]')); });
  await t.test('anonymous protected route redirects to workspace selection',async () => { cookie=''; await show('/resident'); await until(() => container.textContent.includes('Choose your workspace.')); });
  await t.test('resident login form establishes a live session',async () => {
    cookie=''; await show('/login/resident'); await until(() => container.querySelector('input[name="email"]'));
    const email=container.querySelector('input[name="email"]'); const password=container.querySelector('input[name="password"]');
    const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;
    await act(async () => { setter.call(email,'resident11@demo.societyos.test'); email.dispatchEvent(new window.Event('input',{bubbles:true})); setter.call(password,env.DEMO_PASSWORD); password.dispatchEvent(new window.Event('input',{bubbles:true})); container.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})); });
    await until(() => container.textContent.includes('Welcome back,')); assert.ok(container.querySelector('a[href="/resident/requests"]'));
  });
  await t.test('cross-role route displays access denied',async () => { await show('/super-admin'); await until(() => container.textContent.includes('Access denied')); });
  await t.test('request details survive direct navigation',async () => { await show('/resident/requests/demo-request-0/quotes'); await until(() => container.querySelector('.request-detail-panel')); assert.match(container.querySelector('.dashboard-content').textContent,/Kitchen tap leaking/); assert.match(container.textContent,/Quotations/); });
  await t.test('new request has manual category, draft fields and private attachment instructions',async () => { await show('/resident/requests/new'); await until(() => container.querySelector('textarea[name="description"]')); assert.ok(container.querySelector('select[name="categoryId"]')); assert.match(container.textContent,/optional private JPEG, PNG or PDF attachments/); });
  await t.test('manual request publishes through the form and persists after reload',async () => {
    await until(() => container.querySelector('select[name="categoryId"]').options.length > 1);
    const title='Frontend DOM request '+Date.now(); await fill('title',title); await fill('description','Fictional DOM integration request for a leaking tap.');
    await fill('categoryId',container.querySelector('select[name="categoryId"]').options[1].value);
    await act(async () => { [...container.querySelectorAll('button')].find(button=>button.textContent.includes('Suggest a category')).click(); });
    await until(() => container.textContent.includes('AI is not configured'));
    await act(async () => { container.querySelector('textarea[name="description"]').form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})); });
    await until(() => container.querySelector('.request-detail-panel')?.textContent.includes(title));
    let saved; await act(async () => { const result=await fetch(base+'/requests?q='+encodeURIComponent(title)); const list=await result.json(); saved=(list.items||list.data)[0]; }); assert.equal(saved.title,title);
    await show('/resident/requests/'+saved.id); await until(() => container.querySelector('.request-detail-panel')?.textContent.includes(title));
  });
  await t.test('provider service categories and quotes use live data',async () => { await signIn('provider11'); await show('/provider/categories'); await until(() => container.querySelectorAll('input[name="categoryIds"]').length > 0); assert.ok(container.querySelector('input[name="categoryIds"]:checked')); await show('/provider/quotes'); await until(() => container.textContent.includes('View or manage quotation')); });
  await t.test('society admin sees real houses and block creation',async () => { await signIn('admin1'); await show('/society-admin/houses'); await until(() => container.textContent.includes('A-101')); await show('/society-admin/blocks'); await until(() => container.querySelector('input[name="name"]')); assert.match(container.textContent,/Create block/); });
  await t.test('provider registration defers society and categories until after signup',async () => {
    await show('/register/provider'); await until(() => container.querySelector('input[name="cnic"]'));
    assert.equal(container.querySelector('select'),null);
    assert.equal(container.querySelector('input[name="categoryIds"]'),null);
    const email='frontend-dom-'+Date.now()+'@demo.societyos.test'; await fill('name','Frontend DOM provider'); await fill('email',email); await fill('password',env.DEMO_PASSWORD);
    await fill('businessName','Frontend DOM integration services');
    const cnic=container.querySelector('input[name="cnic"]');assert.ok(cnic.required);
    await act(async()=>container.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
    await until(()=>container.textContent.includes('CNIC image up to 5 MB is required'));
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
    Object.defineProperty(cnic,'files',{configurable:true,value:[new window.File([png],'Synthetic CNIC.png',{type:'image/png'})]});
    await act(async () => { container.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})); });
    await until(() => container.textContent.includes('Account created.'));
    assert.match(container.textContent,/select your service categories in Profile/);
    assert.match(container.textContent,/Coverage & verification/);
    const signed=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:env.DEMO_PASSWORD})}); assert.equal(signed.status,200); const account=await signed.json(); assert.equal((account.user||account.data.user).role,'PROVIDER');
  });
  await t.test('platform categories retain administrative status and controls',async()=>{await signIn('super');await show('/super-admin/categories');await until(()=>container.textContent.includes('Plumbing'));assert.ok([...container.querySelectorAll('button')].some(button=>button.textContent==='Deactivate'));});
  // Read-only regression coverage: theme work must keep every role's existing
  // controls and module access. Opening a form below does not submit or save it.
  await t.test('resident redesign retains live overview, profile, reviews and complaint form',async () => {
    await signIn('resident11');
    await showWorkspace('/resident',() => container.querySelector('.welcome-banner') && container.querySelectorAll('.stat-card').length > 0);
    for(const path of ['requests','bookings','campaigns','reviews','complaints','notifications','profile']) assert.ok(container.querySelector(`.sidebar a[href="/resident/${path}"]`));
    await showWorkspace('/resident/profile',() => container.querySelector('input[name="name"]'));
    assert.ok(container.querySelector('input[name="name"]').value);
    assert.ok([...container.querySelectorAll('button')].some(button => button.textContent === 'Save profile'));
    await showWorkspace('/resident/reviews',() => container.querySelector('.resource-card a[href^="/resident/bookings/"]'));
    assert.match(container.querySelector('.dashboard-content').textContent,/Fictional demonstration review/);
    await showWorkspace('/resident/complaints',() => container.querySelector('.list-tools input[aria-label="Search records"]'));
    const create=[...container.querySelectorAll('button')].find(button => button.textContent.includes('New complaint')); assert.ok(create);
    await act(async () => create.click()); await until(() => container.querySelector('input[name="subject"]'));
    assert.ok(container.querySelector('textarea[name="description"]'));
    assert.ok(container.querySelector('select[name="societyId"]'));
  });
  await t.test('provider redesign retains live overview, categories, coverage and availability',async () => {
    await signIn('provider11');
    await showWorkspace('/provider',() => container.querySelector('.welcome-banner') && container.querySelectorAll('.stat-card').length > 0);
    for(const path of ['requests','quotes','jobs','categories','coverage','availability','feedback','profile']) assert.ok(container.querySelector(`.sidebar a[href="/provider/${path}"]`));
    await showWorkspace('/provider/categories',() => container.querySelector('input[name="categoryIds"]:checked'));
    assert.ok([...container.querySelectorAll('button')].some(button => button.textContent === 'Save settings'));
    await showWorkspace('/provider/coverage',() => container.querySelector('.verification-line .private-files'));
    assert.match(container.querySelector('.dashboard-content').textContent,/Request coverage in another society/);
    assert.ok(container.querySelector('.private-files input[type="file"]'));
    await showWorkspace('/provider/availability',() => container.querySelector('input[name="available"]'));
    assert.equal(container.querySelector('input[name="available"]').type,'checkbox');
    assert.ok([...container.querySelectorAll('button')].some(button => button.textContent === 'Save settings'));
  });
  await t.test('society admin redesign retains overview and live block, house and membership forms',async () => {
    await signIn('admin1');
    await showWorkspace('/society-admin',() => container.querySelector('.admin-banner') && container.querySelectorAll('.admin-module').length > 0);
    for(const path of ['blocks','houses','memberships','provider-verification','reports']) assert.ok(container.querySelector(`.sidebar a[href="/society-admin/${path}"]`));
    await showWorkspace('/society-admin/blocks',() => container.querySelector('.community-management input[name="name"]'));
    assert.ok([...container.querySelectorAll('button')].some(button => button.textContent === 'Create block'));
    await showWorkspace('/society-admin/houses',() => container.querySelector('input[name="houseNumber"]') && container.textContent.includes('A-101'));
    assert.ok(container.querySelector('select[name="blockId"]'));
    await showWorkspace('/society-admin/memberships',() => container.querySelector('select[name="status"]'));
    assert.deepEqual([...container.querySelector('select[name="status"]').options].map(option => option.value),['PENDING','APPROVED','REJECTED','SUSPENDED']);
    assert.ok(container.querySelector('select[name="unitId"]'));
    assert.ok(container.querySelector('textarea[name="reason"]'));
  });
  await t.test('super admin redesign retains live overview, reports, audit and category governance',async () => {
    await signIn('super');
    await showWorkspace('/super-admin',() => container.querySelector('.platform-banner') && container.querySelectorAll('.admin-module').length > 0);
    for(const path of ['societies','admin-assignments','users','provider-oversight','categories','reports','audit']) assert.ok(container.querySelector(`.sidebar a[href="/super-admin/${path}"]`));
    await showWorkspace('/super-admin/reports',() => container.querySelectorAll('.dashboard-content .resource-grid > .panel').length === 3);
    assert.deepEqual([...container.querySelectorAll('.resource-grid > .panel > h3')].map(heading => heading.textContent),['Requests by status','Bookings by status','Cash by status']);
    await showWorkspace('/super-admin/audit',() => container.querySelector('.list-tools input[aria-label="Search records"]'));
    assert.match(container.querySelector('.page-heading h1').textContent,/Audit/);
    await showWorkspace('/super-admin/categories',() => container.textContent.includes('Plumbing') && container.querySelector('.resource-card button'));
    assert.ok([...container.querySelectorAll('button')].some(button => button.textContent === 'Deactivate'));
    const create=[...container.querySelectorAll('button')].find(button => button.textContent.includes('New categorie')); assert.ok(create);
    await act(async () => create.click()); await until(() => container.querySelector('input[name="name"]'));
    assert.ok(container.querySelector('input[name="name"]').required);
  });
  await t.test('header profile shortcuts work for all roles and CNIC uploads only show for society admin/provider',async () => {
    for(const [account,slug] of [['resident11','resident'],['provider11','provider'],['admin1','society-admin'],['super','super-admin']]) {
      await signIn(account); await showWorkspace('/'+slug,()=>container.querySelector('.profile-shortcut'));
      const shortcut=container.querySelector('.profile-shortcut');assert.equal(shortcut.getAttribute('href'),'/'+slug+'/profile');
      await act(async()=>shortcut.click()); await until(()=>container.querySelector('#image-file-PROFILE'));
      assert.equal(container.querySelector('.profile-shortcut').getAttribute('aria-current'),'page');
      assert.equal(!!container.querySelector('#image-file-CNIC'),['society-admin','provider'].includes(slug));
      assert.ok(container.querySelector('input[name="name"]'));
    }
  });
  await t.test('unknown frontend route displays 404 content',async () => { await show('/not-a-real-page'); await until(() => container.textContent.includes('Page not found')); });
});
