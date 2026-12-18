// Конверт әдісінің есептері — таза функциялар (тесттер осыларды тексереді).
// Барлық сомалар бүтін теңге.

import { daysLeftInMonth, monthKey } from '../../shared/logic/dates.js';

export const toInt = (v) => {
  const n = Math.trunc(Number(String(v).replace(/[\s\u00a0₸]/g, '')));
  return Number.isFinite(n) ? n : 0;
};

/**
 * Кірісті конверттерге бөлу.
 * Ереже: алдымен тіркелген сомалар (ретімен), сосын пайыздар (кірістің өзінен, қалғанынан аспайды),
 * қалдық restId конвертіне.
 * @param {number} amount кіріс
 * @param {{envelopeId:string, type:'fixed'|'percent', value:number}[]} rules
 * @param {string} restId қалғаны түсетін конверт
 * @returns {{envelopeId:string, amount:number}[]} (0 сомалар алынып тасталады)
 */
export function allocate(amount, rules, restId) {
  const total = toInt(amount);
  if (total <= 0) return [];
  let left = total;
  const out = new Map();
  const put = (id, a) => { if (a > 0) { out.set(id, (out.get(id) || 0) + a); left -= a; } };

  for (const r of rules.filter((x) => x.type === 'fixed')) put(r.envelopeId, Math.min(left, Math.max(0, toInt(r.value))));
  for (const r of rules.filter((x) => x.type === 'percent')) {
    const pct = Math.min(100, Math.max(0, Number(r.value) || 0));
    put(r.envelopeId, Math.min(left, Math.floor((total * pct) / 100)));
  }
  put(restId, left);
  return [...out].map(([envelopeId, a]) => ({ envelopeId, amount: a }));
}

/**
 * Конверт қалдықтары.
 * Жазба түрлері: alloc (+), expense (−), transfer (fromId −, toId +).
 * income жазбасы конвертке тікелей әсер етпейді (ол alloc арқылы бөлінеді).
 */
export function balances(envelopes, txs) {
  const b = Object.fromEntries(envelopes.map((e) => [e.id, 0]));
  const add = (id, v) => { if (id in b) b[id] += v; };
  for (const t of txs) {
    const a = toInt(t.amount);
    if (t.type === 'alloc') add(t.envelopeId, a);
    else if (t.type === 'expense') add(t.envelopeId, -a);
    else if (t.type === 'transfer') { add(t.fromId, -a); add(t.toId, a); }
  }
  return b;
}

// Күндік лимит = қалдық / айдың қалған күндері (бүгінді қоса). Қалдық ≤ 0 болса 0.
export function dailyLimit(balance, today) {
  const b = toInt(balance);
  if (b <= 0) return 0;
  return Math.floor(b / daysLeftInMonth(today));
}

// Ай қорытындысы: кіріс, шығыс, конверт бойынша шығыс, табыс көзі бойынша кіріс
export function monthSummary(txs, mk) {
  const inMonth = txs.filter((t) => t.date && monthKey(t.date) === mk);
  const income = inMonth.filter((t) => t.type === 'income');
  const expense = inMonth.filter((t) => t.type === 'expense');
  const sum = (arr) => arr.reduce((s, t) => s + toInt(t.amount), 0);
  const byEnvelope = {};
  for (const t of expense) byEnvelope[t.envelopeId] = (byEnvelope[t.envelopeId] || 0) + toInt(t.amount);
  const bySource = {};
  for (const t of income) { const k = t.source || 'Басқа'; bySource[k] = (bySource[k] || 0) + toInt(t.amount); }
  return { income: sum(income), expense: sum(expense), net: sum(income) - sum(expense), byEnvelope, bySource };
}

// Мақсатқа дейін: { saved, target, left, percent }
export function goalProgress(saved, target) {
  const s = Math.max(0, toInt(saved));
  const t = Math.max(1, toInt(target));
  return { saved: s, target: t, left: Math.max(0, t - s), percent: Math.min(100, Math.floor((s / t) * 100)) };
}
