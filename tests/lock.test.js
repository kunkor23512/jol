// PIN құлпының есептері
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPin, isValidPin, waitFor } from '../shared/lock.js';

test('PIN тек 4-6 сан', () => {
  assert.ok(isValidPin('1234'));
  assert.ok(isValidPin('123456'));
  assert.ok(!isValidPin('123'));
  assert.ok(!isValidPin('1234567'));
  assert.ok(!isValidPin('12a4'));
});

test('5 қатеге дейін күту жоқ, сосын екі есе өседі, ең көбі 15 минут', () => {
  assert.equal(waitFor(4), 0);
  assert.equal(waitFor(5), 30000);
  assert.equal(waitFor(6), 60000);
  assert.equal(waitFor(20), 15 * 60 * 1000);
});

test('PBKDF2 хэші: бірдей тұз — бірдей хэш, басқа тұз — басқа хэш', async () => {
  const s1 = new Uint8Array(16).fill(1), s2 = new Uint8Array(16).fill(2);
  const a = await hashPin('1234', s1, 1000), b = await hashPin('1234', s1, 1000), c = await hashPin('1234', s2, 1000);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(a, '1234');
});
