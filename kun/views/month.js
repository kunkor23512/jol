// "Ай" экраны: күн торы (түс = орындалу пайызы) және жексенбілік апталық шолу.

import { h, modal, field, toast, empty } from '../../shared/ui.js';
import { monthGrid, MONTHS, WEEKDAYS_SHORT, weekStart, weekDays, isSunday, formatLong, formatShort } from '../../shared/logic/dates.js';
import { HABITS, habitDone, dayPercent } from '../logic/habits.js';
import { allDays, getSettings } from '../data.js';

let view = null; // { y, m } — көрсетіліп тұрған ай

const level = (p) => (p === null ? 'none' : p >= 80 ? 'l4' : p >= 60 ? 'l3' : p >= 40 ? 'l2' : p > 0 ? 'l1' : 'l0');

export async function renderMonth(ctx) {
  const { db, today } = ctx;
  const [ty, tm] = today.split('-').map(Number);
  if (!view) view = { y: ty, m: tm };
  const days = await allDays(db);
  const settings = await getSettings(db);
  const shift = (n) => { let m = view.m + n, y = view.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } view = { y, m }; ctx.refresh(); };

  const grid = h('div', { class: 'cal' },
    WEEKDAYS_SHORT.map((d) => h('div', { class: 'cal-head' }, d)),
    monthGrid(view.y, view.m).flat().map((k) => {
      if (!k) return h('div', { class: 'cal-cell blank' });
      const p = k <= today ? dayPercent(days.get(k), settings) : null;
      return h('button', {
        class: `cal-cell ${level(p)} ${k === today ? 'today' : ''}`,
        'aria-label': `${formatLong(k)}${p !== null ? `, ${p}%` : ''}`,
        onclick: () => dayDetail(days.get(k), k, settings),
      }, String(Number(k.slice(8))));
    }));

  const wrap = h('div', {},
    h('section', { class: 'card' },
      h('div', { class: 'row between' },
        h('button', { class: 'icon-btn', 'aria-label': 'Алдыңғы ай', onclick: () => shift(-1) }, '‹'),
        h('h2', {}, `${MONTHS[view.m - 1]} ${view.y}`),
        h('button', { class: 'icon-btn', 'aria-label': 'Келесі ай', onclick: () => shift(1) }, '›')),
      grid,
      h('div', { class: 'legend small muted' }, 'Түс: ', ['l1', 'l2', 'l3', 'l4'].map((l, i) => h('span', { class: `sw ${l}` }, ['<40%', '40%+', '60%+', '80%+'][i])))));

  wrap.append(await weeklyReview(ctx, days, settings));
  return wrap;
}

function dayDetail(day, key, settings) {
  if (!day) { modal(formatLong(key), empty('Бұл күнге жазба жоқ.')); return; }
  modal(formatLong(key), h('div', { class: 'stack' },
    h('p', {}, `Орындалу: ${dayPercent(day, settings)}%`, day.rating ? ` · Баға: ${day.rating}/5` : ''),
    day.review ? h('p', { class: 'muted' }, `«${day.review}»`) : null,
    h('h3', {}, 'Міндеттер'),
    day.tasks.length ? h('ul', { class: 'list' }, day.tasks.map((t) => h('li', {}, t.done ? '✅' : '⬜', h('span', {}, t.text)))) : h('p', { class: 'muted' }, 'Жоқ'),
    h('h3', {}, 'Әдеттер'),
    h('ul', { class: 'list' }, HABITS.map((hb) => h('li', {}, habitDone(day, hb.id, settings) ? '✅' : '⬜', h('span', {}, hb.label))))));
}

// Апталық шолу: жексенбіде толтыру формасы, басқа күндері соңғы шолулар
async function weeklyReview(ctx, days, settings) {
  const { db, today } = ctx;
  const wk = weekStart(today);
  const wd = weekDays(today).filter((k) => k <= today);
  const stats = HABITS.map((hb) => {
    const n = wd.filter((k) => habitDone(days.get(k), hb.id, settings)).length;
    return `${hb.label}: ${Math.round((n / wd.length) * 100)}%`;
  });
  const tasks = wd.flatMap((k) => (days.get(k) || { tasks: [] }).tasks);
  const ratings = wd.map((k) => days.get(k) && days.get(k).rating).filter(Boolean);
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '—';
  const videos = (await db.all('videos')).filter((v) => v.stage === 'published' && v.doneAt && weekStart(v.doneAt) === wk).length;
  const existing = await db.get('weekReviews', wk);

  const summary = h('ul', { class: 'intro small' },
    h('li', {}, `Міндеттер: ${tasks.filter((t) => t.done).length}/${tasks.length}`),
    h('li', {}, `Орташа баға: ${avg}`),
    h('li', {}, `Жарияланған видео: ${videos}/1`),
    h('li', {}, stats.join(' · ')));

  const card = h('section', { class: 'card' }, h('h2', {}, `Апталық шолу (${formatShort(wk)}-дан)`), summary);
  if (isSunday(today) || existing) {
    const good = h('textarea', { maxlength: '1000', placeholder: 'Не жақсы болды?' }, existing ? existing.good : '');
    const better = h('textarea', { maxlength: '1000', placeholder: 'Келесі аптада нені өзгертем?' }, existing ? existing.better : '');
    if (existing) { good.value = existing.good || ''; better.value = existing.better || ''; }
    card.append(field('Не жақсы болды', good), field('Не жақсартам', better),
      h('button', { class: 'btn primary block', onclick: async () => {
        await db.put('weekReviews', { week: wk, good: good.value.trim(), better: better.value.trim(), savedAt: today });
        toast('Апталық шолу сақталды');
      } }, 'Шолуды сақтау'));
  } else {
    card.append(h('p', { class: 'muted small' }, 'Шолу формасы жексенбіде ашылады.'));
  }
  const past = (await db.all('weekReviews')).filter((r) => r.week !== wk).sort((a, b) => b.week.localeCompare(a.week)).slice(0, 4);
  if (past.length) {
    card.append(h('details', {}, h('summary', {}, 'Өткен шолулар'),
      past.map((r) => h('div', { class: 'past' }, h('strong', {}, formatShort(r.week)), h('p', {}, `👍 ${r.good || '—'}`), h('p', {}, `🔧 ${r.better || '—'}`)))));
  }
  return card;
}
