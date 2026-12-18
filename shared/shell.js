// Қосымша қаңқасы: жоғарғы жол, баннерлер, экран, төменгі навигация, баптау, алғашқы таныстыру.
// Екі қосымша да осы bootApp() функциясы арқылы іске қосылады.

import { openDB, requestPersist } from './db.js';
import { PinLock } from './lock.js';
import { h, modal, toast, confirmBox, showError } from './ui.js';
import { registerSW } from './pwa.js';
import { exportData, importData, backupDue } from './backup.js';
import { todayKey, formatLong } from './logic/dates.js';

/**
 * @param {object} cfg
 *  name: 'kun' | 'qor', title, dbName, dbVersion, migrate(db, old)
 *  tabs: [{ id, label, icon, render(ctx) → Node }]
 *  intro: [мәтін жолдары]   — алғашқы таныстыру
 *  seed(ctx), removeSamples(ctx) — мысал деректер
 *  banners(ctx) → Node[]    — қосымшаға тән баннерлер
 *  settings(ctx) → Node     — қосымшаға тән баптау
 *  onReady(ctx)             — бәрі дайын болғанда (мысалы, Share Target)
 */
export async function bootApp(cfg) {
  registerSW();
  const root = document.getElementById('app');
  let db;
  try {
    db = await openDB(cfg.dbName, cfg.dbVersion, cfg.migrate);
  } catch (e) {
    root.replaceChildren(h('div', { class: 'empty' }, h('p', {}, 'Дерек базасын ашу мүмкін болмады.'), h('p', { class: 'muted' }, String(e.message || e))));
    return;
  }
  const lock = new PinLock(db, cfg.title);
  if (await lock.isEnabled()) await lock.show();

  const ctx = { db, lock, cfg, persisted: false, tab: cfg.tabs[0].id, today: todayKey() };
  // Тұрақты сақтау сұрауы бетті бөгемеуі үшін күтпейміз
  requestPersist().then((v) => { ctx.persisted = v; });

  // --- Қаңқа элементтері
  const subtitle = h('span', { class: 'subtitle' });
  const header = h('header', { class: 'top' },
    h('div', {}, h('h1', {}, cfg.title), subtitle),
    h('button', { class: 'icon-btn', 'aria-label': 'Баптау', onclick: () => openSettings(ctx) }, '⚙'));
  const bannerBox = h('div', { class: 'banners' });
  const main = h('main', { id: 'main', tabindex: '-1' });
  const nav = h('nav', { class: 'bottom-nav', 'aria-label': 'Негізгі бөлімдер' });
  root.replaceChildren(header, bannerBox, main, nav);

  const drawNav = () => nav.replaceChildren(...cfg.tabs.map((t) => h('button', {
    class: `nav-btn ${t.id === ctx.tab ? 'on' : ''}`,
    'aria-current': t.id === ctx.tab ? 'page' : null,
    onclick: () => ctx.go(t.id),
  }, h('span', { class: 'nav-ico', 'aria-hidden': 'true' }, t.icon), h('span', {}, t.label))));

  let renderSeq = 0;
  ctx.refresh = async () => {
    const seq = ++renderSeq;
    ctx.today = todayKey();
    subtitle.textContent = formatLong(ctx.today);
    drawNav();
    try {
      const tab = cfg.tabs.find((t) => t.id === ctx.tab);
      const [node, banners] = await Promise.all([tab.render(ctx), collectBanners(ctx)]);
      if (seq !== renderSeq) return; // кейінгі сурет салу басталып кетсе
      bannerBox.replaceChildren(...banners);
      main.replaceChildren(node);
      document.body.dataset.renders = String(seq); // тест үшін: экран салынып бітті
    } catch (e) { showError(e, 'Экранды ашу мүмкін болмады'); }
  };
  ctx.go = (id) => { ctx.tab = id; window.scrollTo(0, 0); ctx.refresh(); };

  // Күн ауысса (түн ортасы), жаңарту
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && todayKey() !== ctx.today) ctx.refresh();
  });

  if (!(await db.getMeta('onboarded'))) await onboarding(ctx);
  await ctx.refresh();
  if (cfg.onReady) await cfg.onReady(ctx);
}

async function collectBanners(ctx) {
  const out = [];
  if (await backupDue(ctx.db)) {
    out.push(h('div', { class: 'banner info' },
      h('span', {}, 'Соңғы көшірмеден 7 күн өтті. Деректерді сақтап қой.'),
      h('button', { class: 'btn small', onclick: async () => { await exportData(ctx.db, ctx.cfg.name); toast('Көшірме жүктелді'); ctx.refresh(); } }, 'Көшірме жаса')));
  }
  if (ctx.cfg.banners) out.push(...(await ctx.cfg.banners(ctx)));
  return out;
}

// --- Алғашқы таныстыру
async function onboarding(ctx) {
  const { db, cfg, lock } = ctx;
  const withSamples = await modal(`${cfg.title} қосымшасына қош келдің!`,
    h('div', { class: 'stack' },
      h('ul', { class: 'intro' }, cfg.intro.map((t) => h('li', {}, t))),
      h('p', { class: 'muted small' }, 'Деректер тек осы телефонда сақталады. Интернет, тіркелу керек емес.')),
    [{ label: 'Бос бастау', value: false }, { label: 'Мысалмен бастау', value: true, kind: 'primary' }]);
  if (withSamples) {
    try { await cfg.seed(ctx); } catch (e) { showError(e, 'Мысал деректер қосылмады'); }
  }
  await modal('PIN-код орнатасың ба?', (close) => lock.setupForm(close), []);
  await db.setMeta('installedAt', todayKey());
  await db.setMeta('onboarded', true);
}

// --- Баптау экраны
async function openSettings(ctx) {
  const { db, lock, cfg } = ctx;
  const pinOn = await lock.isEnabled();
  const last = await db.getMeta('lastBackup');
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', class: 'hidden' });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    if (!f) return;
    if (!(await confirmBox('Көшірмені жүктесең, қазіргі деректер толық ауыстырылады. Жалғастырамыз ба?', 'Ауыстыру', 'danger'))) return;
    try { await importData(db, cfg.name, f); toast('Деректер қалпына келтірілді'); closeAll(); ctx.refresh(); } catch (e) { showError(e, 'Импорт сәтсіз'); }
  });

  let closeAll = () => {};
  const body = (close) => {
    closeAll = () => close(null);
    return h('div', { class: 'stack' },
      h('section', { class: 'card' },
        h('h3', {}, 'Қауіпсіздік'),
        h('p', { class: 'muted small' }, pinOn ? 'PIN қосулы. Фонда 1 минуттан көп тұрса, құлыпталады.' : 'PIN өшірулі.'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onclick: async () => { close(null); await modal(pinOn ? 'PIN өзгерту' : 'PIN орнату', (c) => lock.setupForm(c), []); } }, pinOn ? 'PIN өзгерту' : 'PIN орнату'),
          pinOn ? h('button', { class: 'btn', onclick: async () => { close(null); await lock.show(); await lock.removePin(); toast('PIN өшірілді'); } }, 'PIN өшіру') : null,
          pinOn ? h('button', { class: 'btn', onclick: () => { close(null); lock.show(); } }, 'Қазір құлыптау') : null)),
      cfg.settings ? cfg.settings(ctx, close) : null,
      h('section', { class: 'card' },
        h('h3', {}, 'Көшірме (JSON)'),
        h('p', { class: 'muted small' }, last ? `Соңғы көшірме: ${last}` : 'Көшірме әлі жасалмаған.'),
        h('p', { class: 'muted small' }, ctx.persisted ? 'Браузер деректерді тұрақты сақтауға келісті.' : 'Браузер тұрақты сақтауға әлі рұқсат бермеді — көшірмені жиі жаса.'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn primary', onclick: async () => { await exportData(db, cfg.name); toast('Көшірме жүктелді'); } }, 'Экспорт'),
          h('button', { class: 'btn', onclick: () => fileIn.click() }, 'Импорт'), fileIn)),
      h('section', { class: 'card' },
        h('h3', {}, 'Мысал деректер'),
        h('button', { class: 'btn', onclick: async () => {
          if (!(await confirmBox('Тек мысал ретінде қосылған жазбалар өшіріледі. Өз жазбаларың қалады.', 'Өшіру', 'danger'))) return;
          await cfg.removeSamples(ctx); toast('Мысалдар өшірілді'); close(null); ctx.refresh();
        } }, 'Мысалдарды өшіру')));
  };
  await modal('Баптау', body, [{ label: 'Жабу', value: null }]);
}
