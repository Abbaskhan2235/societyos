import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { parse } from 'dotenv';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const env = parse(readFileSync('apps/api/.env', 'utf8'));
const base = process.env.TEST_API_URL || 'http://localhost:4000/api/v1';
test('profile shortcut navigation and multipart upload refresh the header avatar without reloading', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:3000' });
  const nativeFetch = globalThis.fetch; let cookie = ''; let root;
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, FormData: dom.window.FormData, Event: dom.window.Event, XMLHttpRequest: dom.window.XMLHttpRequest, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  window.scrollTo = () => {};
  globalThis.fetch = async (url, options = {}) => {
    const headers = new Headers(options.headers); headers.set('Origin', 'http://localhost:3000'); if (cookie) headers.set('Cookie', cookie);
    const response = await nativeFetch(url, { ...options, headers });
    const session = response.headers.get('set-cookie'); if (session) { cookie = session.split(';')[0]; const api = new URL(base); api.hostname = window.location.hostname; dom.cookieJar.setCookieSync(cookie, api.origin); }
    return response;
  };
  mkdirSync('.local-tests', { recursive: true });
  const output = resolve('.local-tests/profile-images-dom.mjs');
  await build({ entryPoints: ['scripts/frontend-test-entry.jsx'], outfile: output, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', define: { 'import.meta.env.VITE_API_URL': JSON.stringify(base) } });
  const { act, mount } = await import(pathToFileURL(output));
  const until = async check => { const deadline = Date.now() + 8000; while (Date.now() < deadline) { if (check()) return; await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); }); } assert.fail('Profile view did not settle: ' + document.body.textContent.slice(-1400)); };
  try {
    const options = (await (await fetch(base + '/public/options')).json()).data;
    const email = `synthetic-avatar-dom-${randomUUID()}@demo.societyos.test`;
    const registered = await fetch(base + '/auth/register/resident', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Synthetic avatar DOM resident', email, password: env.DEMO_PASSWORD, societyId: options.societies[0].id, unitId: options.societies[0].units[0].id }) });
    assert.equal(registered.status, 201);
    assert.equal((await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: env.DEMO_PASSWORD }) })).status, 200);
    await act(async () => { root = mount(document.getElementById('root'), '/resident'); });
    await until(() => document.querySelector('.profile-shortcut'));
    const shortcut = document.querySelector('.profile-shortcut'); assert.equal(shortcut.getAttribute('href'), '/resident/profile');
    await act(async () => shortcut.click());
    await until(() => document.querySelector('#image-file-PROFILE'));
    assert.equal(document.querySelector('.profile-shortcut').getAttribute('aria-current'), 'page');
    assert.equal(document.querySelector('#image-file-CNIC'),null);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
    const upload = async kind => {
      const input = document.getElementById('image-file-' + kind);
      Object.defineProperty(input, 'files', { configurable: true, value: [new window.File([png], 'Synthetic DOM.png', { type: 'image/png' })] });
      await act(async () => input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
    };
    await upload('PROFILE');
    await until(() => document.querySelector('.profile-shortcut .avatar img') && document.body.textContent.includes('Profile photo updated.'));
    const first = document.querySelector('.profile-shortcut img').src;
    assert.match(first, /\/profile\/images\/PROFILE\/content\?v=/);
    await upload('PROFILE'); await until(() => document.querySelector('.profile-shortcut img').src !== first);
    assert.equal(document.querySelector('a[href*="/CNIC/content"]'),null);
    assert.equal(document.querySelector('.alert.error'), null);
  } finally {
    if (root) await act(async () => root.unmount()); globalThis.fetch = nativeFetch; dom.window.close();
  }
});
