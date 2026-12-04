import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDefaultSheet, renderSheetEditor } from '../src/sheet-editor.js';

const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

function render(character) {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor(character, container, 'character-tab');
  return container.innerHTML;
}

test('etiquetas de identidade não recebem mais a aparência de botão', () => {
  const sheet = createDefaultSheet('Teste');
  sheet.characterClass = 'Especialista';
  sheet.organization = 'Instituto';
  const output = render({ name: 'Teste', kind: 'agent', sheetData: sheet });
  assert.match(output, /class="identity-option-value"/);
  assert.doesNotMatch(output, /identity-option-value-tag/);
});

test('inventário não repete o tipo do equipamento ao lado do nome', () => {
  const sheet = createDefaultSheet('Teste');
  sheet.inventory.push({ id: 'sword', category: 'weapon', name: 'Espada longa', spaces: 2, equipped: true });
  const output = render({ name: 'Teste', kind: 'agent', sheetData: sheet });
  assert.doesNotMatch(output, /equipment-category-label/);
  const equipmentHeader = output.match(/<header class="equipment-card-head">([\s\S]*?)<\/header>/)?.[1] || '';
  assert.ok(equipmentHeader.indexOf('equipment-name-field') < equipmentHeader.indexOf('equipment-drag-handle'));
  assert.ok(equipmentHeader.indexOf('equipment-drag-handle') < equipmentHeader.indexOf('equipment-collapse-toggle'));
});

test('alças de Poderes, Rituais, Parâmetros e Traumas ficam imediatamente antes da seta', () => {
  const sheet = createDefaultSheet('Teste');
  sheet.powers = [{ id: 'p1', name: 'Poder de teste', traits: 'Ação', description: 'Descrição' }];
  sheet.rituals = [{ id: 'r1', name: 'Ritual de teste', traits: 'Círculos: 1', description: 'Descrição' }];
  sheet.parameters = [{ id: 'pa1', name: 'Parâmetro teste', description: 'Descrição' }];
  sheet.traumas = [{ id: 't1', name: 'Trauma teste', description: 'Descrição' }];
  const output = render({ name: 'Teste', kind: 'agent', sheetData: sheet });
  const cards = [...output.matchAll(/<article class="sheet-entry-card[\s\S]*?<\/article>/g)].map(match => match[0]);
  assert.equal(cards.length, 4);
  for (const card of cards) {
    const nameIndex = card.indexOf('ability-title-render');
    const handleIndex = card.indexOf('data-sheet-drag-handle');
    const arrowIndex = card.indexOf('ability-expand-button');
    assert.ok(nameIndex >= 0 && handleIndex > nameIndex && arrowIndex > handleIndex, 'a ordem esperada é nome, alça e seta');
  }
});

test('seletor possui o botão ao lado da busca para ocultar e exibir descrições completas', () => {
  assert.match(html, /class="content-picker-toolbar"[\s\S]*?id="content-picker-search"[\s\S]*?id="content-picker-descriptions-toggle"/);
  assert.match(app, /contentPickerDescriptionsVisible/);
  assert.match(app, /content-picker-descriptions-toggle/);
  assert.match(app, /const preview = descriptionsVisible \? contentPickerPreview\(kind, item\) : ''/);
  assert.doesNotMatch(app, /preview\.slice\(0,\s*220\)/);
});

test('moldura vermelha dos metadados está limitada ao seletor de conteúdo pronto', () => {
  assert.match(css, /#content-picker-modal \.content-meta-badge/);
  assert.doesNotMatch(css, /#sheet-workspace \.identity-option-value-tag/);
  assert.match(css, /\.content-manager-item-meta \.content-meta-badge \{[^}]*border: 0/);
});
