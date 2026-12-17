import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'dotenv';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const env = parse(readFileSync('apps/api/.env', 'utf8'));
const base = (process.env.TEST_API_URL || 'http://localhost:4000/api').replace(/\/v1$/, '') + '/v1';
test('browser-style login and cookie requests work from both local frontend hostnames', async t => {
  mkdirSync('.local-tests', { recursive: true });
  const output = resolve('.local-tests/local-api-url.mjs');
  const configured = new URL(base); configured.hostname = 'localhost';
  await build({ entryPoints: ['frontend/src/lib/http.js'], outfile: output, bundle: true, platform: 'node', format: 'esm', define: { 'import.meta.env.VITE_API_URL': JSON.stringify(configured.href) } });
  for (const hostname of ['localhost', '127.0.0.1']) {
    await t.test(hostname + ' permits credentialed registration choices, login and session', async () => {
      const dom = new JSDOM('', { url: `http://${hostname}:3000` });
      globalThis.window = dom.window;
      try {
        const { API, resolveApiUrl } = await import(pathToFileURL(output).href + '?host=' + hostname);
        assert.equal(new URL(API).hostname, hostname, 'API and frontend must use the same cookie hostname');
        assert.equal(resolveApiUrl('/api/v1', window.location), '/api/v1');
        assert.equal(resolveApiUrl('https://api.society.example/api/v1', window.location), 'https://api.society.example/api/v1');
        const call = (path, body) => new Promise((resolve, reject) => {
          const xhr = new window.XMLHttpRequest(); xhr.open(body ? 'POST' : 'GET', API + path); xhr.withCredentials = true; xhr.responseType = 'json'; xhr.timeout = 5000;
          if (body) xhr.setRequestHeader('Content-Type', 'application/json');
          xhr.onload = () => resolve({ status: xhr.status, body: xhr.response });
          xhr.onerror = () => reject(new Error('Browser-style request blocked for ' + hostname));
          xhr.ontimeout = () => reject(new Error('Local API request timed out'));
          xhr.send(body ? JSON.stringify(body) : null);
        });
        const options = await call('/public/options'); assert.equal(options.status, 200); assert.ok(options.body.data.societies.length);
        const login = await call('/auth/login', { email: 'super@demo.societyos.test', password: env.DEMO_PASSWORD, expectedRole: 'SUPER_ADMIN' }); assert.equal(login.status, 200);
        const me = await call('/auth/me'); assert.equal(me.status, 200); assert.equal(me.body.data.user.role, 'SUPER_ADMIN');
        assert.equal((await call('/auth/logout', {})).status, 200);
        assert.equal((await call('/auth/me')).status, 401);
      } finally { dom.window.close(); }
    });
  }
  await t.test('untrusted browser origins still cannot read CORS responses or mutate accounts', async () => {
    const headers = { Origin: 'https://untrusted.example' };
    const health = await fetch(base + '/health', { headers }); assert.equal(health.headers.get('access-control-allow-origin'), null);
    assert.equal((await fetch(base + '/auth/logout', { method: 'POST', headers })).status, 403);
  });
});
