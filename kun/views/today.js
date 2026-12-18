// "Бүгін" экраны: 3 басты міндет, уақыт блоктары, фокус, кешкі ритуал.

import { h, modal, field, toast, confirmBox, empty } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';
import { addDays, weekStart, nowMinutes, formatShort } from '../../shared/logic/dates.js';
import { carryOver } from '../logic/habits.js';
import { getDay, saveDay, getSettings, newTask } from '../data.js';
import { openTimer } from './timer.js';
import { openGenerator } from './generator.js';

export const EVENING_FROM = 21 * 60; // 21:00

let forceEvening = false;

export async function renderToday(ctx) {
  const { db, today } = ctx;
  const day = await getDay(db, today);
  const tomorrowKey = addDays(today, 1);
  const tomorrow = await getDay(db, tomorrowKey);
  const settings = await getSettings(db);
  const isEvening = nowMinutes() >= EVENING_FROM || forceEvening;
  const save = async (d = day) => { await saveDay(db, d); ctx.refresh(); };

  const wrap = h('div', {});
  if (isEvening) wrap.append(eveningCard(ctx, day, tomorrow, settings));

  // --- 3 басты міндет
  const input = h('input', { placeholder: 'Жаңа міндет…', maxlength: '200', enterkeyhint: 'done' });
  const add = async () => {
    const text = input.value.trim();
    if (!text) return;
    if (day.tasks.length >= 3) toast('3-тен көп болды. Ең маңыздысын бірінші орында ұста.');
    day.tasks.push(newTask(text));
    await save();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });

  const undone = day.tasks.filter((t) => !t.done).length;
  const taskList = day.tasks.length
    ? h('ul', { class: 'list' }, day.tasks.map((t, i) => h('li', { class: i >= 3 ? 'extra' : '' },
      h('input', { type: 'checkbox', checked: t.done, 'aria-label': 'Орындалды', onchange: async (e) => { t.done = e.target.checked; await save(); } }),
      h('span', { class: `grow ${t.done ? 'done-text' : ''}` }, t.text, t.movedFrom ? h('small', { class: 'muted' }, ` (${formatShort(t.movedFrom)}-нан)`) : null),
      !t.done ? h('button', { class: 'icon-btn', 'aria-label': 'Ертеңге', title: 'Ертеңге', onclick: async () => {
        const [a, b] = carryOver({ ...day, tasks: [t] }, tomorrow);
        day.tasks = day.tasks.filter((x) => x.id !== t.id).concat(a.tasks);
        await saveDay(db, b); await save(); toast('Ертеңге ауыстырылды');
      } }, '→') : null,
      h('button', { class: 'icon-btn', 'aria-label': 'Өшіру', onclick: async () => { day.tasks = day.tasks.filter((x) => x.id !== t.id); await save(); } }, '×'))))
    : empty('Бүгінгі ең маңызды 3 істі жаз. Аз болса да — аяқталатындай болсын.');

  wrap.append(h('section', { class: 'card' },
    h('h2', {}, '3 басты міндет', h('span', { class: 'badge' }, `${day.tasks.length - undone}/${day.tasks.length}`)),
    taskList,
    h('div', { class: 'row' }, input, h('button', { class: 'btn primary', onclick: add, 'aria-label': 'Қосу' }, '+')),
    undone ? h('button', { class: 'btn block mt', onclick: async () => {
      const [a, b] = carryOver(day, tomorrow);
      await saveDay(db, b); await save(a); toast(`${undone} міндет ертеңге ауысты`);
    } }, `Орындалмағанын ертеңге ауыстыру (${undone})`) : null,
    await weekSteps(ctx, day, save)));

  // --- Фокус
  wrap.append(h('section', { class: 'card' },
    h('h2', {}, 'Фокус', h('span', { class: 'badge' }, `Бүгін: ${day.focus || 0}`)),
    h('div', { class: 'grid2' },
      h('button', { class: 'btn primary', onclick: () => openTimer(ctx, 'pomodoro') }, '▶ 25/5 таймер'),
      h('button', { class: 'btn', onclick: () => openTimer(ctx, 'ten') }, '10 минут ережесі')),
    h('p', { class: 'muted small' }, 'Бастай алмай тұрсың ба? Тек 10 минут жаса — қалғаны оңай.')));

  // --- Уақыт блоктары
  const blocks = [...day.blocks].sort((a, b) => a.start.localeCompare(b.start));
  const now = nowMinutes();
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  wrap.append(h('section', { class: 'card' },
    h('h2', {}, 'Уақыт блоктары', h('button', { class: 'btn small', onclick: () => openGenerator(ctx) }, 'Генератор')),
    blocks.length ? h('ul', { class: 'list' }, blocks.map((b) => {
      const current = toMin(b.start) <= now && now < toMin(b.end);
      return h('li', { class: current ? 'current' : '' },
        h('input', { type: 'checkbox', checked: b.done, 'aria-label': 'Орындалды', onchange: async (e) => { b.done = e.target.checked; await save(); } }),
        h('span', { class: `badge k-${b.kind || 'free'}` }, `${b.start}–${b.end}`),
        h('span', { class: `grow ${b.done ? 'done-text' : ''}` }, b.title),
        h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editBlock(ctx, day, b) }, '✎'));
    })) : empty('Блок жоқ. «Генератор» түймесі тұру/жату уақыты бойынша жоспар құрады.'),
    h('button', { class: 'btn block', onclick: () => editBlock(ctx, day, null) }, '+ Блок қосу')));

  if (!isEvening) {
    wrap.append(h('button', { class: 'btn block', onclick: () => { forceEvening = true; ctx.refresh(); } }, '🌙 Кешкі ритуалды қазір ашу'));
  }
  return wrap;
}

// Апталық қадамдардан бүгінге ұсыныс
async function weekSteps(ctx, day, save) {
  const wk = weekStart(ctx.today);
  const texts = new Set(day.tasks.map((t) => t.text));
  const steps = (await ctx.db.all('goals')).filter((g) => g.type === 'week' && g.week === wk && !g.done && !texts.has(g.title));
  if (!steps.length) return null;
  return h('div', { class: 'suggest' },
    h('p', { class: 'muted small' }, 'Осы аптаның қадамдары:'),
    h('div', { class: 'chips' }, steps.map((s) => h('button', { class: 'chip', onclick: async () => {
      day.tasks.push(newTask(s.title, { stepId: s.id })); await save();
    } }, `+ ${s.title}`))));
}

// Кешкі ритуал: баға, шолу, ертеңгі 3 міндет және тұру уақыты
function eveningCard(ctx, day, tomorrow, settings) {
  const { db } = ctx;
  const firstThree = tomorrow.tasks.slice(0, 3).map((t) => t.text);
  const inputs = [0, 1, 2].map((i) => h('input', { placeholder: `${i + 1}-міндет`, maxlength: '200', value: firstThree[i] || '' }));
  const wake = h('input', { type: 'time', value: tomorrow.wakeTarget || settings.wakeTarget });
  const review = h('input', { placeholder: 'Бүгін бір сөйлеммен…', maxlength: '300', value: day.review || '' });
  let rating = day.rating;
  const stars = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Күн бағасы' });
  const drawStars = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', {
    class: `chip ${rating === n ? 'on' : ''}`, role: 'radio', 'aria-checked': String(rating === n),
    onclick: () => { rating = n; drawStars(); },
  }, String(n))));
  drawStars();

  const saveAll = async () => {
    day.rating = rating; day.review = review.value.trim();
    await saveDay(db, day);
    const texts = inputs.map((i) => i.value.trim()).filter(Boolean);
    const keep = tomorrow.tasks.slice(3).concat(tomorrow.tasks.slice(0, 3).filter((t) => texts.includes(t.text)));
    const keepTexts = new Set(keep.map((t) => t.text));
    const fresh = texts.filter((t) => !keepTexts.has(t)).map((t) => newTask(t));
    // Енгізілген ретпен алдымен 3 міндет, сосын қалғаны
    const ordered = texts.map((t) => keep.find((k) => k.text === t) || fresh.find((f) => f.text === t)).filter(Boolean);
    tomorrow.tasks = [...ordered, ...keep.filter((k) => !texts.includes(k.text))];
    tomorrow.wakeTarget = wake.value || settings.wakeTarget;
    tomorrow.planned = true;
    await saveDay(db, tomorrow);
    forceEvening = false;
    toast('Ертеңгі жоспар сақталды. Телефонда оятқышты қоюды ұмытпа!');
    ctx.refresh();
  };

  return h('section', { class: 'card evening' },
    h('h2', {}, '🌙 Кешкі ритуал', tomorrow.planned ? h('span', { class: 'badge' }, 'Жоспар бар ✓') : null),
    h('p', { class: 'field-label' }, 'Бүгінгі күнге баға (1-5)'), stars,
    field('Бір жолдық шолу', review),
    h('h3', {}, 'Ертеңгі жоспар'),
    ...inputs,
    field('Ертең тұру уақыты', wake, 'Телефонның өз оятқышына да қой — PWA фонда сенімді оята алмайды.'),
    h('button', { class: 'btn primary block', onclick: saveAll }, 'Сақтау'));
}

// Уақыт блогын қосу/өзгерту
async function editBlock(ctx, day, block) {
  const start = h('input', { type: 'time', value: block ? block.start : '09:00' });
  const end = h('input', { type: 'time', value: block ? block.end : '09:30' });
  const title = h('input', { maxlength: '120', value: block ? block.title : '', placeholder: 'Не істеймін?' });
  const res = await modal(block ? 'Блокты өзгерту' : 'Жаңа блок', h('div', { class: 'stack' },
    h('div', { class: 'grid2' }, field('Басталуы', start), field('Аяқталуы', end)), field('Атауы', title)),
  [block ? { label: 'Өшіру', value: 'del', kind: 'danger' } : null, { label: 'Болдырмау', value: null }, { label: 'Сақтау', value: 'save', kind: 'primary' }].filter(Boolean));
  if (res === 'del') {
    if (!(await confirmBox('Бұл блокты өшіреміз бе?', 'Өшіру', 'danger'))) return;
    day.blocks = day.blocks.filter((b) => b.id !== block.id);
  } else if (res === 'save') {
    if (!start.value || !end.value || !title.value.trim()) { toast('Уақыт пен атауды толтыр', 'error'); return; }
    if (block) Object.assign(block, { start: start.value, end: end.value, title: title.value.trim() });
    else day.blocks.push({ id: uid(), start: start.value, end: end.value, title: title.value.trim(), kind: 'free', done: false });
  } else return;
  await saveDay(ctx.db, day);
  ctx.refresh();
}

// Баннерлер: кешкі жоспар жасалмаса
export async function todayBanners(ctx) {
  const { db, today } = ctx;
  const out = [];
  const installed = await db.getMeta('installedAt');
  const day = await getDay(db, today);
  const evening = nowMinutes() >= EVENING_FROM;
  if (evening) {
    const tomorrow = await getDay(db, addDays(today, 1));
    if (!tomorrow.planned && ctx.tab !== 'today') {
      out.push(h('div', { class: 'banner warn' }, h('span', {}, '21:00 болды — ертеңгі жоспарды жаса.'),
        h('button', { class: 'btn small', onclick: () => ctx.go('today') }, 'Ашу')));
    }
  } else if (installed && installed < today && !day.planned) {
    out.push(h('div', { class: 'banner warn' }, h('span', {}, 'Кеше кешкі жоспар жасалмады. Бүгінгі 3 міндетті қазір жаз.'),
      h('button', { class: 'btn small', onclick: async () => { day.planned = true; await saveDay(db, day); ctx.go('today'); } }, 'Түсіндім')));
  }
  return out;
}
