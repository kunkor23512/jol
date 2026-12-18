// "Қор" деректері: схема, конверттер, баптау, мысал деректер.

import { uid } from '../shared/db.js';
import { addDays } from '../shared/logic/dates.js';
import { allocate } from './logic/envelopes.js';

export const DB_NAME = 'qor-db';
export const DB_VERSION = 1; // схема нұсқасы

export function migrate(db, oldVersion) {
  if (oldVersion < 1) {
    db.createObjectStore('envelopes', { keyPath: 'id' }); // конверттер
    db.createObjectStore('txs', { keyPath: 'id' });       // кіріс/шығыс/бөлу/көшіру
    db.createObjectStore('ideas', { keyPath: 'id' });     // идеялар
    db.createObjectStore('links', { keyPath: 'id' });     // сілтемелер
  }
}

export const DEFAULT_ENVELOPES = ['Оқу', 'Тамақ', 'Жол', 'Жинақ', 'Контент', 'Көңіл көтеру', 'Басқа'];
export const SOURCES = ['Жалақы', 'Стипендия', 'Фриланс', 'Контент', 'Сыйлық', 'Басқа'];

// Конверттер жоқ болса, әдепкілерін жасау (бұл мысал емес, құрылым)
export async function ensureEnvelopes(db) {
  let envs = await db.all('envelopes');
  if (!envs.length) {
    envs = DEFAULT_ENVELOPES.map((name, i) => ({ id: uid(), name, order: i }));
    await db.putMany('envelopes', envs);
  }
  return envs.sort((a, b) => a.order - b.order);
}

export async function getSettings(db) {
  const envs = await ensureEnvelopes(db);
  const byName = (n) => (envs.find((e) => e.name === n) || envs[envs.length - 1]).id;
  const saved = (await db.getMeta('settings')) || {};
  const defaults = {
    rules: [
      { envelopeId: byName('Оқу'), type: 'fixed', value: 1000 },
      { envelopeId: byName('Тамақ'), type: 'fixed', value: 1000 },
      { envelopeId: byName('Жинақ'), type: 'percent', value: 20 },
    ],
    restId: byName('Басқа'),
    goalTarget: 1000000,
    goalEnvelopeId: byName('Жинақ'),
  };
  const s = { ...defaults, ...saved };
  // Өшірілген конвертке сілтейтін ережелерді тазалау
  const ids = new Set(envs.map((e) => e.id));
  s.rules = s.rules.filter((r) => ids.has(r.envelopeId));
  if (!ids.has(s.restId)) s.restId = envs[envs.length - 1].id;
  if (!ids.has(s.goalEnvelopeId)) s.goalEnvelopeId = s.restId;
  return s;
}
export const saveSettings = (db, s) => db.setMeta('settings', s);

// Кірісті сақтау: income жазбасы + бөлу (alloc) жазбалары
export async function saveIncome(db, { amount, source, date, note, parts, sample }) {
  const income = { id: uid(), type: 'income', amount, source, date, note: note || '', sample: !!sample };
  const allocs = parts.map((p) => ({ id: uid(), type: 'alloc', incomeId: income.id, envelopeId: p.envelopeId, amount: p.amount, date, sample: !!sample }));
  await db.putMany('txs', [income, ...allocs]);
  return income;
}

export async function seed(db, today) {
  const envs = await ensureEnvelopes(db);
  const s = await getSettings(db);
  const id = (n) => envs.find((e) => e.name === n).id;
  const d0 = addDays(today, -3);
  await saveIncome(db, { amount: 60000, source: 'Стипендия', date: d0, note: 'Мысал кіріс', parts: allocate(60000, s.rules, s.restId), sample: true });
  await db.putMany('txs', [
    { id: uid(), type: 'expense', envelopeId: id('Тамақ'), amount: 800, date: addDays(today, -2), note: 'Асхана', sample: true },
    { id: uid(), type: 'expense', envelopeId: id('Жол'), amount: 0, date: addDays(today, -2), note: '', sample: true },
    { id: uid(), type: 'expense', envelopeId: id('Басқа'), amount: 3500, date: addDays(today, -1), note: 'Дәптер, қалам', sample: true },
  ].filter((t) => t.amount > 0));
  await db.putMany('ideas', [
    { id: uid(), title: 'Видео: студенттің бір күні', text: 'Таңнан кешке дейін қысқа кадрлар, соңында қорытынды.', tags: ['контент'], pinned: true, archived: false, createdAt: Date.now(), updatedAt: Date.now(), sample: true },
    { id: uid(), title: 'КОМПАС-3D сабақтарын жазу', text: 'Үйренген әр тақырыпты 1 беттік конспект ету.', tags: ['оқу'], pinned: false, archived: false, createdAt: Date.now() - 1000, updatedAt: Date.now() - 1000, sample: true },
  ]);
  await db.put('links', { id: uid(), url: 'https://developer.mozilla.org/', title: 'MDN — веб-технологиялар анықтамасы', area: 'Білім', howUse: 'HTML/CSS сұрағым болса, осыдан іздеймін', status: 'planned', createdAt: Date.now(), sample: true });
}

export async function removeSamples(db) {
  for (const store of ['txs', 'ideas', 'links']) {
    for (const r of await db.all(store)) if (r.sample) await db.del(store, r.id);
  }
}
