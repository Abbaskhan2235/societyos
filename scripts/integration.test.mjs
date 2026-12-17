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
async function login(email) { const r = await call('/auth/login', { method: 'POST', body: { email, password } }); assert.equal(r.status, 200); assert.ok(r.cookie); return r.cookie; }
test('SocietyOS real MariaDB and HTTP workflow', async t => {
  const resident = await login('resident11@demo.societyos.test');
  const other = await login('resident21@demo.societyos.test');
  const admin = await login('admin1@demo.societyos.test');
  const adminOther = await login('admin2@demo.societyos.test');
  const provider = await login('provider11@demo.societyos.test');
  const pendingProvider = await login('provider12@demo.societyos.test');
  const superAdmin = await login('super@demo.societyos.test');
  const options = (await call('/public/options')).body;
  const societyId = options.societies.find(s => s.id === 'demo-society-0').id;
  const categoryId = options.categories.find(c => c.name === 'Plumbing').id;
  let requestId, bookingId, complaintId, campaignId;
  await t.test('login failures, protected routes and CSRF origin checks', async () => {
    assert.equal((await call('/requests')).status, 401);
    assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'resident11@demo.societyos.test', password: 'wrong' } })).status, 401);
    const r = await fetch(base + '/requests', { method: 'POST', headers: { Cookie: resident, 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(r.status, 403);
  });
  await t.test('four-role permissions and strict society isolation', async () => {
    assert.equal((await call('/users', { cookie: resident })).status, 403);
    assert.equal((await call('/audit', { cookie: admin })).status, 403);
    assert.equal((await call('/audit', { cookie: superAdmin })).status, 200);
    const societies = await call('/societies', { cookie: admin }); assert.equal(societies.body.items.length, 1); assert.equal(societies.body.items[0].id, societyId);
    const invalid = await call('/requests', { cookie: resident, method: 'POST', body: { societyId: 'demo-society-1', categoryId, title: 'Cross society test', description: 'Must never persist' } }); assert.equal(invalid.status, 403);
  });
  await t.test('request creation persists and manual AI fallback works', async () => {
    assert.equal((await call('/requests', { cookie: resident, method: 'POST', body: { title: '' } })).status, 400);
    const r = await call('/requests', { cookie: resident, method: 'POST', body: { societyId, categoryId, title: `Integration plumbing ${stamp}`, description: 'Fictional automated integration test. Repair a dripping kitchen tap.' } }); assert.equal(r.status, 201); requestId = r.body.item.id;
    assert.equal((await call(`/requests/${requestId}`, { cookie: resident })).body.item.title, `Integration plumbing ${stamp}`);
    assert.equal((await call('/ai/classify', { cookie: resident, method: 'POST', body: { description: 'My kitchen tap is leaking' } })).body.available, false);
  });
  await t.test('IDOR and cross-society request access denied', async () => {
    for (const cookie of [other, adminOther, pendingProvider]) assert.equal((await call(`/requests/${requestId}`, { cookie })).status, 404);
  });
  let quote1, quote2;
  await t.test('eligible provider quotation and ownership', async () => {
    const input = { amount: 1500, scope: 'Inspect and replace tap washer', exclusions: 'Replacement tap excluded', durationHours: 1, proposedAt: new Date(Date.now() + 86400000).toISOString() };
    assert.equal((await call(`/requests/${requestId}/quotes`, { cookie: pendingProvider, method: 'POST', body: input })).status, 404);
    const r = await call(`/requests/${requestId}/quotes`, { cookie: provider, method: 'POST', body: input }); assert.equal(r.status, 201); quote1 = r.body.item.id;
    assert.equal((await call(`/quotes/${quote1}/select`, { cookie: other, method: 'POST' })).status, 404);
    const second = await call('/requests', { cookie: resident, method: 'POST', body: { societyId, categoryId, title: `Concurrency request ${stamp}`, description: 'Test request; duplicate selection must be rejected.' } });
    const q = await call(`/requests/${second.body.item.id}/quotes`, { cookie: provider, method: 'POST', body: input }); quote2 = q.body.item.id;
  });
  await t.test('concurrent selection creates exactly one booking', async () => {
    const responses = await Promise.all([call(`/quotes/${quote2}/select`, { cookie: resident, method: 'POST' }), call(`/quotes/${quote2}/select`, { cookie: resident, method: 'POST' })]);
    assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
    const selected = await call(`/quotes/${quote1}/select`, { cookie: resident, method: 'POST' }); assert.equal(selected.status, 201); bookingId = selected.body.item.id;
  });
  await t.test('booking transitions and completion enforced', async () => {
    assert.equal((await call(`/bookings/${bookingId}/status`, { cookie: resident, method: 'PATCH', body: { status: 'COMPLETED' } })).status, 403);
    assert.equal((await call(`/bookings/${bookingId}/status`, { cookie: provider, method: 'PATCH', body: { status: 'COMPLETED' } })).status, 409);
    for (const status of ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED']) assert.equal((await call(`/bookings/${bookingId}/status`, { cookie: provider, method: 'PATCH', body: { status } })).status, 200);
    const bookings = await call('/bookings', { cookie: resident }); const job = bookings.body.items.find(b => b.id === bookingId); assert.equal(job.history.length, 4); assert.equal(job.request.status, 'COMPLETED');
  });
  await t.test('cash-only authority, reviews and duplicate prevention', async () => {
    assert.equal((await call(`/bookings/${bookingId}/cash`, { cookie: resident, method: 'PATCH', body: { status: 'CONFIRMED' } })).status, 403);
    assert.equal((await call(`/bookings/${bookingId}/cash`, { cookie: resident, method: 'PATCH', body: { status: 'REPORTED' } })).status, 200);
    assert.equal((await call(`/bookings/${bookingId}/cash`, { cookie: provider, method: 'PATCH', body: { status: 'CONFIRMED' } })).status, 200);
    const input = { rating: 5, comment: 'Fictional integration review.' };
    assert.equal((await call(`/bookings/${bookingId}/review`, { cookie: other, method: 'POST', body: input })).status, 404);
    assert.equal((await call(`/bookings/${bookingId}/review`, { cookie: resident, method: 'POST', body: input })).status, 201);
    assert.equal((await call(`/bookings/${bookingId}/review`, { cookie: resident, method: 'POST', body: input })).status, 409);
  });
  await t.test('campaign participation is voluntary and society-scoped', async () => {
    const r = await call('/campaigns', { cookie: admin, method: 'POST', body: { societyId, categoryId, title: `Integration campaign ${stamp}`, description: 'Fictional voluntary service campaign.', deadline: new Date(Date.now() + 86400000).toISOString() } }); assert.equal(r.status, 201); campaignId = r.body.item.id;
    assert.equal((await call(`/campaigns/${campaignId}/participation`, { cookie: other, method: 'POST', body: { join: true } })).status, 404);
    for (const join of [true, true, false]) assert.equal((await call(`/campaigns/${campaignId}/participation`, { cookie: resident, method: 'POST', body: { join } })).status, 200);
  });
  await t.test('complaint responses and history are retained', async () => {
    const r = await call('/complaints', { cookie: resident, method: 'POST', body: { societyId, requestId, subject: `Integration complaint ${stamp}`, description: 'A fictional concern for testing.' } }); assert.equal(r.status, 201); complaintId = r.body.item.id;
    assert.equal((await call(`/complaints/${complaintId}/responses`, { cookie: adminOther, method: 'POST', body: { message: 'Should not be allowed.', status: 'RESOLVED' } })).status, 403);
    assert.equal((await call(`/complaints/${complaintId}/responses`, { cookie: admin, method: 'POST', body: { message: 'Reviewed fictional concern.', status: 'UNDER_REVIEW' } })).status, 200);
    const list = await call('/complaints', { cookie: resident }); assert.equal(list.body.items.find(c => c.id === complaintId).history.length, 2);
  });
  await t.test('notifications belong only to their recipient', async () => {
    const r = await call('/notifications', { cookie: resident }); assert.ok(r.body.items.length); const id = r.body.items[0].id;
    assert.equal((await call(`/notifications/${id}/read`, { cookie: other, method: 'PATCH' })).status, 404);
    assert.equal((await call(`/notifications/${id}/read`, { cookie: resident, method: 'PATCH' })).status, 200);
  });
  await t.test('verification decisions require assigned society authority', async () => {
    const providers = (await call('/providers', { cookie: admin })).body.items;
    const pending = providers.find(p => p.eligibility.some(e => e.status === 'PENDING'));
    assert.ok(pending); const eligibility = pending.eligibility.find(e => e.status === 'PENDING');
    const decision = { status: 'NEEDS_INFORMATION', reason: 'Fictional integration verification check.' };
    assert.equal((await call(`/providers/eligibility/${eligibility.id}`, { cookie: pendingProvider, method: 'PATCH', body: decision })).status, 403);
    assert.equal((await call(`/providers/eligibility/${eligibility.id}`, { cookie: adminOther, method: 'PATCH', body: decision })).status, 403);
    assert.equal((await call(`/providers/eligibility/${eligibility.id}`, { cookie: admin, method: 'PATCH', body: decision })).status, 200);
    assert.equal((await call(`/providers/eligibility/${eligibility.id}`, { cookie: admin, method: 'PATCH', body: { ...decision, status: 'PENDING' } })).status, 200);
  });
  await t.test('password recovery is single-use and revokes existing sessions', async () => {
    const email = `recovery-${stamp}@demo.societyos.test`;
    assert.equal((await call('/auth/register', { method: 'POST', body: { name: `Recovery ${stamp}`, email, password, role: 'RESIDENT', societyId, unitId: options.societies.find(s => s.id === societyId).units[0].id } })).status, 201);
    const oldSession = await login(email);
    const users = (await call(`/users?q=${encodeURIComponent(`Recovery ${stamp}`)}`, { cookie: superAdmin })).body.items;
    const result = await call(`/users/${users[0].id}/recovery-token`, { cookie: superAdmin, method: 'POST' }); assert.equal(result.status, 200);
    const input = { token: result.body.token, password: 'FictionalRecovery123!' };
    assert.equal((await call('/auth/reset-password', { method: 'POST', body: input })).status, 200);
    assert.equal((await call('/auth/me', { cookie: oldSession })).status, 401);
    assert.equal((await call('/auth/reset-password', { method: 'POST', body: input })).status, 400);
  });
  await t.test('invalid recovery tokens rejected and logout revokes session', async () => {
    assert.equal((await call('/auth/reset-password', { method: 'POST', body: { token: 'a'.repeat(64), password: 'ValidButNotUsed123!' } })).status, 400);
    const cookie = await login('resident12@demo.societyos.test');
    assert.equal((await call('/auth/logout', { cookie, method: 'POST' })).status, 200);
    assert.equal((await call('/auth/me', { cookie })).status, 401);
  });
});
