import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

// Actual forms/router/auth context with a synthetic transport: never reset live passwords.
test('all role sign-ins and the two recovery pages retain their behavior', async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:3000' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, FormData: dom.window.FormData, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
  const nativeFetch = globalThis.fetch;
  const observers = new Set();
  class Observer {
    constructor(callback) { this.callback = callback; this.items = new Set(); observers.add(this); }
    observe(item) { this.items.add(item); }
    unobserve(item) { this.items.delete(item); }
    disconnect() { this.items.clear(); observers.delete(this); }
  }
  window.IntersectionObserver = Observer;
  const preferences = new Map();
  window.matchMedia = query => {
    if (!preferences.has(query)) preferences.set(query, { matches: !query.includes('(prefers-reduced-motion: reduce)'), listeners: new Set(), addEventListener(_type, fn) { this.listeners.add(fn); }, removeEventListener(_type, fn) { this.listeners.delete(fn); } });
    return preferences.get(query);
  };
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 900, width: 500, height: 400 });
  const frames = new Map(); let nextFrame = 0;
  window.requestAnimationFrame = fn => { frames.set(++nextFrame, fn); return nextFrame; };
  window.cancelAnimationFrame = id => frames.delete(id);
  let activeUser, lastLogin, lastReset, loginGate, finishLogin, resetGate, finishReset;
  const response = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/auth/me')) return activeUser ? response({ user: activeUser }) : response({ error: 'Please sign in' }, 401);
    if (path.endsWith('/auth/login')) {
      lastLogin = JSON.parse(options.body);
      if (loginGate) { loginGate = false; return new Promise(resolve => { finishLogin = () => resolve(response({ error: 'Invalid email or password' }, 401)); }); }
      activeUser = { id: 'synthetic-auth-user', name: 'Synthetic account', email: lastLogin.email, role: lastLogin.expectedRole, memberships: [], images: [] };
      return response({ user: activeUser });
    }
    if (path.endsWith('/auth/reset-password')) {
      lastReset = JSON.parse(options.body);
      if (resetGate) { resetGate = false; return new Promise(resolve => { finishReset = () => resolve(response({ error: 'Invalid or expired recovery token' }, 400)); }); }
      return response({ ok: true });
    }
    throw Error('Unexpected synthetic transport request: ' + path);
  };
  mkdirSync('.local-tests', { recursive: true }); const output = resolve('.local-tests/auth-forms.mjs');
  await build({ stdin: { contents: `
    import {createRoot} from 'react-dom/client';
    import {MemoryRouter,Routes,Route,useLocation} from 'react-router-dom';
    import {AuthProvider} from './frontend/src/context/AuthContext.jsx';
    import Login from './frontend/src/features/auth/pages/LoginPage.jsx';
    import Forgot from './frontend/src/features/auth/pages/ForgotPasswordPage.jsx';
    import Reset from './frontend/src/features/auth/pages/ResetPasswordPage.jsx';
    import Choice from './frontend/src/features/auth/pages/WorkspaceChoicePage.jsx';
    export {act} from 'react';
    function Destination(){return <h1 data-destination={useLocation().pathname}>Workspace opened</h1>}
    export function mount(container,path){const root=createRoot(container);root.render(<MemoryRouter initialEntries={[path]}><AuthProvider><Routes>{['super-admin','society-admin','resident','provider'].map(slug=><Route key={slug} path={'/login/'+slug} element={<Login roleSlug={slug}/>}/>)}<Route path='/forgot-password' element={<Forgot/>}/><Route path='/reset-password' element={<Reset/>}/><Route path='/login' element={<Choice/>}/><Route path='/:role' element={<Destination/>}/></Routes></AuthProvider></MemoryRouter>);return root;}
  `, loader: 'jsx', resolveDir: resolve('.') }, outfile: output, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', define: { 'import.meta.env.VITE_API_URL': JSON.stringify('http://localhost:4000/api/v1') } });
  const { mount, act } = await import(pathToFileURL(output));
  const container = document.getElementById('root'); let root;
  async function show(path) { if (root) await act(async () => root.unmount()); activeUser = undefined; await act(async () => { root = mount(container, path); }); }
  async function until(check) { const deadline = Date.now() + 5000; while (Date.now() < deadline) { if (check()) return; await act(async () => new Promise(resolve => setTimeout(resolve, 10))); } assert.fail(container.textContent.slice(0, 600)); }
  async function fill(name, value) { const input = container.querySelector(`[name="${name}"]`); assert.ok(input, name); await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new window.Event('input', { bubbles: true })); }); }
  async function submit() { await act(async () => container.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))); }
  try {
    await t.test('four sign-in forms keep credential fields, role checks and workspace navigation', async () => {
      for (const [slug, role, title] of [['super-admin', 'SUPER_ADMIN', 'Platform Super Admin'], ['society-admin', 'SOCIETY_ADMIN', 'Society Admin'], ['resident', 'RESIDENT', 'Resident'], ['provider', 'PROVIDER', 'Service Provider']]) {
        await show('/login/' + slug); const form = container.querySelector('form'); assert.ok(container.querySelector('.auth-polished'));
        assert.equal(form.querySelectorAll('input').length, 2); assert.equal(form.querySelectorAll('button').length, 1);
        assert.match(container.querySelector('#signin-title').textContent, new RegExp(title)); assert.equal(form.getAttribute('aria-labelledby'), 'signin-title');
        const email = form.querySelector('[name="email"]'), password = form.querySelector('[name="password"]');
        assert.equal(email.type, 'email'); assert.equal(email.autocomplete, 'username'); assert.ok(email.required);
        assert.equal(password.type, 'password'); assert.equal(password.autocomplete, 'current-password'); assert.ok(password.required);
        assert.ok(form.querySelector('a[href="/forgot-password"]')); assert.ok(form.querySelector('a[href="/login"]'));
        assert.equal(!!form.querySelector('a[href^="/register"]'), ['resident', 'provider'].includes(slug));
        assert.ok(container.querySelector('.auth-art.artwork-motion'));
        await fill('email', slug + '@synthetic.test'); await fill('password', 'Synthetic-only-login-123'); await submit();
        await until(() => container.querySelector('[data-destination]'));
        assert.equal(container.querySelector('[data-destination]').dataset.destination, '/' + slug);
        assert.deepEqual(lastLogin, { email: slug + '@synthetic.test', password: 'Synthetic-only-login-123', expectedRole: role });
      }
    });
    await t.test('sign-in busy state blocks duplicate submits and errors retain entered values', async () => {
      await show('/login/resident'); await fill('email', 'error@synthetic.test'); await fill('password', 'Synthetic-error-only'); loginGate = true; await submit();
      assert.equal(container.querySelector('form').getAttribute('aria-busy'), 'true'); assert.equal(container.querySelector('button').disabled, true); assert.ok(container.querySelector('.auth-submit-spinner'));
      await act(async () => finishLogin()); await until(() => container.querySelector('[role="alert"]'));
      assert.match(container.querySelector('[role="alert"]').textContent, /Invalid email or password/);
      assert.equal(container.querySelector('button').disabled, false); assert.equal(container.querySelector('[name="email"]').value, 'error@synthetic.test'); assert.equal(container.querySelector('[name="password"]').value, 'Synthetic-error-only');
    });
    await t.test('help link opens support steps and the existing one-time token reset form', async () => {
      await show('/login/provider'); await act(async () => container.querySelector('.auth-help-link').click()); await until(() => container.querySelector('#recovery-title'));
      assert.equal(container.querySelectorAll('.auth-recovery-steps li').length, 3); assert.match(container.textContent, /platform administrator/); assert.match(container.textContent, /15 minutes/);
      assert.equal(container.querySelector('form'), null);
      await act(async () => container.querySelector('a[href="/reset-password"]').click()); await until(() => container.querySelector('#reset-title'));
      const token = container.querySelector('[name="token"]'), password = container.querySelector('[name="password"]');
      assert.equal(token.minLength, 32); assert.ok(token.required); assert.equal(token.autocomplete, 'off');
      assert.equal(password.type, 'password'); assert.equal(password.minLength, 12); assert.equal(password.maxLength, 128); assert.equal(password.autocomplete, 'new-password');
      assert.equal(container.querySelectorAll('input').length, 2);
    });
    await t.test('reset preserves error, busy and success flows without adding password inputs', async () => {
      await show('/reset-password'); await fill('token', 'synthetic-token-'.repeat(4)); await fill('password', 'Synthetic-new-password-123'); resetGate = true; await submit();
      assert.equal(container.querySelector('form').getAttribute('aria-busy'), 'true'); assert.equal(container.querySelector('button').disabled, true); assert.match(container.querySelector('button').textContent, /Updating password/);
      await act(async () => finishReset()); await until(() => container.querySelector('[role="alert"]'));
      assert.match(container.querySelector('[role="alert"]').textContent, /Invalid or expired recovery token/); assert.equal(container.querySelector('[name="token"]').value, 'synthetic-token-'.repeat(4));
      await submit(); await until(() => container.querySelector('.auth-reset-success'));
      assert.deepEqual(lastReset, { token: 'synthetic-token-'.repeat(4), password: 'Synthetic-new-password-123' });
      assert.equal(container.querySelector('.auth-reset-success').getAttribute('role'), 'status'); assert.match(container.textContent, /Password changed/); assert.equal(container.querySelector('form'), null);
      assert.ok(container.querySelector('.auth-reset-success a[href="/login"]'));
    });
    await t.test('auth reveal supports focus and reduced motion, with no pending work after unmount', async () => {
      await show('/login/society-admin'); const form = container.querySelector('.auth-form'); assert.equal(form.dataset.reveal, 'pending');
      container.querySelector('[name="email"]').focus(); assert.equal(form.dataset.reveal, 'visible');
      const reduced = preferences.get('(prefers-reduced-motion: reduce)'); reduced.matches = true; reduced.listeners.forEach(fn => fn());
      assert.equal(container.querySelector('[data-reveal="pending"]'), null);
      await act(async () => root.unmount()); root = undefined;
      assert.equal(observers.size, 0); assert.equal(frames.size, 0); for (const preference of preferences.values()) assert.equal(preference.listeners.size, 0);
    });
  } finally { if (root) await act(async () => root.unmount()); globalThis.fetch = nativeFetch; dom.window.close(); }
});
