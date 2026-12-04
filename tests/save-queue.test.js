import test from 'node:test';
import assert from 'node:assert/strict';
import { createSerializedQueue } from '../src/save-queue.js';

test('a fila executa salvamentos na ordem em que foram solicitados', async () => {
  const queue = createSerializedQueue();
  const order = [];
  let releaseFirst;
  const first = queue(async () => {
    order.push('início 1');
    await new Promise(resolve => { releaseFirst = resolve; });
    order.push('fim 1');
  });
  const second = queue(async () => { order.push('2'); });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(order, ['início 1']);
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(order, ['início 1', 'fim 1', '2']);
});

test('uma falha não impede que o próximo salvamento seja executado', async () => {
  const queue = createSerializedQueue();
  let saved = false;
  await assert.rejects(() => queue(async () => { throw new Error('falha simulada'); }), /falha simulada/);
  await queue(async () => { saved = true; });
  assert.equal(saved, true);
});

test('a fila rejeita operações que não são funções', async () => {
  const queue = createSerializedQueue();
  await assert.rejects(() => queue(null), /precisa ser uma função/);
});
