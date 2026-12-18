// Конвертке бөлу, қалдық, күндік лимит, ай қорытындысы тесттері
import test from 'node:test';
import assert from 'node:assert/strict';
import { allocate, balances, dailyLimit, monthSummary, goalProgress, toInt } from '../qor/logic/envelopes.js';

const RULES = [
  { envelopeId: 'study', type: 'fixed', value: 1000 },
  { envelopeId: 'food', type: 'fixed', value: 1000 },
  { envelopeId: 'save', type: 'percent', value: 20 },
];
const asMap = (parts) => Object.fromEntries(parts.map((p) => [p.envelopeId, p.amount]));

test('бөлу: тіркелген сома, пайыз, қалғаны "басқа"', () => {
  const m = asMap(allocate(10000, RULES, 'other'));
  assert.deepEqual(m, { study: 1000, food: 1000, save: 2000, other: 6000 });
});

test('бөлу: сома толығымен бөлінеді (жоғалмайды)', () => {
  for (const amount of [1, 999, 1500, 2001, 12345, 777777]) {
    const total = allocate(amount, RULES, 'other').reduce((s, p) => s + p.amount, 0);
    assert.equal(total, amount, String(amount));
  }
});

test('бөлу: кіріс аз болса тіркелгендер ретімен толады', () => {
  assert.deepEqual(asMap(allocate(1500, RULES, 'other')), { study: 1000, food: 500 });
});

test('бөлу: пайыз бүтін санға төмен дөңгелектенеді', () => {
  const m = asMap(allocate(2999, RULES, 'other')); // 20% = 599.8 → 599, бірақ қалғаны 999
  assert.equal(m.save, 599);
  assert.equal(m.other, 400);
});

test('бөлу: 0 немесе теріс кіріс бөлінбейді', () => {
  assert.deepEqual(allocate(0, RULES, 'other'), []);
  assert.deepEqual(allocate(-500, RULES, 'other'), []);
});

test('қалдық: бөлу + көшіру − шығыс, 0-ден төмен түсе алады', () => {
  const envs = [{ id: 'food' }, { id: 'other' }];
  const txs = [
    { type: 'income', amount: 5000 }, // конвертке тікелей әсер етпейді
    { type: 'alloc', envelopeId: 'food', amount: 1000 },
    { type: 'alloc', envelopeId: 'other', amount: 4000 },
    { type: 'expense', envelopeId: 'food', amount: 1500 },
    { type: 'transfer', fromId: 'other', toId: 'food', amount: 300 },
  ];
  assert.deepEqual(balances(envs, txs), { food: -200, other: 3700 });
});

test('күндік лимит = қалдық / айдың қалған күндері', () => {
  assert.equal(dailyLimit(14000, '2026-12-18'), 1000); // 14 күн қалды
  assert.equal(dailyLimit(1000, '2026-12-31'), 1000);  // соңғы күн
  assert.equal(dailyLimit(1000, '2026-12-01'), 32);    // 1000/31 = 32.2
  assert.equal(dailyLimit(-500, '2026-12-18'), 0);
  assert.equal(dailyLimit(0, '2026-12-18'), 0);
});

test('ай қорытындысы', () => {
  const txs = [
    { type: 'income', amount: 50000, source: 'Стипендия', date: '2026-12-02' },
    { type: 'income', amount: 10000, source: 'Фриланс', date: '2026-12-10' },
    { type: 'income', amount: 99999, source: 'Фриланс', date: '2026-11-30' },
    { type: 'expense', envelopeId: 'food', amount: 3000, date: '2026-12-05' },
    { type: 'expense', envelopeId: 'food', amount: 2000, date: '2026-12-06' },
    { type: 'alloc', envelopeId: 'food', amount: 1000, date: '2026-12-02' },
  ];
  const s = monthSummary(txs, '2026-12');
  assert.equal(s.income, 60000);
  assert.equal(s.expense, 5000);
  assert.equal(s.net, 55000);
  assert.deepEqual(s.byEnvelope, { food: 5000 });
  assert.deepEqual(s.bySource, { 'Стипендия': 50000, 'Фриланс': 10000 });
});

test('1 000 000 ₸ мақсатына дейін', () => {
  assert.deepEqual(goalProgress(250000, 1000000), { saved: 250000, target: 1000000, left: 750000, percent: 25 });
  assert.equal(goalProgress(2000000, 1000000).left, 0);
  assert.equal(goalProgress(-5, 1000000).saved, 0);
});

test('toInt бос орын мен ₸ белгісін түсінеді', () => {
  assert.equal(toInt('1 000 ₸'), 1000);
  assert.equal(toInt('12.9'), 12);
  assert.equal(toInt('abc'), 0);
});
