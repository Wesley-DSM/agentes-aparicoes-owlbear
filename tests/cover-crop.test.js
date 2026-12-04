import test from 'node:test';
import assert from 'node:assert/strict';
import { coverCropStyle, getCoverCropTransform } from '../src/cover-crop.js';

test('enquadramento padrão mantém a imagem centralizada e sem zoom', () => {
  assert.deepEqual(getCoverCropTransform({}), {
    x: 50,
    y: 50,
    zoom: 1,
    rotation: 0,
    rotationScale: 1,
    offsetX: 0,
    offsetY: 0
  });
});

test('posição, zoom e rotação são convertidos na mesma transformação da prévia', () => {
  const transform = getCoverCropTransform({
    coverPosition: { x: 25, y: 75 },
    coverZoom: 2,
    coverRotation: 10
  });
  assert.equal(transform.offsetX, 25);
  assert.equal(transform.offsetY, -25);
  assert.equal(transform.zoom, 2);
  assert.equal(transform.rotation, 10);
  assert.ok(Math.abs(transform.rotationScale - (Math.cos(Math.PI / 18) + Math.sin(Math.PI / 18))) < 1e-12);
});

test('enquadramento é limitado a valores válidos sem gerar transformações inválidas', () => {
  const transform = getCoverCropTransform({
    coverPosition: { x: 140, y: -20 },
    coverZoom: 8,
    coverRotation: -250
  });
  assert.equal(transform.x, 100);
  assert.equal(transform.y, 0);
  assert.equal(transform.zoom, 3);
  assert.equal(transform.rotation, -180);
  assert.ok(Object.values(transform).every(Number.isFinite));
});

test('estilo inline compartilha o enquadramento para cartões e retrato interno', () => {
  const style = coverCropStyle({
    coverPosition: { x: 25, y: 75 },
    coverZoom: 2,
    coverRotation: 10
  });
  assert.match(style, /^object-position:50% 50%/);
  assert.match(style, /--cover-offset-x:25%/);
  assert.match(style, /--cover-offset-y:-25%/);
  assert.match(style, /--cover-zoom:2/);
  assert.match(style, /--cover-rotation:10deg/);
});
