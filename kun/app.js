// "Күн" қосымшасының кіру нүктесі.

import { bootApp } from '../shared/shell.js';
import { h, field, toast } from '../shared/ui.js';
import { DB_NAME, DB_VERSION, migrate, seed, removeSamples, getSettings, saveSettings } from './data.js';
import { renderToday, todayBanners } from './views/today.js';
import { renderMonth } from './views/month.js';
import { renderHabits } from './views/habits.js';
import { renderGoals } from './views/goals.js';
import { renderContent } from './views/content.js';

bootApp({
  name: 'kun',
  title: 'Күн',
  dbName: DB_NAME,
  dbVersion: DB_VERSION,
  migrate,
  tabs: [
    { id: 'today', label: 'Бүгін', icon: '☀', render: renderToday },
    { id: 'month', label: 'Ай', icon: '▦', render: renderMonth },
    { id: 'habits', label: 'Әдеттер', icon: '🔥', render: renderHabits },
    { id: 'goals', label: 'Мақсат', icon: '🎯', render: renderGoals },
    { id: 'content', label: 'Контент', icon: '🎬', render: renderContent },
  ],
  intro: [
    'Күн сайын тек 3 басты міндет қой — аз, бірақ аяқталатын.',
    '21:00-ден кейін «Кешкі ритуал»: ертеңгі жоспар және тұру уақыты.',
    'Әдеттер: ерте тұру, спорт (3 минут та есептеледі), оқу, контент.',
    'Фокус таймері 25/5 және «10 минут ережесі» — бастауға көмектеседі.',
  ],
  seed: (ctx) => seed(ctx.db, ctx.today),
  removeSamples: (ctx) => removeSamples(ctx.db),
  banners: todayBanners,
  settings: (ctx) => {
    const box = h('section', { class: 'card' }, h('h3', {}, 'Күн тәртібі'));
    getSettings(ctx.db).then((s) => {
      const wake = h('input', { type: 'time', value: s.wakeTarget });
      const sleep = h('input', { type: 'time', value: s.sleep });
      box.append(h('div', { class: 'grid2' }, field('Мақсатты тұру', wake), field('Жату', sleep)),
        h('button', { class: 'btn', onclick: async () => {
          await saveSettings(ctx.db, { ...s, wakeTarget: wake.value || s.wakeTarget, sleep: sleep.value || s.sleep });
          toast('Сақталды'); ctx.refresh();
        } }, 'Сақтау'));
    });
    return box;
  },
});
