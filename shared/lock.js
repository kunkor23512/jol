// PIN-код құлпы.
// PIN өзі ешқайда сақталмайды: тек PBKDF2 хэші (бір бағытты есептеу, кері қайтару мүмкін емес) сақталады.
// Ескерту: бұл экран құлпы ғана, база ішіндегі деректер шифрланбайды.

import { h, toast } from './ui.js';

const ITERATIONS = 150000;
const MAX_TRIES = 5;          // осыдан кейін күту басталады
const BASE_WAIT = 30 * 1000;  // 30 секунд, әр қатеде екі есе
const MAX_WAIT = 15 * 60 * 1000;
const AUTO_LOCK_MS = 60 * 1000; // фонда 1 минуттан көп тұрса

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function hashPin(pin, salt, iterations = ITERATIONS) {
  if (!crypto.subtle) throw new Error('Web Crypto жоқ (бет https немесе localhost арқылы ашылуы керек)');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return b64(bits);
}

// Уақыт бойынша бірдей салыстыру
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export const isValidPin = (p) => /^\d{4,6}$/.test(p);

// Қате саны бойынша күту уақыты (мс)
export function waitFor(fails) {
  if (fails < MAX_TRIES) return 0;
  return Math.min(MAX_WAIT, BASE_WAIT * 2 ** (fails - MAX_TRIES));
}

export class PinLock {
  constructor(db, appTitle) {
    this.db = db;
    this.appTitle = appTitle;
    this.locked = false;
    this.hiddenAt = 0;
    document.addEventListener('visibilitychange', () => this._onVisibility());
  }

  async isEnabled() {
    return !!(await this.db.getMeta('pin'));
  }

  async setPin(pin) {
    if (!isValidPin(pin)) throw new Error('PIN 4-6 саннан тұруы керек');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await hashPin(pin, salt);
    await this.db.setMeta('pin', { hash, salt: b64(salt), iterations: ITERATIONS });
    await this.db.setMeta('pinFails', { fails: 0, until: 0 });
  }

  async removePin() {
    await this.db.setMeta('pin', null);
  }

  async verify(pin) {
    const rec = await this.db.getMeta('pin');
    if (!rec) return true;
    const st = (await this.db.getMeta('pinFails')) || { fails: 0, until: 0 };
    if (Date.now() < st.until) return false;
    const hash = await hashPin(pin, unb64(rec.salt), rec.iterations);
    if (sameText(hash, rec.hash)) {
      await this.db.setMeta('pinFails', { fails: 0, until: 0 });
      return true;
    }
    const fails = st.fails + 1;
    await this.db.setMeta('pinFails', { fails, until: Date.now() + waitFor(fails) });
    return false;
  }

  _onVisibility() {
    if (document.visibilityState === 'hidden') this.hiddenAt = Date.now();
    else if (this.hiddenAt && Date.now() - this.hiddenAt > AUTO_LOCK_MS) this.lockIfEnabled();
  }

  async lockIfEnabled() {
    if (this.locked || !(await this.isEnabled())) return;
    this.show();
  }

  // Құлып экранын көрсету; дұрыс PIN енгізілгенде promise аяқталады
  show() {
    this.locked = true;
    const app = document.getElementById('app');
    if (app) app.inert = true;
    return new Promise((resolve) => {
      let pin = '';
      const dots = h('div', { class: 'pin-dots', 'aria-label': 'Енгізілген сандар' });
      const msg = h('p', { class: 'pin-msg', 'aria-live': 'polite' }, 'PIN-кодты енгізіңіз');
      let timer = null;

      const draw = () => {
        dots.replaceChildren(...Array.from({ length: 6 }, (_, i) => h('span', { class: i < pin.length ? 'on' : '' })));
      };
      const checkWait = async () => {
        const st = (await this.db.getMeta('pinFails')) || { fails: 0, until: 0 };
        const left = st.until - Date.now();
        clearTimeout(timer);
        if (left > 0) {
          msg.textContent = `Тым көп қате. ${Math.ceil(left / 1000)} секунд күтіңіз`;
          timer = setTimeout(checkWait, 1000);
          return true;
        }
        return false;
      };
      const submit = async () => {
        if (await checkWait()) return;
        if (!isValidPin(pin)) { msg.textContent = 'PIN 4-6 саннан тұрады'; return; }
        msg.textContent = 'Тексерілуде…';
        const ok = await this.verify(pin);
        pin = '';
        draw();
        if (ok) {
          clearTimeout(timer);
          screen.remove();
          this.locked = false;
          if (app) app.inert = false;
          resolve();
        } else if (!(await checkWait())) {
          const st = (await this.db.getMeta('pinFails')) || { fails: 0 };
          msg.textContent = `Қате PIN. Күтусіз қалған әрекет: ${Math.max(0, MAX_TRIES - st.fails)}`;
          if (navigator.vibrate) navigator.vibrate(200);
        }
      };
      const press = (d) => { if (pin.length < 6) { pin += d; draw(); } };
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
      const pad = h('div', { class: 'pin-pad' }, keys.map((k) => h('button', {
        class: `btn pin-key ${k === 'OK' ? 'primary' : ''}`,
        'aria-label': k === '⌫' ? 'Өшіру' : k,
        onclick: () => {
          if (k === '⌫') { pin = pin.slice(0, -1); draw(); } else if (k === 'OK') submit(); else press(k);
        },
      }, k)));
      const onKey = (e) => {
        if (!this.locked) { document.removeEventListener('keydown', onKey); return; }
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') { pin = pin.slice(0, -1); draw(); } else if (e.key === 'Enter') submit();
      };
      document.addEventListener('keydown', onKey);
      const screen = h('div', { class: 'lock-screen' },
        h('h1', {}, this.appTitle), h('p', { class: 'muted' }, 'Қосымша құлыпталған'), dots, msg, pad);
      draw();
      document.body.append(screen);
      checkWait();
    });
  }

  // PIN орнату формасы (модаль ішінде қолданылады). onDone(true/false)
  setupForm(onDone) {
    const p1 = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', placeholder: '4-6 сан' });
    const p2 = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', placeholder: 'Қайталаңыз' });
    const err = h('p', { class: 'error-text', 'aria-live': 'polite' });
    const save = async () => {
      if (!isValidPin(p1.value)) { err.textContent = 'PIN тек 4-6 саннан тұруы керек'; return; }
      if (p1.value !== p2.value) { err.textContent = 'Екі PIN сәйкес емес'; return; }
      try {
        await this.setPin(p1.value);
        toast('PIN орнатылды');
        onDone(true);
      } catch (e) { err.textContent = e.message; }
    };
    return h('div', { class: 'stack' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Жаңа PIN'), p1),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'PIN қайта'), p2),
      err,
      h('p', { class: 'muted small' }, 'PIN-ды ұмытсаң, оны қалпына келтіру мүмкін емес — тек браузер деректерін тазалап, көшірмеден қайта жүктеу керек.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => onDone(false) }, 'Кейін'),
        h('button', { class: 'btn primary', onclick: save }, 'Сақтау')));
  }
}
