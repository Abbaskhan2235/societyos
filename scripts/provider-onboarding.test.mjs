import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { hash } from 'bcryptjs';

// Own a disposable database: never seed or modify the user's application data.
test('provider setup and approved resident house selection use existing profile workflows', async t => {
  const env = parse(readFileSync('apps/api/.env', 'utf8'));
  const configured = new URL(env.DATABASE_URL);
  if (env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(configured.hostname)) throw Error('Local tests only');
  const database = `societyos_onboarding_test_${Date.now()}`;
  const args = [`--host=${configured.hostname}`, `--port=${configured.port || 3306}`, '--user=root', '--batch', '--skip-column-names'];
  function sql(input, selected) {
    const result = spawnSync(process.env.MYSQL_BIN || 'C:/xampp/mysql/bin/mysql.exe', [...args, ...(selected ? [selected] : [])], { input, encoding: 'utf8', windowsHide: true });
    if (result.status !== 0) throw Error('Disposable test database operation failed');
  }
  const password = 'Synthetic-provider-test-only-123';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
  const url = new URL(configured); url.username = 'root'; url.password = process.env.MYSQL_PWD || ''; url.pathname = '/' + database;
  sql(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  const db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
  let api, dom, root, act, mount, clearQueryCache, cookie = '';
  const nativeFetch = globalThis.fetch, NativeFormData = globalThis.FormData;
  try {
    sql(readFileSync('phpmyadmin.sql', 'utf8'), database);
    const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
    const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
    const origin = env.WEB_ORIGIN || 'http://localhost:3000', base = `http://127.0.0.1:${port}/api/v1`;
    api = spawn(process.execPath, ['dist/server.js'], { cwd: resolve('apps/api'), env: { ...process.env, ...env, DATABASE_URL: url.toString(), PORT: String(port) }, stdio: 'ignore', windowsHide: true });
    let ready = false;
    for (let attempt = 0; attempt < 70; attempt++) {
      try { if ((await nativeFetch(base + '/health')).ok) { ready = true; break; } } catch { /* Wait for owned test API. */ }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, 'test API started');
    async function call(path, method = 'GET', body, session = cookie) {
      return nativeFetch(base + path, { method, headers: { Origin: origin, ...(session ? { Cookie: session } : {}), ...(body && !(body instanceof NativeFormData) ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : body instanceof NativeFormData ? body : JSON.stringify(body) });
    }
    const details = email => ({ name: 'Synthetic provider', email, password, role: 'PROVIDER', businessName: 'Synthetic services' });
    const signup = (input, file = png, path = '/auth/register/provider') => { const body = new NativeFormData(); body.append('details', JSON.stringify(input)); if (file) body.append('cnic', new Blob([file], { type: 'image/png' }), 'Synthetic CNIC.png'); return call(path, 'POST', body, ''); };
    await t.test('provider needs CNIC even when there are no societies or categories', async () => {
      assert.equal(await db.society.count(), 0); assert.equal(await db.serviceCategory.count(), 0);
      assert.equal((await signup(details('missing@example.test'), null)).status, 422);
      assert.equal((await signup(details('invalid@example.test'), Buffer.from('invalid image'))).status, 422);
      assert.equal((await signup(details('oversized@example.test'), Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413);
      assert.equal(await db.user.count(), 0);
      const response = await signup(details('api-provider@example.test')); assert.equal(response.status, 201);
      const user = (await response.json()).data.user; assert.equal(user.role, 'PROVIDER');
      const profile = await db.providerProfile.findUniqueOrThrow({ where: { userId: user.id }, include: { categories: true, eligibility: true } });
      assert.equal(profile.categories.length, 0); assert.equal(profile.eligibility.length, 0);
      const image = await db.userImage.findFirstOrThrow({ where: { userId: user.id, kind: 'CNIC' } }); assert.deepEqual(Buffer.from(image.data), png);
      assert.equal((await signup(details('api-provider@example.test'))).status, 409);
      assert.equal(await db.user.count(), 1);
      assert.equal((await signup(details('legacy-provider@example.test'), png, '/auth/register')).status, 201);
    });

    dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://127.0.0.1:3000' });
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, FormData: dom.window.FormData, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
    Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true }); window.scrollTo = () => {};
    let optionsRequests = 0, submitted;
    globalThis.fetch = async (url, options = {}) => {
      if (String(url).endsWith('/public/options')) optionsRequests++;
      if (options.body instanceof window.FormData) {
        const body = new NativeFormData();
        for (const [key, value] of options.body) {
          if (typeof value === 'string') { body.append(key, value); if (key === 'details') submitted = JSON.parse(value); }
          else { const bytes = await new Promise((resolve, reject) => { const reader = new window.FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsArrayBuffer(value); }); body.append(key, new Blob([bytes], { type: value.type }), value.name); }
        }
        options = { ...options, body };
      }
      const headers = new Headers(options.headers); headers.set('Origin', origin); if (cookie) headers.set('Cookie', cookie);
      const response = await nativeFetch(url, { ...options, headers }); const session = response.headers.get('set-cookie'); if (session) cookie = session.split(';')[0]; return response;
    };
    mkdirSync('.local-tests', { recursive: true }); const output = resolve('.local-tests/provider-onboarding-dom.mjs');
    await build({ entryPoints: ['scripts/frontend-test-entry.jsx'], outfile: output, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', define: { 'import.meta.env.VITE_API_URL': JSON.stringify(base) } });
    ({ act, mount, clearQueryCache } = await import(pathToFileURL(output)));
    const container = document.getElementById('root');
    async function show(path) { if (root) await act(async () => root.unmount()); clearQueryCache(); await act(async () => { root = mount(container, path); }); }
    async function until(check) { const deadline = Date.now() + 7000; while (Date.now() < deadline) { if (check()) return; await act(async () => new Promise(resolve => setTimeout(resolve, 20))); } assert.fail(container.textContent.slice(0, 800)); }
    async function fill(name, value) { const field = container.querySelector(`[name="${name}"]`); assert.ok(field, name); const prototype = field.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : field.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype; await act(async () => { Object.getOwnPropertyDescriptor(prototype, 'value').set.call(field, value); field.dispatchEvent(new window.Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }); }
    async function submit(form) { await act(async () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))); }

    await t.test('actual provider form omits both choices and displays setup guidance after signup', async () => {
      await show('/register/provider'); await until(() => container.querySelector('input[name="cnic"]'));
      assert.equal(container.querySelector('select'), null); assert.equal(container.querySelector('input[name="categoryIds"]'), null); assert.equal(optionsRequests, 0);
      const form = container.querySelector('form'); assert.equal(form.querySelector('button[type="submit"], button.button').disabled, false);
      await fill('name', 'DOM onboarding provider'); await fill('email', 'dom-provider@example.test'); await fill('password', password); await fill('businessName', 'DOM provider services');
      await submit(form); await until(() => container.textContent.includes('CNIC image up to 5 MB is required'));
      const cnic = container.querySelector('[name="cnic"]'); Object.defineProperty(cnic, 'files', { value: [new window.File([png], 'Synthetic CNIC.png', { type: 'image/png' })] });
      await submit(form); await until(() => container.textContent.includes('Account created.'));
      assert.equal(submitted.societyId, undefined); assert.equal(submitted.categoryIds, undefined);
      assert.match(container.textContent, /select your service categories in Profile/); assert.match(container.textContent, /Coverage & verification/);
      assert.ok(container.querySelector('[role="status"] a[href="/login/provider"]'));
      const response = await call('/auth/login', 'POST', { email: 'dom-provider@example.test', password }); assert.equal(response.status, 200); cookie = response.headers.get('set-cookie').split(';')[0];
      await show('/provider'); await until(() => container.textContent.includes('Complete your provider setup:') && !container.querySelector('.dashboard-content .loading'));
      assert.ok(container.querySelector('.architecture-note a[href="/provider/profile"]')); assert.ok(container.querySelector('.architecture-note a[href="/provider/coverage"]'));
    });
    let society, category;
    await t.test('profile categories and existing coverage request persist without granting verification', async () => {
      if (root) { await act(async () => root.unmount()); root = undefined; }
      society = await db.society.create({ data: { name: 'Disposable test society', address: 'Synthetic test address' } });
      category = await db.serviceCategory.create({ data: { name: 'Disposable test service' } });
      await show('/provider/profile'); await until(() => container.querySelector('input[name="categoryIds"]'));
      const checkbox = container.querySelector('input[name="categoryIds"]'); assert.equal(checkbox.checked, false);
      await act(async () => checkbox.click()); await submit(checkbox.form); await until(() => container.textContent.includes('Your provider settings have been saved.'));
      let me = (await (await call('/auth/me')).json()).data.user; assert.equal(me.provider.categories[0].categoryId, category.id); assert.equal(me.provider.eligibility.length, 0);
      await show('/provider/coverage'); await until(() => container.querySelector('select[name="societyId"]'));
      await submit(container.querySelector('select[name="societyId"]').form); await until(() => container.querySelector('.verification-line')?.textContent.includes('Pending') && !container.querySelector('.dashboard-content .loading'));
      me = (await (await call('/auth/me')).json()).data.user; assert.equal(me.provider.eligibility[0].status, 'PENDING'); assert.equal(me.provider.eligibility[0].societyId, society.id);
      const requests = await call('/requests'); assert.equal(requests.status, 200); assert.deepEqual((await requests.json()).data, []);
      const selfVerify = await call('/providers/eligibility/' + me.provider.eligibility[0].id, 'PATCH', { status: 'VERIFIED', reason: 'Must not self verify' }); assert.equal(selfVerify.status, 403);
      await show('/provider/profile'); await until(() => container.querySelector('input[name="categoryIds"]:checked'));
      assert.equal(container.textContent.includes('Complete your provider setup:'), false);
    });
    let residentCookie, adminCookie, foreignAdminCookie, resident, membership, foreignSociety, localHouse, otherHouse, foreignHouse;
    async function signIn(email) { const response = await call('/auth/login', 'POST', { email, password }, ''); assert.equal(response.status, 200); return response.headers.get('set-cookie').split(';')[0]; }
    await t.test('resident signup needs a society but no house; pending profile cannot choose a house', async () => {
      if (root) { await act(async () => root.unmount()); root = undefined; } cookie = '';
      const input = { name: 'Synthetic resident', email: 'resident@example.test', password, role: 'RESIDENT' };
      assert.equal((await call('/auth/register/resident', 'POST', input)).status, 422);
      assert.equal((await call('/auth/register/resident', 'POST', { ...input, societyId: society.id, unitId: 'not-a-house' })).status, 400);
      await show('/register/resident'); await until(() => container.querySelector('select')?.options.length > 1);
      assert.equal(container.querySelectorAll('select').length, 1); assert.equal(container.querySelector('[name="unitId"]'), null); assert.equal(container.querySelector('[name="cnic"]'), null);
      await fill('name', input.name); await fill('email', input.email); await fill('password', password); await fill('societyId', society.id);
      await submit(container.querySelector('form')); await until(() => container.textContent.includes('Account created.'));
      assert.match(container.textContent, /After your Society Admin approves it, choose your house \/ unit in Profile/);
      resident = await db.user.findUniqueOrThrow({ where: { email: input.email } });
      membership = await db.societyMembership.findFirstOrThrow({ where: { userId: resident.id } }); assert.equal(membership.status, 'PENDING'); assert.equal(membership.unitId, null);
      residentCookie = await signIn(input.email); cookie = residentCookie;
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: 'not-a-house' })).status, 403);
      await show('/resident/profile'); await until(() => container.querySelector('.resident-house'));
      assert.match(container.querySelector('.resident-house').textContent, /Once your Society Admin approves/); assert.equal(container.querySelector('.resident-house select'), null);
    });
    await t.test('assigned society admin approves a resident before any houses exist', async () => {
      if (root) { await act(async () => root.unmount()); root = undefined; }
      const passwordHash = await hash(password, 12);
      await db.user.create({ data: { name: 'Synthetic society administrator', email: 'admin@example.test', passwordHash, role: 'SOCIETY_ADMIN', memberships: { create: { societyId: society.id, approved: true, status: 'APPROVED' } } } });
      foreignSociety = await db.society.create({ data: { name: 'Foreign society', address: 'Synthetic foreign address' } });
      await db.user.create({ data: { name: 'Foreign administrator', email: 'foreign-admin@example.test', passwordHash, role: 'SOCIETY_ADMIN', memberships: { create: { societyId: foreignSociety.id, approved: true, status: 'APPROVED' } } } });
      adminCookie = await signIn('admin@example.test'); foreignAdminCookie = await signIn('foreign-admin@example.test');
      const decision = { status: 'APPROVED', reason: 'Synthetic membership approval' };
      assert.equal((await call('/memberships/' + membership.id + '/status', 'PATCH', decision, residentCookie)).status, 403);
      assert.equal((await call('/memberships/' + membership.id + '/status', 'PATCH', decision, foreignAdminCookie)).status, 403);
      cookie = adminCookie; await show('/society-admin/memberships'); await until(() => container.querySelector('select[name="status"]'));
      assert.equal(container.querySelector('select[name="unitId"]').required, false);
      assert.equal(container.querySelector('select[name="status"]').form.querySelector('button').disabled, false);
      await fill('status', 'APPROVED'); await fill('reason', decision.reason); await submit(container.querySelector('select[name="status"]').form);
      await until(() => container.textContent.includes('Saved successfully.'));
      const approved = await db.societyMembership.findUniqueOrThrow({ where: { id: membership.id } }); assert.equal(approved.status, 'APPROVED'); assert.equal(approved.approved, true); assert.equal(approved.unitId, null);
      assert.match((await db.inAppNotification.findFirstOrThrow({ where: { userId: resident.id } })).message, /Choose your house \/ unit in Profile/);
    });
    await t.test('approved resident selects and changes only admin-created houses in the same society', async () => {
      if (root) { await act(async () => root.unmount()); root = undefined; }
      async function createHouse(societyId, session, number) {
        const blockResponse = await call(`/societies/${societyId}/blocks`, 'POST', { name: 'Block ' + number }, session); assert.equal(blockResponse.status, 201);
        const block = (await blockResponse.json()).data;
        const houseResponse = await call(`/societies/${societyId}/houses`, 'POST', { blockId: block.id, houseNumber: number }, session); assert.equal(houseResponse.status, 201); return (await houseResponse.json()).data;
      }
      localHouse = await createHouse(society.id, adminCookie, 'Local 1'); otherHouse = await createHouse(society.id, adminCookie, 'Local 2'); foreignHouse = await createHouse(foreignSociety.id, foreignAdminCookie, 'Foreign 9');
      const legacy = await call('/auth/register/resident', 'POST', { name: 'Legacy approval resident', email: 'legacy-resident@example.test', password, societyId: society.id }, ''); assert.equal(legacy.status, 201);
      const legacyMembership = await db.societyMembership.findFirstOrThrow({ where: { userId: (await legacy.json()).data.user.id } });
      assert.equal((await call('/memberships/' + legacyMembership.id, 'PATCH', { approved: true, unitId: foreignHouse.id }, adminCookie)).status, 400);
      assert.equal((await call('/memberships/' + legacyMembership.id, 'PATCH', { approved: true }, adminCookie)).status, 200);
      const legacyApproved = await db.societyMembership.findUniqueOrThrow({ where: { id: legacyMembership.id } }); assert.equal(legacyApproved.approved, true); assert.equal(legacyApproved.unitId, null);
      cookie = residentCookie; await show('/resident/profile'); await until(() => container.querySelector('.resident-house select')?.options.length === 3);
      const choices = [...container.querySelector('.resident-house select').options].map(option => option.value);
      assert.ok(choices.includes(localHouse.id)); assert.ok(choices.includes(otherHouse.id)); assert.ok(!choices.includes(foreignHouse.id));
      await fill('unitId', localHouse.id); await submit(container.querySelector('.resident-house form'));
      await until(() => container.querySelector('.resident-house button')?.disabled === false && !container.querySelector('.dashboard-content .loading'));
      let me = (await (await call('/auth/me')).json()).data.user; assert.equal(me.memberships[0].unitId, localHouse.id); assert.equal(me.memberships[0].status, 'APPROVED');
      await show('/resident/profile'); await until(() => container.querySelector('.resident-house select')?.value === localHouse.id);
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: foreignHouse.id })).status, 400);
      assert.equal((await call('/profile/house', 'PATCH', { societyId: foreignSociety.id, unitId: foreignHouse.id })).status, 403);
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: otherHouse.id, userId: 'another-user' })).status, 422);
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: otherHouse.id }, adminCookie)).status, 403);
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: otherHouse.id }, '')).status, 401);
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: otherHouse.id })).status, 200);
      me = (await (await call('/auth/me')).json()).data.user; assert.equal(me.memberships[0].unitId, otherHouse.id); assert.equal(me.memberships[0].reviewReason, 'Synthetic membership approval');
      assert.equal(await db.auditLog.count({ where: { actorId: resident.id, action: 'RESIDENT_HOUSE_SELECTED' } }), 2);
    });
    await t.test('pending, rejected, suspended and inactive-society memberships cannot change houses', async () => {
      if (root) { await act(async () => root.unmount()); root = undefined; }
      for (const status of ['PENDING', 'REJECTED', 'SUSPENDED']) {
        assert.equal((await call('/memberships/' + membership.id + '/status', 'PATCH', { status, reason: 'Synthetic restriction check' }, adminCookie)).status, 200);
        assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: localHouse.id }, residentCookie)).status, 403);
      }
      assert.equal((await call('/memberships/' + membership.id + '/status', 'PATCH', { status: 'APPROVED', reason: 'Synthetic reapproval' }, adminCookie)).status, 200);
      await db.society.update({ where: { id: society.id }, data: { active: false } });
      assert.equal((await call('/profile/house', 'PATCH', { societyId: society.id, unitId: localHouse.id }, residentCookie)).status, 403);
      assert.equal((await db.societyMembership.findUniqueOrThrow({ where: { id: membership.id } })).unitId, otherHouse.id);
      cookie = residentCookie; await show('/resident/profile'); await until(() => container.querySelector('.resident-house'));
      assert.equal(container.querySelector('.resident-house select'), null);
    });
  } finally {
    if (root) await act(async () => root.unmount());
    globalThis.fetch = nativeFetch; globalThis.FormData = NativeFormData; dom?.window.close();
    if (api && api.exitCode === null) { const stopped = once(api, 'exit'); api.kill('SIGTERM'); await stopped; }
    await db.$disconnect();
    sql(`DROP DATABASE \`${database}\``);
  }
});
