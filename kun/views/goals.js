// "Мақсат" экраны: арман → айлық мақсат → апталық қадам, және жоспар генераторы.

import { h, modal, field, toast, confirmBox, empty } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';
import { weekStart, monthKey, MONTHS, formatShort, addDays } from '../../shared/logic/dates.js';
import { getDay, saveDay, newTask } from '../data.js';
import { openGenerator } from './generator.js';

const monthLabel = (mk) => `${MONTHS[Number(mk.slice(5)) - 1]} ${mk.slice(0, 4)}`;

export async function renderGoals(ctx) {
  const { db, today } = ctx;
  const all = await db.all('goals');
  const wk = weekStart(today);
  const mk = monthKey(today);
  const kids = (id, type) => all.filter((g) => g.parentId === id && g.type === type);
  const save = async (g) => { await db.put('goals', g); ctx.refresh(); };
  const dreams = all.filter((g) => g.type === 'dream');

  const stepLi = (s) => h('li', { class: s.week === wk ? '' : 'old' },
    h('input', { type: 'checkbox', checked: s.done, 'aria-label': 'Орындалды', onchange: async (e) => { s.done = e.target.checked; await save(s); } }),
    h('span', { class: `grow ${s.done ? 'done-text' : ''}` }, s.title, s.week !== wk ? h('small', { class: 'muted' }, ` (${formatShort(s.week)} апта)`) : null),
    !s.done ? h('button', { class: 'btn small', onclick: () => toToday(ctx, s) }, 'Бүгінге') : null,
    h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editGoal(ctx, s) }, '✎'));

  const monthBox = (m) => {
    const steps = kids(m.id, 'week').filter((s) => s.week >= addDays(wk, -7) || !s.done);
    const doneN = steps.filter((s) => s.done).length;
    return h('div', { class: 'goal-month' },
      h('div', { class: 'row between' },
        h('strong', { class: m.done ? 'done-text' : '' }, `📅 ${m.title}`),
        h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editGoal(ctx, m) }, '✎')),
      h('small', { class: 'muted' }, `${monthLabel(m.month)} · қадам ${doneN}/${steps.length}`),
      steps.length ? h('ul', { class: 'list' }, steps.map(stepLi)) : null,
      h('button', { class: 'btn small', onclick: () => editGoal(ctx, null, { type: 'week', parentId: m.id, week: wk }) }, '+ Апталық қадам'));
  };

  const dreamCards = dreams.map((d) => {
    const months = kids(d.id, 'month').filter((m) => m.month >= mk || !m.done).sort((a, b) => a.month.localeCompare(b.month));
    return h('section', { class: 'card' },
      h('h2', {}, `🌟 ${d.title}`, h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editGoal(ctx, d) }, '✎')),
      d.note ? h('p', { class: 'muted small' }, d.note) : null,
      months.length ? months.map(monthBox) : h('p', { class: 'muted small' }, 'Осы айға мақсат қой.'),
      h('button', { class: 'btn block', onclick: () => editGoal(ctx, null, { type: 'month', parentId: d.id, month: mk }) }, '+ Айлық мақсат'));
  });

  return h('div', {},
    h('section', { class: 'card' },
      h('h2', {}, '⚙ Жоспар генераторы'),
      h('p', { class: 'muted small' }, 'Тұру/жату уақытың мен минуттарды енгіз — бүгінгі уақыт блоктарын өзі құрады.'),
      h('button', { class: 'btn primary block', onclick: () => openGenerator(ctx) }, 'Бүгінгі жоспарды құру')),
    dreams.length ? dreamCards : empty('Арманың қандай? Үлкен мақсат қой, сосын оны айлық мақсат пен апталық қадамға бөл.',
      h('button', { class: 'btn', onclick: () => addKompasExample(ctx) }, 'Мысал: «КОМПАС-3D үйрену»')),
    h('button', { class: 'btn block', onclick: () => editGoal(ctx, null, { type: 'dream' }) }, '+ Арман қосу'));
}

// Апталық қадамды бүгінгі міндетке қосу
async function toToday(ctx, step) {
  const day = await getDay(ctx.db, ctx.today);
  if (day.tasks.some((t) => t.stepId === step.id || t.text === step.title)) { toast('Бұл қадам бүгін бар'); return; }
  day.tasks.push(newTask(step.title, { stepId: step.id }));
  await saveDay(ctx.db, day);
  toast('Бүгінгі міндеттерге қосылды');
  ctx.refresh();
}

async function addKompasExample(ctx) {
  const dream = { id: uid(), type: 'dream', title: 'КОМПАС-3D үйрену', parentId: null, done: false, sample: true };
  const month = { id: uid(), type: 'month', title: 'Эскиз және негізгі операциялар', parentId: dream.id, month: monthKey(ctx.today), done: false, sample: true };
  const step = { id: uid(), type: 'week', title: 'Интерфейспен танысу (30 мин)', parentId: month.id, week: weekStart(ctx.today), done: false, sample: true };
  await ctx.db.putMany('goals', [dream, month, step]);
  ctx.refresh();
}

const TYPE_NAMES = { dream: 'Арман', month: 'Айлық мақсат', week: 'Апталық қадам' };

async function editGoal(ctx, goal, preset = {}) {
  const g = goal || { id: uid(), done: false, parentId: null, ...preset };
  const title = h('input', { maxlength: '150', value: g.title || '', placeholder: 'Атауы' });
  const extra = [];
  let monthIn = null, weekIn = null, note = null;
  if (g.type === 'dream') { note = h('textarea', { maxlength: '500', placeholder: 'Неге бұл маған маңызды?' }); note.value = g.note || ''; extra.push(field('Неге маңызды', note)); }
  if (g.type === 'month') { monthIn = h('input', { type: 'month', value: g.month }); extra.push(field('Ай', monthIn)); }
  if (g.type === 'week') { weekIn = h('input', { type: 'date', value: g.week }); extra.push(field('Апта (кез келген күнін таңда)', weekIn)); }
  const done = h('input', { type: 'checkbox', checked: g.done });

  const res = await modal(`${goal ? 'Өзгерту' : 'Жаңа'}: ${TYPE_NAMES[g.type]}`, h('div', { class: 'stack' },
    field('Атауы', title), ...extra, h('label', { class: 'row' }, done, h('span', {}, 'Орындалды'))),
  [goal ? { label: 'Өшіру', value: 'del', kind: 'danger' } : null, { label: 'Болдырмау', value: null }, { label: 'Сақтау', value: 'save', kind: 'primary' }].filter(Boolean));

  if (res === 'del') {
    const all = await ctx.db.all('goals');
    const ids = new Set([g.id]);
    let grew = true;
    while (grew) { grew = false; for (const x of all) if (x.parentId && ids.has(x.parentId) && !ids.has(x.id)) { ids.add(x.id); grew = true; } }
    if (!(await confirmBox(`«${g.title}» және оның ішіндегі ${ids.size - 1} жазба өшіріледі. Келісесің бе?`, 'Өшіру', 'danger'))) return;
    for (const id of ids) await ctx.db.del('goals', id);
  } else if (res === 'save') {
    if (!title.value.trim()) { toast('Атауын жаз', 'error'); return; }
    g.title = title.value.trim(); g.done = done.checked;
    if (note) g.note = note.value.trim();
    if (monthIn && /^\d{4}-\d{2}$/.test(monthIn.value)) g.month = monthIn.value;
    if (weekIn && /^\d{4}-\d{2}-\d{2}$/.test(weekIn.value)) g.week = weekStart(weekIn.value);
    await ctx.db.put('goals', g);
  } else return;
  ctx.refresh();
}
