import { test } from 'node:test';
import assert from 'node:assert/strict';
import { config } from 'dotenv';
config({ path: 'apps/api/.env', quiet: true });
const base = process.env.TEST_API_URL || 'http://localhost:4000/api';
const password = process.env.DEMO_PASSWORD;
const stamp = Date.now();
async function call(path, { cookie, method = 'GET', body } = {}) {
  const response = await fetch(base + path, { method, headers: { Origin: 'http://localhost:3000', ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}
async function login(email, expectedRole) {
  return call('/auth/login', { method: 'POST', body: { email, password, ...(expectedRole ? { expectedRole } : {}) } });
}
test('Administrator access and society management', async t => {
  const platform = await login('super@demo.societyos.test', 'SUPER_ADMIN'); assert.equal(platform.status, 200);
  const superCookie = platform.cookie;
  const otherAdmin = await login('admin2@demo.societyos.test', 'SOCIETY_ADMIN'); assert.equal(otherAdmin.status, 200);
  let societyId, adminCookie, unitId, residentCookie, residentId, membershipId;
  const adminEmail = `admin-check-${stamp}@demo.societyos.test`;
  const residentEmail = `resident-check-${stamp}@demo.societyos.test`;

  await t.test('a workspace choice cannot grant a different role', async () => {
    const wrong = await login('resident11@demo.societyos.test', 'SUPER_ADMIN');
    assert.equal(wrong.status, 403); assert.equal(wrong.cookie, undefined);
    const mismatch = await login('super@demo.societyos.test', 'SOCIETY_ADMIN');
    assert.equal(mismatch.status, 403); assert.equal(mismatch.cookie, undefined);
    assert.equal(platform.body.user.role, 'SUPER_ADMIN');
    const invalid = await call('/auth/login', { method: 'POST', body: { email: 'super@demo.societyos.test', password, expectedRole: 'UNKNOWN' } });
    assert.equal(invalid.status, 400);
  });
  await t.test('only Super Admin creates a society and assigns its administrator', async () => {
    const input = { name: `Admin integration society ${stamp}`, address: 'Fictional test address, Peshawar' };
    assert.equal((await call('/societies', { cookie: otherAdmin.cookie, method: 'POST', body: input })).status, 403);
    const created = await call('/societies', { cookie: superCookie, method: 'POST', body: input }); assert.equal(created.status, 201); societyId = created.body.item.id;
    const assigned = await call(`/societies/${societyId}/admins`, { cookie: superCookie, method: 'POST', body: { name: `Test administrator ${stamp}`, email: adminEmail, password } }); assert.equal(assigned.status, 201);
    const signedIn = await login(adminEmail, 'SOCIETY_ADMIN'); assert.equal(signedIn.status, 200); adminCookie = signedIn.cookie;
    assert.equal(signedIn.body.user.role, 'SOCIETY_ADMIN');
    const me = (await call('/auth/me', { cookie: adminCookie })).body.user;
    assert.deepEqual(me.memberships.map(m => m.societyId), [societyId]);
  });
  await t.test('Society Admin manages only assigned society profile and units', async () => {
    assert.equal((await call(`/societies/${societyId}`, { cookie: otherAdmin.cookie, method: 'PATCH', body: { name: 'Unauthorized change' } })).status, 403);
    assert.equal((await call(`/societies/${societyId}`, { cookie: adminCookie, method: 'PATCH', body: { name: `Updated test society ${stamp}`, address: 'Updated fictional address' } })).status, 200);
    assert.equal((await call(`/societies/${societyId}`, { cookie: adminCookie, method: 'PATCH', body: { active: false } })).status, 403);
    const unit = await call(`/societies/${societyId}/units`, { cookie: adminCookie, method: 'POST', body: { label: 'A-01' } }); assert.equal(unit.status, 201); unitId = unit.body.item.id;
    assert.equal((await call(`/societies/${societyId}/units`, { cookie: otherAdmin.cookie, method: 'POST', body: { label: 'Wrong' } })).status, 403);
    const societies = (await call('/societies', { cookie: adminCookie })).body.items;
    assert.equal(societies.length, 1); assert.equal(societies[0].id, societyId);
  });
  await t.test('administrator self-registration is rejected', async () => {
    const input = { name: 'Forbidden administrator signup', email: `forbidden-${stamp}@demo.societyos.test`, password, societyId, unitId };
    for (const role of ['SUPER_ADMIN', 'SOCIETY_ADMIN']) assert.equal((await call('/auth/register', { method: 'POST', body: { ...input, role } })).status, 400);
  });
  await t.test('Society Admin manages resident membership within its society', async () => {
    const registered = await call('/auth/register', { method: 'POST', body: { name: `Test resident ${stamp}`, email: residentEmail, password, role: 'RESIDENT', societyId, unitId } }); assert.equal(registered.status, 201); residentId = registered.body.user.id;
    const signedIn = await login(residentEmail, 'RESIDENT'); assert.equal(signedIn.status, 200); residentCookie = signedIn.cookie;
    const list = (await call('/users', { cookie: adminCookie })).body.items;
    assert.equal(list.length, 1); assert.equal(list[0].id, residentId); membershipId = list[0].memberships[0].id;
    const input = { approved: false, unitId };
    assert.equal((await call(`/memberships/${membershipId}`, { cookie: otherAdmin.cookie, method: 'PATCH', body: input })).status, 404);
    assert.equal((await call(`/memberships/${membershipId}`, { cookie: residentCookie, method: 'PATCH', body: input })).status, 403);
    assert.equal((await call(`/memberships/${membershipId}`, { cookie: adminCookie, method: 'PATCH', body: input })).status, 200);
    const categoryId = (await call('/public/options')).body.categories[0].id;
    assert.equal((await call('/requests', { cookie: residentCookie, method: 'POST', body: { societyId, categoryId, title: 'Blocked test request', description: 'Suspended membership must not allow new requests.' } })).status, 403);
    assert.equal((await call(`/memberships/${membershipId}`, { cookie: adminCookie, method: 'PATCH', body: { ...input, approved: true } })).status, 200);
  });
  await t.test('platform governance remains distinct from local administration', async () => {
    assert.equal((await call('/categories', { cookie: adminCookie })).status, 403);
    assert.equal((await call('/audit', { cookie: adminCookie })).status, 403);
    assert.equal((await call('/categories', { cookie: superCookie })).status, 200);
    assert.equal((await call('/reports', { cookie: superCookie })).status, 200);
    const local = (await call('/dashboard', { cookie: adminCookie })).body;
    assert.equal(local.stats.societies, 1); assert.equal(local.stats.users, 1);
    const global = (await call('/dashboard', { cookie: superCookie })).body;
    assert.ok(global.stats.societies > 1); assert.ok(global.stats.users > local.stats.users);
    assert.equal((await call(`/users/${residentId}`, { cookie: superCookie, method: 'PATCH', body: { active: false } })).status, 200);
    assert.equal((await call('/auth/me', { cookie: residentCookie })).status, 401);
    await call(`/users/${residentId}`, { cookie: superCookie, method: 'PATCH', body: { active: true } });
  });
});
