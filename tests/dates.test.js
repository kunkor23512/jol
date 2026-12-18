// Күн/апта есептеу тесттері
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, weekStart, weekDays, weekdayIndex, isSunday, daysLeftInMonth, monthGrid,
  diffDays, parseTime, formatTime, daysInMonth,
} from '../shared/logic/dates.js';

test('addDays ай мен жыл шекарасынан өтеді', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29'); // кібісе жыл
});

test('апта дүйсенбіден басталады', () => {
  assert.equal(weekdayIndex('2026-12-14'), 0); // дүйсенбі
  assert.equal(weekdayIndex('2026-12-20'), 6); // жексенбі
  assert.equal(weekStart('2026-12-20'), '2026-12-14');
  assert.equal(weekStart('2026-12-14'), '2026-12-14');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
  assert.ok(isSunday('2026-12-20'));
  assert.deepEqual(weekDays('2026-12-18'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
});

test('айдың қалған күндері бүгінді қоса', () => {
  assert.equal(daysLeftInMonth('2026-12-18'), 14);
  assert.equal(daysLeftInMonth('2026-12-31'), 1);
  assert.equal(daysLeftInMonth('2026-02-01'), 28);
  assert.equal(daysInMonth(2028, 2), 29);
});

test('ай торы 7 бағаннан тұрады және 1-күн дұрыс орында', () => {
  const g = monthGrid(2026, 12); // 1 желтоқсан 2026 — сейсенбі
  assert.ok(g.every((w) => w.length === 7));
  assert.equal(g[0][0], null);
  assert.equal(g[0][1], '2026-12-01');
  assert.equal(g.flat().filter(Boolean).length, 31);
});

test('diffDays және уақыт', () => {
  assert.equal(diffDays('2026-12-01', '2026-12-18'), 17);
  assert.equal(diffDays('2026-03-28', '2026-03-30'), 2); // жаз уақытына ауысу маңы
  assert.equal(parseTime('06:30'), 390);
  assert.equal(parseTime('24:00'), null);
  assert.equal(parseTime('abc'), null);
  assert.equal(formatTime(390), '06:30');
  assert.equal(formatTime(1470), '00:30');
});
