// Браузерде node:test-тің орнына жұмыс істейтін шағын алмастырғыш (тек tests/browser.html үшін).
const queue = [];
export default function test(name, fn) { queue.push({ name, fn }); }
export { test };

export async function runAll(log) {
  let pass = 0, fail = 0;
  for (const t of queue) {
    try { await t.fn(); pass++; log(`ok   ${t.name}`); } catch (e) { fail++; log(`FAIL ${t.name}\n     ${e && e.message}`); }
  }
  return { pass, fail };
}
