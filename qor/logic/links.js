// Сілтемелер мен Share Target параметрлерін өңдеу — таза функциялар.

export const AREAS = ['Спорт', 'Ақша', 'Білім', 'Контент', 'Бизнес', 'Мамандық', 'Басқа'];
export const STATUSES = [['seen', 'Көрдім'], ['planned', 'Қолданамын деп жоспарладым'], ['used', 'Қолдандым']];

// Тек http/https сілтеме, әйтпесе null
export function cleanUrl(raw) {
  if (!raw) return null;
  try {
    const u = new URL(String(raw).trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch (_) {
    return null;
  }
}

// Мәтін ішіндегі бірінші http/https сілтеме
export function firstUrl(text) {
  const m = /https?:\/\/[^\s<>"']+/i.exec(String(text || ''));
  return m ? cleanUrl(m[0].replace(/[).,!?»]+$/, '')) : null;
}

/**
 * Share Target (GET) параметрлерінен сілтеме формасының мәндері.
 * Android көбіне сілтемені "text" ішінде жібереді, сондықтан одан да іздейміз.
 * @param {URLSearchParams} params
 * @returns {{url:string, title:string, note:string} | null}
 */
export function fromShareParams(params) {
  const rawUrl = params.get('url'), text = params.get('text') || '', title = params.get('title') || '';
  if (!rawUrl && !text && !title) return null;
  const url = cleanUrl(rawUrl) || firstUrl(text) || '';
  const note = text.replace(url, '').trim();
  return { url, title: title.trim().slice(0, 200), note: note.slice(0, 500) };
}

// Сүзгі: сала, тек қолданылмағандар, іздеу
export function filterLinks(links, { area = 'all', unusedOnly = false, query = '' } = {}) {
  const q = query.trim().toLowerCase();
  return links.filter((l) => (area === 'all' || l.area === area)
    && (!unusedOnly || l.status !== 'used')
    && (!q || `${l.title} ${l.url} ${l.howUse || ''}`.toLowerCase().includes(q)));
}
