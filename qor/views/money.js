// "Ақша" экраны: конверттер, кіріс бөлу, шығыс, көшіру, ай қорытындысы, 1 000 000 ₸ мақсаты.

import { h, svg, modal, field, toast, confirmBox, empty, money, segmented } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';
import { monthKey, MONTHS, formatShort, daysLeftInMonth } from '../../shared/logic/dates.js';
import { allocate, balances, dailyLimit, monthSummary, goalProgress, toInt } from '../logic/envelopes.js';
import { ensureEnvelopes, getSettings, saveSettings, saveIncome, SOURCES } from '../data.js';

let tab = 'env';
let viewMonth = null;

export async function renderMoney(ctx) {
  const { db, today } = ctx;
  const envs = await ensureEnvelopes(db);
  const s = await getSettings(db);
  const txs = await db.all('txs');
  const bal = balances(envs, txs);
  const total = Object.values(bal).reduce((a, b) => a + b, 0);
  const goal = goalProgress(bal[s.goalEnvelopeId] || 0, s.goalTarget);
  const goalEnv = envs.find((e) => e.id === s.goalEnvelopeId);

  const head = h('section', { class: 'card' },
    h('div', { class: 'row between' }, h('span', { class: 'muted' }, 'Барлық конвертте'), h('span', { class: `big ${total < 0 ? 'neg' : ''}` }, money(total))),
    h('p', { class: 'small' }, `Мақсат ${money(goal.target)}: «${goalEnv ? goalEnv.name : ''}» конвертінде ${money(goal.saved)} · қалды ${money(goal.left)}`),
    h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(goal.percent), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'Мақсатқа дейінгі прогресс' },
      h('span', { style: { width: `${goal.percent}%` } })),
    h('p', { class: 'muted small' }, `${goal.percent}%`),
    h('div', { class: 'grid3' },
      h('button', { class: 'btn primary', onclick: () => addIncome(ctx, envs, s) }, '+ Кіріс'),
      h('button', { class: 'btn', onclick: () => addExpense(ctx, envs, bal) }, '− Шығыс'),
      h('button', { class: 'btn', onclick: () => addTransfer(ctx, envs, bal) }, '⇄ Көшіру')));

  let body;
  if (tab === 'env') body = envelopeList(ctx, envs, bal, txs);
  else if (tab === 'hist') body = history(ctx, envs, txs);
  else body = summary(ctx, envs, txs);

  return h('div', {}, head,
    segmented([['env', 'Конверттер'], ['hist', 'Тарих'], ['sum', 'Ай қорытындысы']], tab, (t) => { tab = t; ctx.refresh(); }),
    body);
}

function envelopeList(ctx, envs, bal, txs) {
  const left = daysLeftInMonth(ctx.today);
  return h('section', { class: 'card' },
    h('p', { class: 'muted small' }, `Күндік лимит = қалдық / айдың қалған ${left} күні`),
    h('ul', { class: 'list' }, envs.map((e) => {
      const b = bal[e.id] || 0;
      const open = () => envelopeDetail(ctx, e, txs, envs);
      return h('li', { class: `env ${b < 0 ? 'minus' : ''}`, role: 'button', tabindex: '0', onclick: open, onkeydown: (ev) => { if (ev.key === 'Enter') open(); } },
        h('div', { class: 'grow' }, h('strong', {}, e.name), h('div', { class: 'muted small' }, b < 0 ? '⚠ Минуста! Басқа конверттен көшір' : `Күніне: ${money(dailyLimit(b, ctx.today))}`)),
        h('span', { class: b < 0 ? 'neg' : '' }, money(b)));
    })));
}

function envelopeDetail(ctx, env, txs, envs) {
  const name = (id) => (envs.find((e) => e.id === id) || { name: '?' }).name;
  const rows = txs.filter((t) => t.envelopeId === env.id || t.fromId === env.id || t.toId === env.id)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 50);
  modal(env.name, rows.length ? h('ul', { class: 'list' }, rows.map((t) => {
    const sign = t.type === 'alloc' || (t.type === 'transfer' && t.toId === env.id) ? '+' : '−';
    const label = t.type === 'alloc' ? 'Кірістен бөлінді' : t.type === 'transfer' ? (t.toId === env.id ? `${name(t.fromId)} конвертінен` : `${name(t.toId)} конвертіне`) : (t.note || 'Шығыс');
    return h('li', {}, h('span', { class: 'muted small' }, formatShort(t.date)), h('span', { class: 'grow' }, label), h('span', { class: sign === '+' ? 'pos' : '' }, `${sign}${money(t.amount)}`));
  })) : empty('Әзірге жазба жоқ.'));
}

function history(ctx, envs, txs) {
  const name = (id) => (envs.find((e) => e.id === id) || { name: '—' }).name;
  const rows = txs.filter((t) => t.type !== 'alloc').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.id > a.id ? 1 : -1)).slice(0, 200);
  if (!rows.length) return empty('Тарих бос. Алғашқы кірісті қос — ол конверттерге бөлінеді.');
  return h('section', { class: 'card' }, h('ul', { class: 'list' }, rows.map((t) => {
    const text = t.type === 'income' ? `Кіріс · ${t.source || ''}` : t.type === 'expense' ? `${name(t.envelopeId)}${t.note ? ' · ' + t.note : ''}` : `${name(t.fromId)} → ${name(t.toId)}`;
    const amt = t.type === 'income' ? `+${money(t.amount)}` : t.type === 'expense' ? `−${money(t.amount)}` : money(t.amount);
    return h('li', {},
      h('span', { class: 'muted small' }, formatShort(t.date)),
      h('span', { class: 'grow' }, text),
      h('span', { class: t.type === 'income' ? 'pos' : '' }, amt),
      h('button', { class: 'icon-btn', 'aria-label': 'Өшіру', onclick: async () => {
        const extra = t.type === 'income' ? ' Оның конверттерге бөлінген сомалары да өшеді.' : '';
        if (!(await confirmBox(`Бұл жазбаны өшіреміз бе?${extra}`, 'Өшіру', 'danger'))) return;
        if (t.type === 'income') for (const a of txs.filter((x) => x.incomeId === t.id)) await ctx.db.del('txs', a.id);
        await ctx.db.del('txs', t.id); ctx.refresh();
      } }, '×'));
  })));
}

// Ай қорытындысы + қарапайым SVG диаграмма (конверт бойынша шығыс)
function summary(ctx, envs, txs) {
  const mk = viewMonth || monthKey(ctx.today);
  const sum = monthSummary(txs, mk);
  const shift = (n) => { let [y, m] = mk.split('-').map(Number); m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } viewMonth = `${y}-${String(m).padStart(2, '0')}`; ctx.refresh(); };
  const rows = envs.map((e) => ({ name: e.name, v: sum.byEnvelope[e.id] || 0 })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);

  return h('section', { class: 'card' },
    h('div', { class: 'row between' },
      h('button', { class: 'icon-btn', 'aria-label': 'Алдыңғы ай', onclick: () => shift(-1) }, '‹'),
      h('h2', {}, `${MONTHS[Number(mk.slice(5)) - 1]} ${mk.slice(0, 4)}`),
      h('button', { class: 'icon-btn', 'aria-label': 'Келесі ай', onclick: () => shift(1) }, '›')),
    h('div', { class: 'grid3 stats' },
      h('div', {}, h('small', { class: 'muted' }, 'Кіріс'), h('strong', { class: 'pos' }, money(sum.income))),
      h('div', {}, h('small', { class: 'muted' }, 'Шығыс'), h('strong', {}, money(sum.expense))),
      h('div', {}, h('small', { class: 'muted' }, 'Айырма'), h('strong', { class: sum.net < 0 ? 'neg' : '' }, money(sum.net)))),
    h('h3', {}, 'Шығыс конверт бойынша'),
    rows.length ? barChart(rows) : h('p', { class: 'muted' }, 'Бұл айда шығыс жоқ.'),
    Object.keys(sum.bySource).length ? h('div', {}, h('h3', {}, 'Табыс көздері'),
      h('ul', { class: 'list' }, Object.entries(sum.bySource).map(([k, v]) => h('li', {}, h('span', { class: 'grow' }, k), h('span', {}, money(v)))))) : null);
}

// Көлденең бағандар: бір түс (бір қатар), мәндер мәтінмен жазылған, title арқылы hover мәні
function barChart(rows) {
  const W = 320, rowH = 30, labelW = 96, valW = 92;
  const max = Math.max(...rows.map((r) => r.v));
  const plotW = W - labelW - valW;
  const chart = svg('svg', { viewBox: `0 0 ${W} ${rows.length * rowH}`, class: 'chart', role: 'img', 'aria-label': 'Конверт бойынша шығыс диаграммасы' },
    rows.map((r, i) => {
      const y = i * rowH;
      const w = Math.max(4, Math.round((r.v / max) * plotW));
      return svg('g', {},
        svg('title', {}, `${r.name}: ${money(r.v)}`),
        svg('text', { x: 0, y: y + 19, class: 'chart-label' }, r.name.length > 12 ? r.name.slice(0, 11) + '…' : r.name),
        svg('rect', { x: labelW, y: y + 7, width: w, height: 16, rx: 4, class: 'chart-bar' }),
        svg('text', { x: labelW + w + 6, y: y + 19, class: 'chart-value' }, money(r.v)));
    }));
  // Кесте нұсқасы (экран оқитын құрылғылар және нақты сандар үшін)
  const table = h('details', {}, h('summary', {}, 'Кесте түрінде'),
    h('ul', { class: 'list' }, rows.map((r) => h('li', {}, h('span', { class: 'grow' }, r.name), h('span', {}, money(r.v))))));
  return h('div', {}, chart, table);
}

// --- Кіріс: сома → бөлу ережесі → растау экраны
async function addIncome(ctx, envs, s) {
  const amount = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', placeholder: '0' });
  const source = h('select', {}, SOURCES.map((x) => h('option', { value: x }, x)));
  const date = h('input', { type: 'date', value: ctx.today });
  const note = h('input', { maxlength: '120', placeholder: 'Ескертпе (міндетті емес)' });
  const go = await modal('Кіріс қосу', h('div', { class: 'stack' }, field('Сома, ₸', amount), field('Табыс көзі', source), field('Күні', date), field('Ескертпе', note)),
    [{ label: 'Болдырмау', value: false }, { label: 'Бөлуді көру →', value: true, kind: 'primary' }]);
  if (!go) return;
  const a = toInt(amount.value);
  if (a <= 0) { toast('Соманы дұрыс енгіз (бүтін сан, 0-ден үлкен)', 'error'); return; }
  const parts = allocate(a, s.rules, s.restId);
  const name = (id) => (envs.find((e) => e.id === id) || { name: '?' }).name;
  const ruleText = (id) => { const r = s.rules.find((x) => x.envelopeId === id); return r ? (r.type === 'fixed' ? `тіркелген ${money(r.value)}` : `${r.value}%`) : 'қалғаны'; };
  const ok = await modal('Бөлуді растау', h('div', { class: 'stack' },
    h('p', {}, `Кіріс: ${money(a)} (${source.value})`),
    h('ul', { class: 'list' }, parts.map((p) => h('li', {}, h('span', { class: 'grow' }, name(p.envelopeId), h('small', { class: 'muted' }, ` · ${ruleText(p.envelopeId)}`)), h('strong', {}, money(p.amount))))),
    h('p', { class: 'muted small' }, 'Ережені Баптау (⚙) ішінде өзгертуге болады.')),
  [{ label: 'Болдырмау', value: false }, { label: 'Растау', value: true, kind: 'primary' }]);
  if (!ok) return;
  await saveIncome(ctx.db, { amount: a, source: source.value, date: date.value || ctx.today, note: note.value.trim(), parts });
  toast(`${money(a)} конверттерге бөлінді`);
  ctx.refresh();
}

function envSelect(envs, bal, selected) {
  const sel = h('select', {}, envs.map((e) => h('option', { value: e.id }, `${e.name} (${money(bal[e.id] || 0)})`)));
  if (selected) sel.value = selected;
  return sel;
}

async function addExpense(ctx, envs, bal) {
  const amount = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', placeholder: '0' });
  const env = envSelect(envs, bal, (envs.find((e) => e.name === 'Тамақ') || envs[0]).id);
  const date = h('input', { type: 'date', value: ctx.today });
  const note = h('input', { maxlength: '120', placeholder: 'Не алдым?' });
  const warn = h('p', { class: 'error-text', 'aria-live': 'polite' });
  const check = () => {
    const left = (bal[env.value] || 0) - toInt(amount.value);
    warn.textContent = left < 0 ? `Конверт минусқа кетеді: ${money(left)}` : '';
  };
  amount.addEventListener('input', check); env.addEventListener('change', check);
  const go = await modal('Шығыс жазу', h('div', { class: 'stack' }, field('Сома, ₸', amount), field('Конверт', env), warn, field('Күні', date), field('Ескертпе', note)),
    [{ label: 'Болдырмау', value: false }, { label: 'Сақтау', value: true, kind: 'primary' }]);
  if (!go) return;
  const a = toInt(amount.value);
  if (a <= 0) { toast('Соманы дұрыс енгіз', 'error'); return; }
  await ctx.db.put('txs', { id: uid(), type: 'expense', envelopeId: env.value, amount: a, date: date.value || ctx.today, note: note.value.trim() });
  const left = (bal[env.value] || 0) - a;
  toast(left < 0 ? `⚠ Конверт минуста: ${money(left)}` : `Қалды: ${money(left)}`, left < 0 ? 'error' : '');
  ctx.refresh();
}

async function addTransfer(ctx, envs, bal) {
  const from = envSelect(envs, bal, envs[envs.length - 1].id);
  const to = envSelect(envs, bal, envs[0].id);
  const amount = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', placeholder: '0' });
  const go = await modal('Конверттер арасында көшіру', h('div', { class: 'stack' }, field('Қайдан', from), field('Қайда', to), field('Сома, ₸', amount)),
    [{ label: 'Болдырмау', value: false }, { label: 'Көшіру', value: true, kind: 'primary' }]);
  if (!go) return;
  const a = toInt(amount.value);
  if (a <= 0 || from.value === to.value) { toast('Сома мен екі түрлі конвертті таңда', 'error'); return; }
  await ctx.db.put('txs', { id: uid(), type: 'transfer', fromId: from.value, toId: to.value, amount: a, date: ctx.today });
  toast('Көшірілді');
  ctx.refresh();
}

// --- Баптау: конверттер, бөлу ережесі, мақсат
export function moneySettings(ctx, closeSettings) {
  return h('section', { class: 'card' }, h('h3', {}, 'Ақша баптауы'),
    h('div', { class: 'stack' },
      h('button', { class: 'btn', onclick: () => { closeSettings(null); editRules(ctx); } }, 'Бөлу ережесі және мақсат'),
      h('button', { class: 'btn', onclick: () => { closeSettings(null); editEnvelopes(ctx); } }, 'Конверттер (қосу, атын өзгерту)')));
}

async function editRules(ctx) {
  const envs = await ensureEnvelopes(ctx.db);
  const s = await getSettings(ctx.db);
  const rows = envs.map((e) => {
    const r = s.rules.find((x) => x.envelopeId === e.id);
    const type = h('select', {}, [['none', '—'], ['fixed', '₸ тіркелген'], ['percent', '%']].map(([v, l]) => h('option', { value: v }, l)));
    type.value = r ? r.type : 'none';
    const val = h('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: r ? r.value : '' });
    return { e, type, val, node: h('div', { class: 'rule-row' }, h('span', {}, e.name), type, val) };
  });
  const rest = h('select', {}, envs.map((e) => h('option', { value: e.id }, e.name))); rest.value = s.restId;
  const goalEnv = h('select', {}, envs.map((e) => h('option', { value: e.id }, e.name))); goalEnv.value = s.goalEnvelopeId;
  const target = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: s.goalTarget });
  const ok = await modal('Бөлу ережесі', h('div', { class: 'stack' },
    h('p', { class: 'muted small' }, 'Алдымен тіркелген сомалар, сосын пайыздар (кірістен), қалғаны төмендегі конвертке.'),
    ...rows.map((r) => r.node),
    field('Қалғаны түсетін конверт', rest),
    h('h3', {}, 'Мақсат'), field('Мақсат сомасы, ₸', target), field('Қай конверт есептеледі', goalEnv)),
  [{ label: 'Болдырмау', value: false }, { label: 'Сақтау', value: true, kind: 'primary' }]);
  if (!ok) return;
  const rules = rows.filter((r) => r.type.value !== 'none' && toInt(r.val.value) > 0).map((r) => ({ envelopeId: r.e.id, type: r.type.value, value: toInt(r.val.value) }));
  const pct = rules.filter((r) => r.type === 'percent').reduce((a, r) => a + r.value, 0);
  if (pct > 100) { toast('Пайыздардың қосындысы 100-ден аспауы керек', 'error'); return; }
  await saveSettings(ctx.db, { ...s, rules, restId: rest.value, goalEnvelopeId: goalEnv.value, goalTarget: Math.max(1, toInt(target.value)) });
  toast('Ереже сақталды');
  ctx.refresh();
}

async function editEnvelopes(ctx) {
  const envs = await ensureEnvelopes(ctx.db);
  const inputs = envs.map((e) => ({ e, input: h('input', { maxlength: '40', value: e.name }) }));
  const fresh = h('input', { maxlength: '40', placeholder: 'Жаңа конверт атауы' });
  const ok = await modal('Конверттер', h('div', { class: 'stack' }, ...inputs.map((x) => x.input), field('Жаңа конверт', fresh),
    h('p', { class: 'muted small' }, 'Конверт өшірілмейді (тарих бұзылмауы үшін), бірақ атын өзгертуге болады.')),
  [{ label: 'Болдырмау', value: false }, { label: 'Сақтау', value: true, kind: 'primary' }]);
  if (!ok) return;
  for (const { e, input } of inputs) if (input.value.trim() && input.value.trim() !== e.name) await ctx.db.put('envelopes', { ...e, name: input.value.trim() });
  if (fresh.value.trim()) await ctx.db.put('envelopes', { id: uid(), name: fresh.value.trim(), order: envs.length });
  toast('Сақталды');
  ctx.refresh();
}
