// Жоспар генераторы тесттері
import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePlan } from '../kun/logic/planner.js';
import { parseTime } from '../shared/logic/dates.js';

const toMin = (t) => parseTime(t);

test('қалыпты күн: разминка, оқу, контент, кешкі шолу бар', () => {
  const p = generatePlan({ wake: '06:30', sleep: '22:30', studyMinutes: 90, contentMinutes: 30, sportMinutes: 10 });
  const kinds = p.blocks.map((b) => b.kind);
  assert.equal(p.blocks[0].start, '06:30');
  assert.ok(kinds.includes('sport'));
  assert.ok(kinds.includes('content'));
  assert.ok(kinds.includes('review'));
  assert.equal(p.studyPlanned, 90);
  assert.equal(p.warnings.length, 0);
  assert.equal(p.blocks[p.blocks.length - 1].end, '22:30');
  const review = p.blocks.find((b) => b.kind === 'review');
  assert.equal(review.start, '21:45');
});

test('блоктар бір-бірін баспайды және ретпен жүреді', () => {
  const p = generatePlan({ wake: '07:00', sleep: '23:00', studyMinutes: 120, contentMinutes: 45, sportMinutes: 5 });
  for (let i = 1; i < p.blocks.length; i++) assert.equal(p.blocks[i].start, p.blocks[i - 1].end);
});

test('оқу 25 минуттық блоктарға бөлінеді', () => {
  const p = generatePlan({ wake: '06:00', sleep: '22:00', studyMinutes: 60, contentMinutes: 0, sportMinutes: 0 });
  const study = p.blocks.filter((b) => b.kind === 'study').map((b) => toMin(b.end) - toMin(b.start));
  assert.deepEqual(study, [25, 25, 10]);
  assert.ok(!p.blocks.some((b) => b.kind === 'content'));
});

test('түн ортасынан кейін жату дұрыс есептеледі', () => {
  const p = generatePlan({ wake: '09:00', sleep: '00:30', studyMinutes: 50, contentMinutes: 20, sportMinutes: 10 });
  assert.equal(p.blocks[p.blocks.length - 1].end, '00:30');
  assert.equal(p.blocks.find((b) => b.kind === 'review').start, '23:45');
});

test('уақыт жетпесе ескерту береді', () => {
  const p = generatePlan({ wake: '06:00', sleep: '10:00', studyMinutes: 600, contentMinutes: 60, sportMinutes: 10 });
  assert.ok(p.warnings.length >= 1);
  assert.ok(p.studyPlanned < 600);
});

test('қате уақыт қате береді', () => {
  assert.throws(() => generatePlan({ wake: '25:00', sleep: '22:00' }));
  assert.throws(() => generatePlan({ wake: '06:00', sleep: '06:30' }));
});
