import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

test('decorative hero respects pointer and motion preferences and cleans up scheduled work', async () => {
  const dom = new JSDOM('<div id="root"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const frames = new Map(); let next = 0; const listeners = new Set();
  const preference = { matches: true, addEventListener: (_, fn) => listeners.add(fn), removeEventListener: (_, fn) => listeners.delete(fn) };
  window.matchMedia = () => preference;
  window.requestAnimationFrame = fn => { frames.set(++next, fn); return next; };
  window.cancelAnimationFrame = id => frames.delete(id);
  mkdirSync('.local-tests', { recursive: true });
  const output = resolve('.local-tests/hero-scene.mjs');
  await build({ entryPoints: ['frontend/src/features/public/components/NeighbourhoodScene.jsx'], outfile: output, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external' });
  const { default: Scene } = await import(pathToFileURL(output));
  const { createElement, act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  try {
    await act(async () => root.render(createElement(Scene)));
    const scene = document.querySelector('[role="img"]');
    scene.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 400 });
    const move = (type, x = 500, y = 400) => {
      const event = new window.MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerType', { value: type }); scene.dispatchEvent(event);
    };
    assert.equal(scene.querySelectorAll('a,button,input').length, 0, 'decorative art adds no controls');
    move('mouse'); move('mouse', 999, 999);
    assert.equal(frames.size, 1, 'pointer bursts queue at most one paint');
    for (const [id, fn] of frames) { frames.delete(id); fn(); }
    assert.equal(scene.style.getPropertyValue('--scene-ry'), '4.5deg', 'tilt remains bounded outside the image');
    scene.dispatchEvent(new window.MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body }));
    assert.equal(scene.style.getPropertyValue('--scene-ry'), '', 'leaving returns to the resting scene');
    move('touch'); assert.equal(frames.size, 0, 'touch scrolling does not tilt the scene');
    move('mouse'); preference.matches = false; listeners.forEach(fn => fn());
    assert.equal(frames.size, 0, 'changing motion preference cancels pending work');
    move('mouse'); assert.equal(frames.size, 0, 'reduced-motion mode remains static');
    preference.matches = true; listeners.forEach(fn => fn()); move('mouse');
    assert.equal(frames.size, 1);
  } finally {
    await act(async () => root.unmount());
    assert.equal(frames.size, 0, 'unmount cancels pending paint');
    assert.equal(listeners.size, 0, 'unmount removes the preference listener');
    dom.window.close();
  }
});
