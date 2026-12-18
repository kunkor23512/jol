// JSON экспорт/импорт. JSON — деректерді мәтін түрінде сақтайтын қарапайым пішім.
// Көшірме файлы телефонның "Жүктеулер" папкасына түседі. PIN хэші көшірмеге кірмейді.

import { toKey, diffDays } from './logic/dates.js';

const SKIP_META = new Set(['pin', 'pinFails']);
const REMIND_DAYS = 7;

export async function exportData(db, app) {
  const stores = {};
  for (const name of db.storeNames()) {
    let rows = await db.all(name);
    if (name === 'meta') rows = rows.filter((r) => !SKIP_META.has(r.key));
    stores[name] = rows;
  }
  const data = { app, schemaVersion: db.version, exportedAt: new Date().toISOString(), stores };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${app}-koshirme-${toKey(new Date())}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  await db.setMeta('lastBackup', toKey(new Date()));
}

// Файлды тексеріп, деректерді ауыстыру
export async function importData(db, app, file) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Файл тым үлкен');
  let data;
  try { data = JSON.parse(await file.text()); } catch (_) { throw new Error('Бұл JSON файл емес немесе бүлінген'); }
  if (!data || data.app !== app) throw new Error(`Бұл файл "${app}" қосымшасының көшірмесі емес`);
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion > db.version) {
    throw new Error('Көшірме жаңа нұсқадан жасалған — алдымен қосымшаны жаңартыңыз');
  }
  const names = db.storeNames();
  for (const [name, rows] of Object.entries(data.stores || {})) {
    if (!names.includes(name) || !Array.isArray(rows)) continue;
    if (name === 'meta') {
      // PIN-ды сақтап қаламыз, қалғанын ауыстырамыз
      for (const r of await db.all('meta')) if (!SKIP_META.has(r.key)) await db.del('meta', r.key);
      await db.putMany('meta', rows.filter((r) => r && typeof r.key === 'string' && !SKIP_META.has(r.key)));
    } else {
      await db.clear(name);
      await db.putMany(name, rows.filter((r) => r && typeof r === 'object'));
    }
  }
}

// Соңғы көшірмеден 7 күн өтсе true
export async function backupDue(db) {
  const last = await db.getMeta('lastBackup');
  const installed = await db.getMeta('installedAt');
  const ref = last || installed;
  if (!ref) return false;
  return diffDays(ref, toKey(new Date())) >= REMIND_DAYS;
}
