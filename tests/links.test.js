// Сілтеме қауіпсіздігі және Share Target параметрлері тесттері
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUrl, firstUrl, fromShareParams, filterLinks } from '../qor/logic/links.js';

test('тек http/https қабылданады', () => {
  assert.equal(cleanUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(cleanUrl('http://example.com'), 'http://example.com/');
  assert.equal(cleanUrl('javascript:alert(1)'), null);
  assert.equal(cleanUrl('data:text/html,<b>x</b>'), null);
  assert.equal(cleanUrl('file:///C:/x'), null);
  assert.equal(cleanUrl('жай мәтін'), null);
});

test('мәтіннен бірінші сілтемені табу', () => {
  assert.equal(firstUrl('Мынаны қара: https://example.com/video?id=5.'), 'https://example.com/video?id=5');
  assert.equal(firstUrl('сілтеме жоқ'), null);
});

test('Share Target: url параметрі', () => {
  const r = fromShareParams(new URLSearchParams('url=https%3A%2F%2Fexample.com%2Fx&title=Мысал'));
  assert.deepEqual(r, { url: 'https://example.com/x', title: 'Мысал', note: '' });
});

test('Share Target: Android сілтемені text ішінде жібереді', () => {
  const r = fromShareParams(new URLSearchParams('text=Пайдалы видео https://example.com/v'));
  assert.equal(r.url, 'https://example.com/v');
  assert.equal(r.note, 'Пайдалы видео');
});

test('Share Target: параметр жоқ болса null, қауіпті url алынбайды', () => {
  assert.equal(fromShareParams(new URLSearchParams('')), null);
  assert.equal(fromShareParams(new URLSearchParams('url=javascript:alert(1)')).url, '');
});

test('сүзгі: сала, қолданылмағандар, іздеу', () => {
  const links = [
    { title: 'Жүгіру', url: 'https://a.kz', area: 'Спорт', status: 'used' },
    { title: 'Бюджет', url: 'https://b.kz', area: 'Ақша', status: 'seen', howUse: 'конверт' },
    { title: 'Отжимания', url: 'https://c.kz', area: 'Спорт', status: 'planned' },
  ];
  assert.equal(filterLinks(links, { area: 'Спорт' }).length, 2);
  assert.equal(filterLinks(links, { unusedOnly: true }).length, 2);
  assert.equal(filterLinks(links, { area: 'Спорт', unusedOnly: true })[0].title, 'Отжимания');
  assert.equal(filterLinks(links, { query: 'КОНВЕРТ' })[0].title, 'Бюджет');
});
