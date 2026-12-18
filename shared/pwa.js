// Service worker тіркеу. Service worker — бетті офлайн ашуға мүмкіндік беретін фондық скрипт.
// Жол салыстырмалы: "./sw.js" — қосымшаның өз папкасындағы файл.

import { toast } from './ui.js';

export function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW тіркелмеді', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) toast('Қосымша жаңартылды. Толық жаңарту үшін қайта ашыңыз.');
  });
}
