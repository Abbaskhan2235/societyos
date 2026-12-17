import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

test('landing navigation, stationary hover targets and accessible motion', async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:3000' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const nativeFetch = globalThis.fetch;
  const categories = ['Plumbing','Electrical','AC maintenance','Cleaning','Pest control','Carpentry'].map((name, index) => ({ id: String(index), name }));
  let servicesMode = 'ok';
  globalThis.fetch = async url => {
    assert.ok(String(url).endsWith('/public/options'));
    return new Response(JSON.stringify(servicesMode === 'error' ? { error: 'Synthetic services unavailable' } : { societies: [], categories: servicesMode === 'empty' ? [] : categories }), { status: servicesMode === 'error' ? 503 : 200, headers: { 'Content-Type': 'application/json' } });
  };
  const scrollCalls = [];
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = function () { scrollCalls.push(this.id); };
  const frames = new Map(); let nextFrame = 0;
  window.requestAnimationFrame = fn => { frames.set(++nextFrame, fn); return nextFrame; };
  window.cancelAnimationFrame = id => frames.delete(id);
  const preference = matches => ({ matches, listeners: new Set(), addEventListener(_event, fn) { this.listeners.add(fn); }, removeEventListener(_event, fn) { this.listeners.delete(fn); } });
  const pointer = preference(true), reduced = preference(false);
  window.matchMedia = query => query.includes('(hover: hover)') ? pointer : reduced;
  const observers = new Set();
  class Observer {
    constructor(callback) { this.callback = callback; this.items = new Set(); observers.add(this); }
    observe(item) { this.items.add(item); }
    unobserve(item) { this.items.delete(item); }
    disconnect() { this.items.clear(); observers.delete(this); }
  }
  window.IntersectionObserver = Observer;
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 900, width: 500, height: 400 });
  mkdirSync('.local-tests', { recursive: true }); const output = resolve('.local-tests/landing-motion.mjs');
  await build({ stdin: { contents: `export {default as Home} from './frontend/src/features/public/pages/HomePage.jsx'; export {default as MotionArtwork} from './frontend/src/components/ui/MotionArtwork.jsx'; export {default as PublicLayout} from './frontend/src/layouts/PublicLayout.jsx'; export {default as WorkspaceChoice} from './frontend/src/features/auth/pages/WorkspaceChoicePage.jsx'; export {default as App} from './frontend/src/app/App.jsx';`, resolveDir: resolve('.') }, outfile: output, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', define: { 'import.meta.env.VITE_API_URL': JSON.stringify('http://localhost:4000/api/v1') } });
  const { Home, MotionArtwork, PublicLayout, WorkspaceChoice, App } = await import(pathToFileURL(output));
  const { createElement: h, act } = await import('react'); const { createRoot } = await import('react-dom/client'); const { MemoryRouter } = await import('react-router-dom');
  const root = createRoot(document.getElementById('root'));
  let renderVersion = 0;
  async function render(component, path = '/') { await act(async () => root.render(h(MemoryRouter, { key: ++renderVersion, initialEntries: [path] }, component))); }
  function move(element, type = 'mouse', clientX = 500, clientY = 1300) { const event = new window.MouseEvent('pointermove', { bubbles: true, clientX, clientY }); Object.defineProperty(event, 'pointerType', { value: type }); element.dispatchEvent(event); }
  function paint() { for (const [id, fn] of frames) { frames.delete(id); fn(); } }
  function leave(element) { element.dispatchEvent(new window.MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body })); }
  try {
    await t.test('header has one login CTA and hero retains the signup action', async () => {
      await render(h(Home));
      assert.equal(document.querySelectorAll('.public-header .actions a').length, 1);
      assert.equal(document.querySelector('.public-header .button').getAttribute('href'), '/login');
      assert.equal(document.querySelector('.public-header').textContent.includes('Get started'), false);
      assert.equal(document.querySelector('#workspaces'), null);
      assert.equal(document.querySelector('.landing-page .role-access-grid'), null);
      assert.ok(document.querySelector('.hero-actions a[href="/register"]'));
      assert.equal(document.querySelectorAll('.service-tile[href="/register"]').length, 6);
      assert.equal(document.querySelectorAll('.neighbourhood-scene').length, 1, 'existing hero stays separate from shared artwork motion');
      assert.equal(document.querySelector('.neighbourhood-scene .artwork-motion'), null);
      for (const id of ['how','services','about','help']) { assert.ok(document.getElementById(id)); assert.ok(document.querySelector(`.public-nav a[href="/#${id}"]`)); }
      assert.equal(document.querySelectorAll('#help details').length, 9);
      assert.ok(document.querySelector('#help a[href="/forgot-password"]'));
      await render(h(PublicLayout));
      assert.equal(document.querySelectorAll('.public-header .actions a').length, 1);
      assert.ok(document.querySelector('.public-header .button[href="/login"]'));
    });
    await t.test('header navigation scrolls within the mounted landing and tracks the visible section', async () => {
      await render(h(App)); const hero = document.querySelector('.hero');
      await act(async () => document.querySelector('.public-nav a[href="/#about"]').click()); paint();
      assert.equal(document.querySelector('.hero'), hero, 'section click keeps the same landing instance');
      assert.ok(scrollCalls.includes('about')); assert.equal(document.querySelector('.public-nav a[href="/#about"]').getAttribute('aria-current'), 'location');
      const help = document.getElementById('help'); const navObserver = [...observers].find(observer => observer.items.has(help)); assert.ok(navObserver);
      await act(async () => navObserver.callback([{ target: help, isIntersecting: true }]));
      assert.equal(document.querySelector('.public-nav a[href="/#help"]').getAttribute('aria-current'), 'location');
    });
    await t.test('removed information pages redirect to landing sections; legal pages remain separate', async () => {
      for (const [path, id] of [['/services','services'],['/how-it-works','how'],['/about','about'],['/help','help']]) {
        await render(h(App), path); paint(); assert.ok(document.querySelector('.landing-page')); assert.equal(document.querySelector('.information-page'), null); assert.ok(scrollCalls.includes(id));
        assert.equal(document.querySelector(`.public-nav a[href="/#${id}"]`).getAttribute('aria-current'), 'location');
      }
      for (const [path, title] of [['/privacy','Privacy notice'],['/terms','Terms of use']]) { await render(h(App), path); assert.equal(document.querySelector('main h1').textContent, title); assert.ok(document.querySelector('.public-nav a[href="/#help"]')); }
    });
    await t.test('landing services retain public API data, retry and empty states', async () => {
      servicesMode = 'error'; await render(h(Home)); assert.match(document.querySelector('#services [role="alert"]').textContent, /Synthetic services unavailable/);
      servicesMode = 'ok'; await act(async () => document.querySelector('#services .alert button').click()); assert.equal(document.querySelectorAll('#services .service-tile').length, 6);
      assert.match(document.querySelector('#services').textContent, /Plumbing/);
      servicesMode = 'empty'; await render(h(Home)); assert.equal(document.querySelectorAll('#services .service-tile').length, 0); assert.match(document.querySelector('#services').textContent, /No service categories are currently available/);
      servicesMode = 'ok';
    });
    await t.test('category pointer work is bounded, coalesced and cleared on exit/touch/preferences', async () => {
      await render(h(Home)); const tile = document.querySelector('.service-tile');
      move(tile); move(tile, 'mouse', 9999, 9999); assert.equal(frames.size, 1); paint();
      assert.equal(tile.style.getPropertyValue('--art-ry'), '4.5deg'); assert.equal(tile.style.getPropertyValue('--art-rx'), '-3.5deg');
      assert.equal(tile.style.transform, '', 'link hit area does not move');
      leave(tile); assert.equal(tile.style.getPropertyValue('--art-ry'), '');
      move(tile, 'touch'); assert.equal(frames.size, 0);
      move(tile); pointer.matches = false; pointer.listeners.forEach(fn => fn()); assert.equal(frames.size, 0);
      move(tile); assert.equal(frames.size, 0);
      pointer.matches = true; pointer.listeners.forEach(fn => fn());
    });
    await t.test('reveal supports intersection, keyboard focus and live reduced-motion changes', async () => {
      await render(h(Home));
      const card = document.querySelector('.step-card'); assert.equal(card.dataset.reveal, 'pending');
      const observer = [...observers].find(observer => observer.items.has(card)); assert.ok(observer);
      observer.callback([{ target: card, isIntersecting: true }]); assert.equal(card.dataset.reveal, 'visible'); assert.equal(observer.items.has(card), false);
      const summary = document.querySelector('.faq-list summary'), faq = summary.closest('details'); assert.equal(faq.dataset.reveal, 'pending'); summary.focus(); assert.equal(faq.dataset.reveal, 'visible');
      reduced.matches = true; reduced.listeners.forEach(fn => fn()); assert.equal(document.querySelectorAll('[data-reveal="pending"]').length, 0);
      reduced.matches = false; reduced.listeners.forEach(fn => fn());
      await render(h('div')); window.IntersectionObserver = undefined;
      await render(h(Home)); assert.equal(document.querySelectorAll('[data-reveal="pending"]').length, 0, 'missing browser API never hides content');
    });
    await t.test('workspace selection has three cards, header administrator access and keyboard-safe reveals', async () => {
      window.IntersectionObserver = Observer;
      await render(h(WorkspaceChoice));
      const page = document.querySelector('.workspace-choice-page'); assert.ok(page);
      assert.equal(page.querySelector('h1').textContent, 'Choose your workspace.');
      assert.equal(page.querySelectorAll('.role-access-card').length, 3);
      assert.equal(page.querySelector('.role-access-card[href="/login/super-admin"]'), null);
      assert.equal(page.querySelectorAll('a[href="/login/super-admin"]').length, 1);
      assert.ok(page.querySelector('header .button[href="/login/super-admin"]'));
      for (const slug of ['society-admin', 'resident', 'provider']) assert.ok(page.querySelector(`.role-access-card[href="/login/${slug}"]`));
      assert.ok(page.querySelector('a[href="/register"]')); assert.ok(page.querySelector('header .brand[href="/"]'));
      const card = page.querySelector('.role-access-card'); assert.equal(card.dataset.reveal, 'pending');
      card.focus(); assert.equal(card.dataset.reveal, 'visible');
      const other = page.querySelector('.role-provider'), observer = [...observers].find(observer => observer.items.has(other));
      observer.callback([{ target: other, isIntersecting: true }]); assert.equal(other.dataset.reveal, 'visible');
      const artwork = page.querySelector('.artwork-motion'); move(artwork); paint(); assert.equal(artwork.style.getPropertyValue('--art-ry'), '4.5deg'); leave(artwork);
      reduced.matches = true; reduced.listeners.forEach(fn => fn()); assert.equal(page.querySelectorAll('[data-reveal="pending"]').length, 0);
      reduced.matches = false; reduced.listeners.forEach(fn => fn());
      await render(h(Home)); assert.equal(document.querySelectorAll('.role-access-card').length, 0, 'landing uses its header login link instead of duplicate role cards'); assert.ok(document.querySelector('.public-header .button[href="/login"]'));
    });
    await t.test('shared illustration motion adds no controls and cancels frames on unmount', async () => {
      await render(h(MotionArtwork, { className: 'test-art', 'aria-hidden': true }, h('img', { src: '/theme/neighbourhood.png', alt: '' })));
      const artwork = document.querySelector('.artwork-motion');
      assert.equal(artwork.querySelectorAll('a,button,input,[tabindex]').length, 0);
      move(artwork); paint(); assert.equal(artwork.style.getPropertyValue('--art-ry'), '4.5deg');
      leave(artwork); assert.equal(artwork.style.getPropertyValue('--art-ry'), '');
      move(artwork); assert.equal(frames.size, 1); await render(h('div')); assert.equal(frames.size, 0);
      assert.equal(pointer.listeners.size, 0); assert.equal(reduced.listeners.size, 0); assert.equal(observers.size, 0);
    });
  } finally { await act(async () => root.unmount()); globalThis.fetch = nativeFetch; dom.window.close(); }
});
