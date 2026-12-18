// node:assert/strict-тің браузерге арналған шағын нұсқасы (тек tests/browser.html үшін).
const fail = (msg) => { throw new Error(msg); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const assert = {
  ok: (v, m) => { if (!v) fail(m || `ok күтілді, келді: ${v}`); },
  equal: (a, b, m) => { if (!Object.is(a, b)) fail(m ? `${m}: ${a} !== ${b}` : `${JSON.stringify(a)} !== ${JSON.stringify(b)}`); },
  notEqual: (a, b, m) => { if (Object.is(a, b)) fail(m || `${a} тең болмауы керек`); },
  deepEqual: (a, b, m) => { if (!same(a, b)) fail(m || `${JSON.stringify(a)} !== ${JSON.stringify(b)}`); },
  throws: (fn, m) => { try { fn(); } catch (_) { return; } fail(m || 'Қате шығуы керек еді'); },
};
export default assert;
