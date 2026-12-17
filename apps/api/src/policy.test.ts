import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, moneyToMinor } from './policy.js';
test('completion requires an in-progress booking', () => {
  assert.equal(canTransition('AWAITING_CONFIRMATION', 'COMPLETED'), false);
  assert.equal(canTransition('IN_PROGRESS', 'COMPLETED'), true);
  assert.equal(canTransition('CANCELLED', 'ACCEPTED'), false);
});
test('money is stored as integer minor units', () => {
  assert.equal(moneyToMinor(1250.50), 125050);
  assert.throws(() => moneyToMinor(-1));
  assert.throws(() => moneyToMinor(Infinity));
});
