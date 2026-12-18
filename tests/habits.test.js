// Streak, апталық пайыз, күн пайызы, ертеңге көшіру тесттері
import test from 'node:test';
import assert from 'node:assert/strict';
import { streak, bestStreak, weekPercent, habitDone, dayPercent, carryOver, emptyDay } from '../kun/logic/habits.js';
import { TEMPLATES, totalSeconds } from '../kun/logic/sport-data.js';

const setOf = (...keys) => { const s = new Set(keys); return (k) => s.has(k); };

test('streak: бүгін орындалса бүгіннен санайды', () => {
  assert.equal(streak(setOf('2026-12-16', '2026-12-17', '2026-12-18'), '2026-12-18'), 3);
});

test('streak: бүгін әлі орындалмаса кешеден санайды (үзілмейді)', () => {
  assert.equal(streak(setOf('2026-12-16', '2026-12-17'), '2026-12-18'), 2);
});

test('streak: бір күн өткізілсе үзіледі', () => {
  assert.equal(streak(setOf('2026-12-15', '2026-12-17', '2026-12-18'), '2026-12-18'), 2);
  assert.equal(streak(setOf(), '2026-12-18'), 0);
});

test('streak ай шекарасынан өтеді', () => {
  assert.equal(streak(setOf('2026-11-30', '2026-12-01'), '2026-12-01'), 2);
});

test('ең ұзақ streak', () => {
  assert.equal(bestStreak(setOf('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'), '2026-12-01', '2026-12-10'), 3);
});

test('апталық пайыз: дүйсенбіден бүгінге дейін', () => {
  // 18.12.2026 жұма: Дс..Жм = 5 күн, 4-і орындалған
  assert.equal(weekPercent(setOf('2026-12-14', '2026-12-15', '2026-12-16', '2026-12-18'), '2026-12-18'), 80);
  assert.equal(weekPercent(setOf('2026-12-14'), '2026-12-14'), 100);
});

test('спорт: 3 минут (минимум нұсқа) орындалды деп саналады', () => {
  const d = emptyDay('2026-12-18');
  d.habits.sport = 2;
  assert.equal(habitDone(d, 'sport'), false);
  d.habits.sport = 3;
  assert.equal(habitDone(d, 'sport'), true);
});

test('ерте тұру: мақсаттан кеш емес болса орындалды', () => {
  const d = emptyDay('2026-12-18');
  d.habits.wake = '06:30';
  assert.equal(habitDone(d, 'wake', { wakeTarget: '06:30' }), true);
  d.habits.wake = '06:31';
  assert.equal(habitDone(d, 'wake', { wakeTarget: '06:30' }), false);
  d.wakeTarget = '07:00'; // кешке жоспарланған нақты уақыт басым
  assert.equal(habitDone(d, 'wake', { wakeTarget: '06:30' }), true);
});

test('күн пайызы міндеттер мен әдеттерден', () => {
  const d = emptyDay('2026-12-18');
  assert.equal(dayPercent(null), null);
  assert.equal(dayPercent(d), 0);
  d.tasks = [{ id: '1', text: 'a', done: true }, { id: '2', text: 'b', done: false }];
  d.habits.study = true;
  d.habits.sport = 5;
  assert.equal(dayPercent(d), 50); // 3 / 6
});

test('орындалмаған міндет ертеңге ауысады, қайталанбайды', () => {
  const t = emptyDay('2026-12-18');
  t.tasks = [{ id: '1', text: 'Оқу', done: true }, { id: '2', text: 'Видео', done: false }, { id: '3', text: 'Спорт', done: false }];
  const n = emptyDay('2026-12-19');
  n.tasks = [{ id: '9', text: 'спорт', done: false }];
  const [a, b] = carryOver(t, n);
  assert.deepEqual(a.tasks.map((x) => x.id), ['1']);
  assert.deepEqual(b.tasks.map((x) => x.text), ['спорт', 'Видео']);
  assert.equal(b.tasks[1].movedFrom, '2026-12-18');
});

test('разминка шаблондарының ұзақтығы аталған минутқа тең', () => {
  for (const t of TEMPLATES) assert.equal(totalSeconds(t), t.minutes * 60, t.id);
});
