// Таймерге ортақ құралдар: кері санау, дыбыс, діріл, экранды өшірмеу (Wake Lock).

// --- Экран өшпесін. Wake Lock — экранның сөнуіне жол бермейтін браузер мүмкіндігі.
let sentinel = null;
let wantAwake = false;
export async function keepAwake(on) {
  wantAwake = on;
  try {
    if (on && 'wakeLock' in navigator && !sentinel) {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => { sentinel = null; });
    } else if (!on && sentinel) {
      await sentinel.release();
      sentinel = null;
    }
  } catch (_) { /* қолдамаса немесе батарея үнемдеу режимі болса */ }
}
document.addEventListener('visibilitychange', () => {
  if (wantAwake && document.visibilityState === 'visible') keepAwake(true);
});

// --- Дыбыс: файл емес, Web Audio арқылы жасалған қысқа сигнал
let ac = null;
export function unlockAudio() {
  // Дыбыс тек түйме басылғаннан кейін рұқсат етіледі, сондықтан "Бастау" кезінде шақырамыз
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
  } catch (_) { ac = null; }
}
export function beep(times = 3, freq = 880) {
  if (!ac) return;
  for (let i = 0; i < times; i++) {
    const t0 = ac.currentTime + i * 0.45;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.32);
  }
}
export function buzz(pattern = [300, 120, 300, 120, 500]) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

// --- Кері санау. Аяқталу уақытын сақтаймыз, сондықтан бет фонда тұрса да уақыт дұрыс есептеледі.
export class Countdown {
  constructor(onTick, onEnd) {
    this.onTick = onTick;
    this.onEnd = onEnd;
    this.end = 0;
    this.left = 0;
    this.running = false;
    this.iv = null;
  }
  set(seconds) { this.stop(); this.left = seconds * 1000; this.onTick(this.remaining()); }
  start() {
    if (this.running || this.left <= 0) return;
    this.end = Date.now() + this.left;
    this.running = true;
    this.iv = setInterval(() => this._tick(), 250);
    this._tick();
  }
  pause() {
    if (!this.running) return;
    this.left = Math.max(0, this.end - Date.now());
    this.stop();
  }
  stop() { clearInterval(this.iv); this.iv = null; this.running = false; }
  remaining() { return Math.ceil((this.running ? this.end - Date.now() : this.left) / 1000); }
  _tick() {
    const r = this.remaining();
    this.onTick(Math.max(0, r));
    if (r <= 0) { this.stop(); this.left = 0; this.onEnd(); }
  }
}

export const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
