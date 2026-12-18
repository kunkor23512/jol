// "Күн" деректерімен жұмыс: схема, күн жазбасы, баптау, мысал деректер.

import { uid } from '../shared/db.js';
import { emptyDay } from './logic/habits.js';
import { addDays, weekStart, monthKey } from '../shared/logic/dates.js';

export const DB_NAME = 'kun-db';
export const DB_VERSION = 1; // схема нұсқасы: өзгерсе, migrate ішіне жаңа қадам қос

export function migrate(db, oldVersion) {
  if (oldVersion < 1) {
    db.createObjectStore('days', { keyPath: 'date' });       // күн жазбалары
    db.createObjectStore('goals', { keyPath: 'id' });        // арман / ай / апта
    db.createObjectStore('videos', { keyPath: 'id' });       // контент жобалары
    db.createObjectStore('weekReviews', { keyPath: 'week' }); // апталық шолу
  }
}

export const DEFAULT_SETTINGS = { wakeTarget: '06:30', sleep: '22:30', studyMinutes: 90, contentMinutes: 30, sportMinutes: 10 };

export async function getSettings(db) {
  return { ...DEFAULT_SETTINGS, ...((await db.getMeta('settings')) || {}) };
}
export const saveSettings = (db, s) => db.setMeta('settings', s);

export async function getDay(db, key) {
  const d = await db.get('days', key);
  const base = emptyDay(key);
  return d ? { ...base, ...d, habits: { ...base.habits, ...(d.habits || {}) } } : base;
}
export const saveDay = (db, day) => db.put('days', day);

// Барлық күндер Map түрінде: key → day
export async function allDays(db) {
  const m = new Map();
  for (const d of await db.all('days')) m.set(d.date, d);
  return m;
}

export const newTask = (text, extra = {}) => ({ id: uid(), text: text.trim(), done: false, ...extra });

// Мысал деректер (sample: true белгісімен)
export async function seed(db, today) {
  const dream = { id: uid(), type: 'dream', title: 'КОМПАС-3D үйрену', parentId: null, done: false, sample: true };
  const month = { id: uid(), type: 'month', title: 'Негізгі құралдар: эскиз, выдавливание, вращение', parentId: dream.id, month: monthKey(today), done: false, sample: true };
  const wk = weekStart(today);
  const steps = ['Интерфейспен танысу (30 мин)', 'Алғашқы эскиз сызу', 'Қарапайым деталь модельдеу (втулка)']
    .map((title, i) => ({ id: uid(), type: 'week', title, parentId: month.id, week: wk, done: i === 0, sample: true }));
  await db.putMany('goals', [dream, month, ...steps]);

  const day = emptyDay(today);
  day.sample = true;
  day.tasks = [newTask('КОМПАС-3D: 1 сабақ көру', { sample: true }), newTask('10 минут разминка', { sample: true }), newTask('Видео сценарийін жазу', { sample: true })];
  await saveDay(db, day);

  await db.put('videos', { id: uid(), title: 'Менің таңғы режимім', stage: 'script', platform: 'YouTube', due: addDays(today, 5), createdAt: today, sample: true });
}

export async function removeSamples(db) {
  for (const store of ['goals', 'videos']) {
    for (const r of await db.all(store)) if (r.sample) await db.del(store, r.id);
  }
  for (const d of await db.all('days')) {
    const tasks = (d.tasks || []).filter((t) => !t.sample);
    if (d.sample && !tasks.length && !d.review && !d.rating) await db.del('days', d.date);
    else if (tasks.length !== (d.tasks || []).length) await db.put('days', { ...d, tasks });
  }
}
