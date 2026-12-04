import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isOwlbearSheetJson,
  owlBearPayloadToLibraryCharacter,
  parseOwlbearStandaloneHtml
} from '../src/interoperability.js';

const payload = {
  format: 'agentes-aparicoes-sheet',
  formatVersion: 3,
  exportedFrom: 'owlbear-extension',
  sheet: {
    characterName: 'Corvo',
    fullName: 'Nome Civil Completo',
    characterKind: 'threat',
    characterClass: 'Monstruoso',
    organization: 'Paralink',
    occupation: 'Investigador',
    exchangeTags: ['Campanha A', 'NPC'],
    powers: [],
    rituals: [],
    inventory: [{ id: 'armor-1', category: 'armor', armorKind: 'armadura', equipped: true, evasionBase: '3 + Agilidade', protectionBase: 'Fortitude' }]
  }
};

test('detects direct Owlbear JSON payloads', () => {
  assert.equal(isOwlbearSheetJson(payload), true);
  assert.equal(isOwlbearSheetJson({ format: 'other', sheet: {} }), false);
});

test('reads the embedded application/json data from Owlbear standalone HTML without executing it', () => {
  const html = `<!doctype html><html><body><script id="aa-sheet-data" type="application/json">${JSON.stringify(payload).replaceAll('<', '\\u003c')}</script></body></html>`;
  const parsed = parseOwlbearStandaloneHtml(html, 'Ficha-Corvo.html');
  assert.equal(parsed.formatVersion, 3);
  assert.equal(parsed.sheet.fullName, 'Nome Civil Completo');
  assert.equal(parseOwlbearStandaloneHtml('{"format":"x"}', 'Ficha.json'), null);
  assert.throws(() => parseOwlbearStandaloneHtml('<html>sem dados</html>', 'ruim.html'), /não contém dados/i);
});

test('maps Owlbear identity and tags into a library character while retaining the full sheet', () => {
  const character = owlBearPayloadToLibraryCharacter(payload, 'character-1', 12345);
  assert.equal(character.id, 'character-1');
  assert.equal(character.name, 'Corvo');
  assert.equal(character.kind, 'threat');
  assert.equal(character.role, 'Monstruoso');
  assert.equal(character.organization, 'Paralink');
  assert.deepEqual(character.tags, ['Campanha A', 'NPC']);
  assert.equal(character.sheetData.fullName, 'Nome Civil Completo');
  assert.equal(character.sheetData.inventory[0].evasionBase, '3 + Agilidade');
  assert.equal(character.createdAt, 12345);
  assert.equal(character.coverDataUrl, null);
});
