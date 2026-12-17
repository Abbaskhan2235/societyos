import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';

const env = parse(readFileSync('apps/api/.env', 'utf8'));
if (env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(new URL(env.DATABASE_URL).hostname)) throw new Error('Local development database only.');
const base = (process.env.TEST_API_URL || 'http://localhost:4000/api') + '/v1';
const origin = env.WEB_ORIGIN || 'http://localhost:3000';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
async function request(path, cookie, options = {}) {
  return fetch(base + path, { ...options, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...options.headers } });
}
async function login(email) {
  const response = await request('/auth/login', null, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: env.DEMO_PASSWORD }) });
  assert.equal(response.status, 200); return response.headers.get('set-cookie').split(';')[0];
}
async function upload(cookie, kind, bytes = png, type = 'image/png', extra = false) {
  const body = new FormData(); body.append('file', new Blob([bytes], { type }), 'Synthetic image.png'); if (extra) body.append('userId', 'another-account');
  return request('/profile/images/' + kind, cookie, { method: 'POST', body });
}
test('database-backed own profile/CNIC images', async t => {
  const db = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
  try {
    const template = await db.user.findUniqueOrThrow({ where: { email: 'super@demo.societyos.test' }, select: { passwordHash: true } });
    const actors = {};
    for (const role of ['SUPER_ADMIN', 'SOCIETY_ADMIN', 'RESIDENT', 'PROVIDER']) {
      const email = `synthetic-image-${role.toLowerCase()}-${randomUUID()}@demo.societyos.test`;
      const user = await db.user.create({ data: { name: 'Synthetic image test ' + role, email, passwordHash: template.passwordHash, role } });
      actors[role] = { ...user, cookie: await login(email) };
    }
    await t.test('all four roles persist an avatar as exact database bytes, exposed only as metadata', async () => {
      for (const actor of Object.values(actors)) {
        const result = await upload(actor.cookie, 'PROFILE'); assert.equal(result.status, 201); const { data } = await result.json();
        const stored = await db.userImage.findUniqueOrThrow({ where: { userId_kind: { userId: actor.id, kind: 'PROFILE' } } });
        assert.deepEqual(Buffer.from(stored.data), png); assert.equal(stored.sha256, createHash('sha256').update(png).digest('hex'));
        const me = (await (await request('/auth/me', actor.cookie)).json()).data.user;
        assert.equal(me.images.find(image => image.kind === 'PROFILE').id, data.id);
        assert.ok(!('data' in me.images[0])); assert.ok(!('sha256' in me.images[0]));
        const content = await request('/profile/images/PROFILE/content', actor.cookie);
        assert.equal(content.status, 200); assert.equal(content.headers.get('cross-origin-resource-policy'), 'same-site');
        assert.match(content.headers.get('cache-control'), /no-store/); assert.deepEqual(Buffer.from(await content.arrayBuffer()), png);
      }
    });
    await t.test('only society admin and provider can store and read a CNIC image', async () => {
      for (const [role, actor] of Object.entries(actors)) {
        const allowed=['SOCIETY_ADMIN','PROVIDER'].includes(role);
        assert.equal((await upload(actor.cookie, 'CNIC')).status, allowed ? 201 : 403);
        assert.equal((await request('/profile/images/CNIC/content', actor.cookie)).status, allowed ? 200 : 403);
      }
      assert.equal(await db.userImage.count({ where: { userId: actors.SUPER_ADMIN.id, kind: 'CNIC' } }), 0);
    });
    await t.test('historical resident CNIC remains stored but is hidden and inaccessible', async () => {
      const actor=actors.RESIDENT;
      await db.userImage.create({data:{userId:actor.id,kind:'CNIC',mimeType:'image/png',sizeBytes:png.length,sha256:createHash('sha256').update(png).digest('hex'),data:png}});
      const me=(await(await request('/auth/me',actor.cookie)).json()).data.user;
      const list=(await(await request('/profile/images',actor.cookie)).json()).data;
      assert.ok(me.images.every(image=>image.kind==='PROFILE'));assert.ok(list.every(image=>image.kind==='PROFILE'));
      assert.equal((await request('/profile/images/CNIC/content',actor.cookie)).status,403);
      assert.equal(await db.userImage.count({where:{userId:actor.id,kind:'CNIC'}}),1);
    });
    await t.test('a real multi-megabyte PNG survives database storage and download', async () => {
      const bytes = readFileSync('frontend/public/theme/neighbourhood.png');
      assert.ok(bytes.length > 1024 * 1024);
      assert.equal((await upload(actors.PROVIDER.cookie, 'PROFILE', bytes)).status, 201);
      const content = await request('/profile/images/PROFILE/content', actors.PROVIDER.cookie);
      assert.deepEqual(Buffer.from(await content.arrayBuffer()), bytes);
    });
    await t.test('replacement keeps one row per type, refreshes avatar version and survives a new login', async () => {
      const actor = actors.RESIDENT;
      const before = await db.userImage.findUniqueOrThrow({ where: { userId_kind: { userId: actor.id, kind: 'PROFILE' } } });
      const result = await upload(actor.cookie, 'PROFILE'); assert.equal(result.status, 201); const { data } = await result.json(); assert.notEqual(data.id, before.id);
      assert.equal(await db.userImage.count({ where: { userId: actor.id, kind: 'PROFILE' } }), 1);
      const cookie = await login(actor.email); const me = (await (await request('/auth/me', cookie)).json()).data.user;
      assert.equal(me.images.find(image => image.kind === 'PROFILE').id, data.id);
    });
    await t.test('anonymous access, foreign IDs and userId fields cannot expose another account image', async () => {
      assert.equal((await request('/profile/images', null)).status, 401);
      assert.equal((await request('/profile/images/CNIC/content', null)).status, 401);
      const actor = actors.RESIDENT; const other = actors.PROVIDER;
      const list = (await (await request('/profile/images?userId=' + other.id, actor.cookie)).json()).data;
      const own = await db.userImage.findMany({ where: { userId: actor.id, kind:'PROFILE' }, select: { id: true } });
      assert.deepEqual(list.map(image => image.id).sort(), own.map(image => image.id).sort());
      assert.equal((await request('/profile/images/' + own[0].id + '/content', other.cookie)).status, 422);
      assert.equal((await upload(actor.cookie, 'PROFILE', png, 'image/png', true)).status, 422);
    });
    await t.test('rejects PDF, mismatched/empty images, oversized uploads and untrusted origins', async () => {
      const cookie = actors.RESIDENT.cookie;
      for (const [bytes, type] of [[Buffer.from('%PDF-1.7 synthetic'), 'application/pdf'], [png, 'image/jpeg'], [Buffer.alloc(0), 'image/png']]) assert.equal((await upload(cookie, 'PROFILE', bytes, type)).status, 422);
      assert.equal((await upload(actors.PROVIDER.cookie, 'CNIC', Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413);
      assert.equal((await request('/profile/images/PROFILE', cookie, { method: 'POST', headers: { Origin: 'https://untrusted.example' } })).status, 403);
    });
  } finally { await db.$disconnect(); }
});
