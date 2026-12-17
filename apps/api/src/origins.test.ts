import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontendOrigins } from './core/origins.js';

test('development permits exact loopback aliases without arbitrary origins or ports', () => {
  const origins = frontendOrigins('http://localhost:3000', false);
  assert.deepEqual([...origins].sort(), ['http://127.0.0.1:3000', 'http://localhost:3000']);
  for (const value of ['http://localhost:3001', 'http://127.0.0.1:4000', 'http://localhost.evil.test:3000', 'null', 'https://evil.test']) assert.equal(origins.has(value), false);
  assert.equal(frontendOrigins('http://127.0.0.1:3000', false).has('http://localhost:3000'), true);
});
test('production and non-loopback sites preserve exact configured origin restrictions', () => {
  assert.deepEqual([...frontendOrigins('http://localhost:3000', true)], ['http://localhost:3000']);
  assert.deepEqual([...frontendOrigins('https://society.example', false)], ['https://society.example']);
});
