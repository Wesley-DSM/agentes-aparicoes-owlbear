import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');

test('o service worker limpa somente caches que pertencem à aplicação', () => {
  assert.match(source, /key\.startsWith\(CACHE_PREFIX\) && key !== CACHE_NAME/);
});

test('a busca e a cópia de recursos usam somente o cache da aplicação', () => {
  assert.match(source, /const cache = await caches\.open\(CACHE_NAME\)/);
  assert.match(source, /const cached = await cache\.match\(request\)/);
  assert.doesNotMatch(source, /caches\.match\(request\)/);
});

test('o módulo da fila de salvamento faz parte do cache offline', () => {
  assert.match(source, /\.\/src\/save-queue\.js/);
});


test('o alfinete SVG é incluído no cache offline', () => {
  assert.match(source, /\.\/assets\/pushpin\.svg/);
  assert.match(source, /aa-fichas-static-v42/);
  assert.match(source, /\.\/src\/cover-crop\.js/);
  assert.match(source, /\.\/src\/content-library\.js/);
  assert.match(source, /\.\/assets\/content-library\.json/);
});
