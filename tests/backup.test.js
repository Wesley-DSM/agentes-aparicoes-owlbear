import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreBackup, validateBackup, MAX_BACKUP_FILE_BYTES } from '../src/backup.js';

const backup = (characters = [], folders = []) => ({
  format: 'aa-fichas-backup',
  version: 1,
  characters,
  folders
});

test('o limite do arquivo de backup é definido e inferior a 100 MB', () => {
  assert.equal(MAX_BACKUP_FILE_BYTES, 80 * 1024 * 1024);
});

test('backup válido vazio é aceito', () => {
  assert.doesNotThrow(() => validateBackup(backup()));
});

test('backup com formato ou estrutura incompatível é rejeitado', () => {
  assert.throws(() => validateBackup({ ...backup(), version: 99 }), /compatível/);
  assert.throws(() => validateBackup({ ...backup(), characters: {} }), /incompleto/);
});

test('restauração rejeita identificadores duplicados', async () => {
  const duplicateFolders = backup([], [
    { id: 'folder-1', name: 'A' },
    { id: 'folder-1', name: 'B' }
  ]);
  await assert.rejects(() => restoreBackup(duplicateFolders), /pastas duplicadas/);

  const duplicateCharacters = backup([
    { id: 'character-1', name: 'A' },
    { id: 'character-1', name: 'B' }
  ]);
  await assert.rejects(() => restoreBackup(duplicateCharacters), /personagens duplicados/);
});

test('restauração rejeita estruturas de ficha e etiquetas inválidas', async () => {
  await assert.rejects(() => restoreBackup(backup([
    { id: 'character-1', name: 'A', sheetData: [] }
  ])), /dados de uma ficha estão inválidos/);
  await assert.rejects(() => restoreBackup(backup([
    { id: 'character-1', name: 'A', tags: ['válida', 42] }
  ])), /etiquetas.*inválidas/);
});

test('restauração rejeita imagens com formato não permitido', async () => {
  await assert.rejects(() => restoreBackup(backup([
    { id: 'character-1', name: 'A', coverDataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }
  ])), /imagens.*formato inválido|imagens.*compatível/i);
});

test('a restauração normaliza os campos da ficha antes de salvar', async () => {
  const restored = await restoreBackup(backup([
    { id: 'character-1', name: 'Agente', sheetData: { characterName: 'A'.repeat(150), history: 'B'.repeat(17000) } }
  ]));
  assert.equal(restored.characters[0].sheetData.characterName.length, 100);
  assert.equal(restored.characters[0].sheetData.history.length, 16000);
  assert.equal(restored.characters[0].sheetData.skills.length, 22);
});

test('a restauração limita coleções exageradas dentro das fichas', async () => {
  await assert.rejects(() => restoreBackup(backup([
    { id: 'character-1', name: 'Agente', sheetData: { inventory: Array(1001).fill({ name: 'Item' }) } }
  ])), /ultrapassa o limite de importação/);
});

test('a restauração aceita uma imagem raster em Data URL e preserva o MIME', async () => {
  const restored = await restoreBackup(backup([
    { id: 'character-1', name: 'Agente', coverDataUrl: 'data:image/png;base64,iVBORw0KGgo=' }
  ]));
  assert.equal(restored.characters[0].coverBlob.type, 'image/png');
  assert.equal(restored.characters[0].coverBlob.size, 8);
});


test('a restauração normaliza a rotação do retrato', async () => {
  const restored = await restoreBackup(backup([
    { id: 'character-rotation', name: 'Agente', coverRotation: 42.5 }
  ]));
  assert.equal(restored.characters[0].coverRotation, 42.5);
  const fallback = await restoreBackup(backup([
    { id: 'character-no-rotation', name: 'Agente', coverRotation: 999 }
  ]));
  assert.equal(fallback.characters[0].coverRotation, 180);
});


test('a restauração preserva Nome completo e fórmulas textuais de defesa', async () => {
  const restored = await restoreBackup(backup([
    {
      id: 'character-interop',
      name: 'Corvo',
      kind: 'threat',
      tags: ['NPC'],
      sheetData: {
        characterName: 'Corvo',
        fullName: 'Nome Civil Completo',
        inventory: [{ id: 'armor-1', category: 'armor', armorKind: 'armadura', equipped: true, evasionBase: '3 + Agilidade', protectionBase: 'Fortitude' }]
      }
    }
  ]));
  const character = restored.characters[0];
  assert.equal(character.kind, 'threat');
  assert.deepEqual(character.tags, ['NPC']);
  assert.equal(character.sheetData.fullName, 'Nome Civil Completo');
  assert.equal(character.sheetData.inventory.find(item => item.id === 'armor-1').evasionBase, '3 + Agilidade');
  assert.equal(character.sheetData.inventory.find(item => item.id === 'armor-1').protectionBase, 'Fortitude');
});
