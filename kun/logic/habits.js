// Әдеттер, streak және күн пайызы — таза функциялар (тесттер осыларды тексереді).
// Streak — қатарынан үзіліссіз орындалған күндер саны.

import { addDays, weekStart, diffDays, parseTime } from '../../shared/logic/dates.js';

export const HABITS = [
  { id: 'wake', label: 'Ерте тұру', icon: '⏰' },
  { id: 'sport', label: 'Спорт', icon: '🏃' },
  { id: 'study', label: 'Оқу', icon: '📘' },
  { id: 'content', label: 'Контент', icon: '🎬' },
];

export const SPORT_MIN_MINUTES = 3; // "Минимум нұсқа": 3 минут та есептеледі

// Бос күн жазбасы
export function emptyDay(date) {
  return {
    date, tasks: [], blocks: [], rating: null, review: '', planned: false, wakeTarget: null,
    habits: { wake: null, sport: 0, study: false, content: false }, focus: 0,
  };
}

// Бір әдет осы күні орындалды ма
export function habitDone(day, habitId, settings = {}) {
  if (!day || !day.habits) return false;
  const hb = day.habits;
  switch (habitId) {
    case 'wake': {
      const actual = parseTime(hb.wake);
      const target = parseTime(day.wakeTarget || settings.wakeTarget || '06:30');
      return actual !== null && target !== null && actual <= target;
    }
    case 'sport': return Number(hb.sport) >= SPORT_MIN_MINUTES;
    case 'study': return !!hb.study;
    case 'content': return !!hb.content;
    default: return false;
  }
}

/**
 * Ағымдағы streak. Бүгін әлі орындалмаса, кешеден бастап санаймыз
 * (күн аяқталмай тұрып streak "үзілмейді").
 * @param {(key:string)=>boolean} isDone
 */
export function streak(isDone, today, limit = 3650) {
  let key = isDone(today) ? today : addDays(today, -1);
  let n = 0;
  while (n < limit && isDone(key)) { n++; key = addDays(key, -1); }
  return n;
}

// Ең ұзақ streak (берілген күндер ішінде)
export function bestStreak(isDone, fromKey, toKey) {
  let best = 0, cur = 0;
  const len = diffDays(fromKey, toKey);
  for (let i = 0; i <= len; i++) {
    if (isDone(addDays(fromKey, i))) { cur++; best = Math.max(best, cur); } else cur = 0;
  }
  return best;
}

// Апталық пайыз: дүйсенбіден бүгінге дейінгі күндердің қаншасы орындалды
export function weekPercent(isDone, today) {
  const start = weekStart(today);
  const n = diffDays(start, today) + 1;
  let done = 0;
  for (let i = 0; i < n; i++) if (isDone(addDays(start, i))) done++;
  return Math.round((done / n) * 100);
}

// Күн пайызы: (орындалған міндеттер + әдеттер) / (барлық міндеттер + 4 әдет). Жазба жоқ болса null.
export function dayPercent(day, settings = {}) {
  if (!day) return null;
  const tasks = day.tasks || [];
  const total = tasks.length + HABITS.length;
  const done = tasks.filter((t) => t.done).length + HABITS.filter((hb) => habitDone(day, hb.id, settings)).length;
  return Math.round((done / total) * 100);
}

// Орындалмаған міндеттерді ертеңге көшіру: [бүгінгі жаңа күй, ертеңгі жаңа күй]
export function carryOver(todayDay, tomorrowDay) {
  const undone = todayDay.tasks.filter((t) => !t.done);
  const existing = new Set(tomorrowDay.tasks.map((t) => t.text.trim().toLowerCase()));
  const moved = undone.filter((t) => !existing.has(t.text.trim().toLowerCase()))
    .map((t) => ({ ...t, movedFrom: todayDay.date }));
  return [
    { ...todayDay, tasks: todayDay.tasks.filter((t) => t.done) },
    { ...tomorrowDay, tasks: [...tomorrowDay.tasks, ...moved] },
  ];
}
