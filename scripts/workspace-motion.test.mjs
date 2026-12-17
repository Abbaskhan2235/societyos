import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

test('shared workspace motion covers every role without replacing forms or controls', async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:3000' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const frames = new Map(); let nextFrame = 0;
  window.requestAnimationFrame = fn => { frames.set(++nextFrame, fn); return nextFrame; };
  window.cancelAnimationFrame = id => frames.delete(id);
  const preference = { matches: false, listeners: new Set(), addEventListener(_type, fn) { this.listeners.add(fn); }, removeEventListener(_type, fn) { this.listeners.delete(fn); } };
  window.matchMedia = () => preference;
  const observers = new Set();
  class Observer {
    constructor(callback) { this.callback = callback; this.items = new Set(); observers.add(this); }
    observe(element) { observers.add(this); this.items.add(element); }
    unobserve(element) { this.items.delete(element); }
    disconnect() { this.items.clear(); observers.delete(this); }
  }
  window.IntersectionObserver = Observer;
  window.HTMLElement.prototype.getBoundingClientRect = function () { return { top: this.classList.contains('in-viewport') ? 100 : 900, left: 0, width: 500, height: 200 }; };
  mkdirSync('.local-tests', { recursive: true }); const output = resolve('.local-tests/workspace-motion.mjs');
  await build({ entryPoints: ['frontend/src/layouts/DashboardLayout.jsx'], outfile: output, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', define: { 'import.meta.env.VITE_API_URL': JSON.stringify('http://localhost:4000/api/v1') } });
  const { default: Layout } = await import(pathToFileURL(output));
  const { createElement: h, act, useState } = await import('react'); const { createRoot } = await import('react-dom/client'); const { MemoryRouter } = await import('react-router-dom');
  const root = createRoot(document.getElementById('root')); const saves = [], mobileCalls = [];
  const roles = { SUPER_ADMIN: 'super-admin', SOCIETY_ADMIN: 'society-admin', RESIDENT: 'resident', PROVIDER: 'provider' };
  const society = { id: 'synthetic-society', name: 'Synthetic society', active: true };
  function SampleForm() {
    const [value, setValue] = useState('Original value');
    return h('form', { onSubmit: event => { event.preventDefault(); saves.push(value); } }, h('label', null, 'Name', h('input', { name: 'name', value, required: true, onChange: event => setValue(event.target.value) })), h('button', { className: 'button' }, 'Save profile'));
  }
  async function render({ role = 'RESIDENT', module = 'profile', extras = 0, formBelow = false } = {}) {
    const slug = roles[role], base = '/' + slug;
    const props = { user: { id: role, role, name: 'Synthetic account', email: 'synthetic@example.test', images: [], memberships: [{ societyId: society.id, society, approved: true, status: 'APPROVED' }], provider: role === 'PROVIDER' ? { businessName: 'Synthetic services' } : undefined }, mobile: false, setMobile: value => mobileCalls.push(value), superAdmin: role === 'SUPER_ADMIN', societyId: society.id, societies: [society], selectSociety: () => {}, setPage: () => {}, module, base, icons: {}, data: { stats: { notifications: 2 } }, logout: async () => {}, router: { push: () => {} }, setError: () => {}, heading: module };
    const content = h('main', { className: 'dashboard-content' },
      h('div', { className: 'page-heading' }, h('h1', null, module)),
      h('section', { className: 'panel form-panel test-form' + (formBelow ? '' : ' in-viewport') }, h(SampleForm)),
      h('a', { className: 'stat-card', href: base + '/requests' }, 'Requests'),
      h('section', { className: 'panel outer-panel' }, h('div', { className: 'panel nested-panel' }, 'Nested content')),
      h('div', { className: 'resource-list' }, ...Array.from({ length: extras }, (_, index) => h('article', { className: 'panel resource-card late-card', key: index }, 'Async record ' + index))));
    await act(async () => root.render(h(MemoryRouter, { key: role, initialEntries: [base + '/profile'] }, h(Layout, props, content))));
  }
  async function paint() { await act(async () => { for (const [id, fn] of frames) { frames.delete(id); fn(); } }); }
  async function fill(value) { const input = document.querySelector('[name="name"]'); await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new window.Event('input', { bubbles: true })); }); }
  try {
    await t.test('Super Admin, Society Admin, Resident and Provider share effects and keep navigation', async () => {
      for (const [role, slug] of Object.entries(roles)) {
        await render({ role });
        assert.ok(document.querySelector('.workspace-effects.workspace-' + slug));
        assert.equal(document.querySelector('.test-form').getAttribute('data-workspace-reveal'), 'visible');
        assert.equal(document.querySelector('.outer-panel').getAttribute('data-workspace-reveal'), 'pending');
        assert.equal(document.querySelector('.nested-panel').hasAttribute('data-workspace-reveal'), false, 'nested surfaces do not stack transforms');
        assert.ok(document.querySelector(`.sidebar a[href="/${slug}/profile"]`));
        assert.equal(document.querySelector('.profile-shortcut').getAttribute('href'), '/' + slug + '/profile');
        assert.equal(document.querySelector('input[name="name"]').value, 'Original value');
        await act(async () => document.querySelector('[aria-label="Toggle navigation"]').click()); assert.equal(mobileCalls.at(-1), true);
      }
    });
    await t.test('async records reveal once and live forms keep their values, identity and submit handler', async () => {
      await render(); const input = document.querySelector('[name="name"]'); const panel = document.querySelector('.test-form');
      input.focus(); await fill('Typed while records load');
      await render({ extras: 1 }); assert.equal(document.querySelector('[name="name"]'), input); assert.equal(input.value, 'Typed while records load');
      assert.ok(frames.size <= 1, 'mutation bursts schedule at most one scan'); await paint();
      const card = document.querySelector('.late-card'); assert.equal(card.getAttribute('data-workspace-reveal'), 'pending');
      const observer = [...observers].find(observer => observer.items.has(card)); assert.ok(observer);
      observer.callback([{ target: card, isIntersecting: true }]); assert.equal(card.getAttribute('data-workspace-reveal'), 'visible');
      await act(async () => document.querySelector('.test-form button').click()); assert.equal(saves.at(-1), 'Typed while records load');
      assert.notEqual(panel.getAttribute('data-workspace-reveal'), 'pending');
      await render({ extras: 0 }); await paint(); assert.equal(observer.items.has(card), false); assert.equal(card.hasAttribute('data-workspace-reveal'), false);
      await render({ module: 'requests' }); assert.equal(document.querySelector('[name="name"]'), input); assert.equal(input.value, 'Typed while records load');
    });
    await t.test('keyboard focus reveals immediately; reduced-motion and missing-API modes keep content visible', async () => {
      await render({ role: 'SOCIETY_ADMIN', formBelow: true });
      const panel = document.querySelector('.test-form'); assert.equal(panel.getAttribute('data-workspace-reveal'), 'pending');
      document.querySelector('[name="name"]').focus(); assert.equal(panel.getAttribute('data-workspace-reveal'), 'instant');
      await fill('Retain focused text'); await render({ role: 'SOCIETY_ADMIN', formBelow: true, extras: 2 });
      preference.matches = true; preference.listeners.forEach(fn => fn());
      assert.equal(frames.size, 0); assert.equal(document.querySelector('[data-workspace-reveal]'), null); assert.equal(document.querySelector('[name="name"]').value, 'Retain focused text');
      preference.matches = false; preference.listeners.forEach(fn => fn()); assert.equal(panel.getAttribute('data-workspace-reveal'), 'instant');
      window.IntersectionObserver = undefined; await render({ role: 'SUPER_ADMIN', formBelow: true }); assert.equal(document.querySelector('[data-workspace-reveal]'), null);
      window.IntersectionObserver = Observer;
    });
    await t.test('unmount cleans observers, preference listeners and queued async scans', async () => {
      await render({ role: 'PROVIDER' }); await render({ role: 'PROVIDER', extras: 1 });
      await act(async () => root.unmount());
      assert.equal(frames.size, 0); assert.equal(observers.size, 0); assert.equal(preference.listeners.size, 0);
    });
  } finally { await act(async () => root.unmount()); dom.window.close(); }
});
