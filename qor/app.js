// "Қор" қосымшасының кіру нүктесі.

import { bootApp } from '../shared/shell.js';
import { DB_NAME, DB_VERSION, migrate, seed, removeSamples, ensureEnvelopes } from './data.js';
import { renderMoney, moneySettings } from './views/money.js';
import { renderIdeas } from './views/ideas.js';
import { renderLinks, handleShareTarget } from './views/links.js';

bootApp({
  name: 'qor',
  title: 'Қор',
  dbName: DB_NAME,
  dbVersion: DB_VERSION,
  migrate,
  tabs: [
    { id: 'money', label: 'Ақша', icon: '₸', render: renderMoney },
    { id: 'ideas', label: 'Идеялар', icon: '💡', render: renderIdeas },
    { id: 'links', label: 'Сілтемелер', icon: '🔗', render: renderLinks },
  ],
  intro: [
    'Ақша конверт әдісімен: кіріс ережемен конверттерге бөлінеді.',
    'Әр конверттің күндік лимиті көрінеді — айдың соңына дейін жетуі үшін.',
    'Идеяларды 2 секундта жаз, белгі қой, бекіт.',
    'Пайдалы сілтемелерді сақта: «қалай қолданамын» және күйі.',
  ],
  seed: async (ctx) => { await ensureEnvelopes(ctx.db); await seed(ctx.db, ctx.today); },
  removeSamples: (ctx) => removeSamples(ctx.db),
  settings: moneySettings,
  onReady: handleShareTarget,
});
