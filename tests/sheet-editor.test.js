import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDefenses,
  calculateInventoryCapacity,
  evaluateEquipmentFormula,
  createDefaultSheet,
  normalizeSheetData,
  readSheetEditor,
  renderSheetEditor,
  renderInventorySegments,
  updateHistoryPreview
} from '../src/sheet-editor.js';

test('a ficha inicial contém 22 perícias e os equipamentos padrão', () => {
  const sheet = createDefaultSheet('Agente Teste');
  assert.equal(sheet.characterName, 'Agente Teste');
  assert.equal(sheet.skills.length, 22);
  assert.deepEqual(sheet.inventory.map(item => item.defaultEquipmentKey), ['punch', 'no-armor']);
  assert.equal(sheet.resourceOneHurtAt, 5);
  assert.equal(sheet.resourceOneUnconscious, 10);
  assert.equal(sheet.resourceOneDeadAt, 20);
  assert.equal(sheet.resourceTwoStressedAt, 5);
  assert.equal(sheet.resourceTwoUnconscious, 10);
  assert.equal(sheet.resourceTwoInsaneAt, 20);
});

test('as defesas iniciais seguem Agilidade, Fortitude e Vontade', () => {
  const sheet = createDefaultSheet();
  assert.deepEqual(calculateDefenses(sheet), { evasion: 5, protection: 1, conviction: 1 });
});

test('as defesas consideram armadura, escudo, treinamento e opções ativas', () => {
  const sheet = createDefaultSheet();
  sheet.skills.find(skill => skill.id === 'agilidade').rank = 3;
  sheet.skills.find(skill => skill.id === 'fortitude').rank = 4;
  sheet.skills.find(skill => skill.id === 'vontade').rank = 5;
  sheet.inventory.find(item => item.defaultEquipmentKey === 'no-armor').equipped = false;
  sheet.inventory.find(item => item.defaultEquipmentKey === 'punch').defletir = 2;
  sheet.inventory.find(item => item.defaultEquipmentKey === 'punch').aparar = 1;
  sheet.inventory.push(
    { id: 'colete', category: 'armor', armorKind: 'armadura', equipped: true, evasionBase: 2, protectionBase: 2, activeEvasion: 1, activeProtection: 1 },
    { id: 'escudo', category: 'armor', armorKind: 'escudo', equipped: true, evasionBonus: 1, protectionBonus: 2, activeEvasion: 1, activeProtection: 2 }
  );
  sheet.defenseActive = true;
  sheet.defletirActive = true;
  sheet.apararActive = true;
  assert.deepEqual(calculateDefenses(sheet), { evasion: 10, protection: 12, conviction: 5 });
});

test('o modelo aceita campos antigos da ficha independente do Owlbear', () => {
  const sheet = normalizeSheetData({
    characterName: 'Importado',
    resourceOneCurrent: 6,
    resourceOneUnconsciousAt: 12,
    resourceOneHurtAt: 4,
    resourceOneDeadAt: 25,
    resourceTwoCurrent: 7,
    resourceTwoLosingMindAt: 15,
    resourceTwoStressedAt: 6,
    resourceTwoInsaneAt: 30,
    inventory: [
      { id: 'punch-old', category: 'weapon', name: 'Punho', equipped: true },
      { id: 'armor-old', category: 'armor', name: 'Sem Armadura' }
    ]
  });
  assert.equal(sheet.resourceOneNormal, 6);
  assert.equal(sheet.resourceOneUnconscious, 12);
  assert.equal(sheet.resourceTwoNormal, 7);
  assert.equal(sheet.resourceTwoUnconscious, 15);
  assert.equal(sheet.inventory.filter(item => item.defaultEquipmentKey === 'punch').length, 1);
  assert.equal(sheet.inventory.filter(item => item.defaultEquipmentKey === 'no-armor').length, 1);
  assert.equal(sheet.inventory.find(item => item.defaultEquipmentKey === 'no-armor').equipped, true);
});

test('limites de Ferimentos e Estresses permanecem em ordem crescente', () => {
  const sheet = normalizeSheetData({
    resourceOneHurtAt: 15,
    resourceOneUnconscious: 10,
    resourceOneDeadAt: 9,
    resourceTwoStressedAt: 12,
    resourceTwoUnconscious: 8,
    resourceTwoInsaneAt: 7
  });
  assert.ok(sheet.resourceOneHurtAt < sheet.resourceOneUnconscious);
  assert.ok(sheet.resourceOneUnconscious < sheet.resourceOneDeadAt);
  assert.ok(sheet.resourceTwoStressedAt < sheet.resourceTwoUnconscious);
  assert.ok(sheet.resourceTwoUnconscious < sheet.resourceTwoInsaneAt);
});

test('o editor renderiza as cinco abas e as 22 perícias', () => {
  const container = {
    innerHTML: '',
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  const character = { name: 'Ficha de Teste', kind: 'agent', sheetData: createDefaultSheet('Ficha de Teste') };
  renderSheetEditor(character, container, 'character-tab');
  assert.match(container.innerHTML, /Ficha/);
  assert.match(container.innerHTML, /Inventário/);
  assert.match(container.innerHTML, /Poderes/);
  assert.match(container.innerHTML, /role=\"tablist\"/);
  assert.match(container.innerHTML, /role=\"tab\" aria-selected=\"true\"/);
  assert.match(container.innerHTML, /role=\"tabpanel\" aria-labelledby=/);
  assert.match(container.innerHTML, /Rituais/);
  assert.match(container.innerHTML, /Perfil/);
  assert.equal((container.innerHTML.match(/data-skill-rank=/g) || []).length, 22);
  assert.match(container.innerHTML, /data-sheet-field="resourceOneHurtAt"/);
  assert.match(container.innerHTML, /data-sheet-field="resourceTwoInsaneAt"/);
});


test('a capacidade do inventário é calculada como quatro espaços mais Força', () => {
  const sheet = createDefaultSheet('Capacidade');
  assert.equal(calculateInventoryCapacity(sheet), 5);
  sheet.skills.find(skill => skill.id === 'forca').rank = 4;
  assert.equal(calculateInventoryCapacity(sheet), 8);
  const normalized = normalizeSheetData({ inventorySpaces: 99, skills: [{ id: 'forca', rank: 3 }] });
  assert.equal(normalized.inventorySpaces, 7);
});

test('o editor apresenta perícias em algarismos romanos e com a divisão solicitada', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = { name: 'Agente Teste', kind: 'agent', sheetData: createDefaultSheet('Agente Teste') };
  character.sheetData.skills.find(skill => skill.id === 'forca').rank = 4;
  renderSheetEditor(character, container, 'character-tab');
  assert.match(container.innerHTML, /class="skill-top-groups"/);
  assert.match(container.innerHTML, /class="skill-group skill-group-specialties"/);
  assert.match(container.innerHTML, />IV<\/option>/);
  assert.doesNotMatch(container.innerHTML, /data-sheet-field="inventorySpaces"/);
  assert.match(container.innerHTML, /0 \/ 8 espaços/);
});

test('Ferimentos e Estresses editam os limites em diálogos ligados ao nome da barra', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = { name: 'Agente Teste', kind: 'agent', sheetData: createDefaultSheet('Agente Teste') };
  renderSheetEditor(character, container, 'character-tab');
  assert.match(container.innerHTML, /data-resource-settings="resourceOne"/);
  assert.match(container.innerHTML, /data-resource-settings="resourceTwo"/);
  assert.match(container.innerHTML, /id="resourceOne-settings"/);
  assert.match(container.innerHTML, /data-sheet-field="resourceOneChronic"/);
  assert.match(container.innerHTML, /data-sheet-field="resourceOneDeadAt"/);
  assert.match(container.innerHTML, /data-sheet-field="resourceTwoInsaneAt"/);
  assert.match(container.innerHTML, /data-resource-step="resourceOne"/);
});

test('itens do inventário exibem valores e abrem edição direta por clique, além de excluir', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = { name: 'Agente Teste', kind: 'agent', sheetData: createDefaultSheet('Agente Teste') };
  renderSheetEditor(character, container, 'inventory-tab');
  assert.match(container.innerHTML, /data-equipment-edit="name"/);
  assert.match(container.innerHTML, /data-equipment-edit="damage"/);
  assert.match(container.innerHTML, /data-equipment-field="name"[^>]*hidden/);
  assert.match(container.innerHTML, /data-equipment-quick-toggle="equipped"/);
  assert.match(container.innerHTML, /data-remove-equipment="default-punch"/);
  assert.doesNotMatch(container.innerHTML, /equipment-detail-group|Reação ativa/);
  assert.doesNotMatch(container.innerHTML, /equipment-category-label/);
  assert.match(container.innerHTML, /data-equipment-collapse/);
  const equipmentHeader = container.innerHTML.match(/<header class="equipment-card-head">([\s\S]*?)<\/header>/)?.[1] || '';
  assert.ok(equipmentHeader.indexOf('equipment-name-field') < equipmentHeader.indexOf('equipment-drag-handle'));
  assert.ok(equipmentHeader.indexOf('equipment-drag-handle') < equipmentHeader.indexOf('equipment-collapse-toggle'));
  assert.match(container.innerHTML, /class="equipment-meta-row"/);
  assert.match(container.innerHTML, /data-add-equipment="weapon"/);
  assert.match(container.innerHTML, /data-add-equipment="armor"/);
  assert.match(container.innerHTML, /data-add-equipment="supply"/);
});

test('equipamentos recolhidos escondem os detalhes e bloqueiam a edição do nome', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Agente Teste');
  sheet.inventory[0].detailsCollapsed = true;
  renderSheetEditor({ name: 'Agente Teste', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /data-details-collapsed="true"/);
  assert.match(container.innerHTML, /data-equipment-collapse aria-expanded="false"/);
  assert.match(container.innerHTML, /data-equipment-edit="name"[^>]*disabled aria-disabled="true"/);
  assert.match(container.innerHTML, /class="equipment-card-body" hidden/);
});

test('a aba Ficha usa três colunas iguais e separa Nome completo de Identificação', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = { name: 'Agente Vesper', kind: 'agent', sheetData: { ...createDefaultSheet('Vesper'), fullName: 'Nome Civil Vesper' } };
  renderSheetEditor(character, container, 'character-tab');
  assert.match(container.innerHTML, /class="sheet-character-grid"/);
  assert.equal((container.innerHTML.match(/class="sheet-character-column/g) || []).length, 3);
  assert.match(container.innerHTML, /Nome completo/);
  assert.match(container.innerHTML, /Identificação/);
  assert.match(container.innerHTML, /data-sheet-field="fullName"/);
  assert.match(container.innerHTML, /data-sheet-field="characterName"/);
  assert.match(container.innerHTML, /data-identity-edit="fullName"/);
  assert.match(container.innerHTML, /data-identity-editor="fullName"[^>]*hidden/);
  assert.doesNotMatch(container.innerHTML, /<h2>Ferimentos e Estresses<\/h2>/);
  assert.doesNotMatch(container.innerHTML, /class="sheet-avatar"/);
});

test('Resistências e Equipamentos empilham as perícias e Especialidades mantêm duas colunas', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Agente Teste', kind: 'agent', sheetData: createDefaultSheet() }, container, 'character-tab');
  assert.match(container.innerHTML, /skill-group-resistances/);
  assert.match(container.innerHTML, /skill-group-equipment/);
  assert.match(container.innerHTML, /skill-grid single-skill-column/);
  assert.match(container.innerHTML, /skill-grid specialty-grid/);
});

test('Especialidades seguem ordem alfabética de cima para baixo, coluna por coluna', async () => {
  const sheet = createDefaultSheet('Ordem alfabética');
  const specialtyNames = sheet.skills.filter(skill => skill.group === 'Especialidades').map(skill => skill.name);
  assert.deepEqual(specialtyNames, [...specialtyNames].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })));
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.skill-group-specialties \.skill-grid,[\s\S]*?grid-auto-flow:\s*column/);
  assert.match(css, /#sheet-workspace \.skill-group-specialties \.skill-grid,[\s\S]*?grid-template-rows:\s*repeat\(8, minmax\(0, 1fr\)\)/);
});

test('as barras atingem 100% no segundo marco, sem alterar o limite terminal', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Recursos');
  sheet.resourceOneNormal = 12;
  sheet.resourceTwoNormal = 14;
  renderSheetEditor({ name: 'Recursos', kind: 'agent', sheetData: sheet }, container, 'character-tab');
  assert.match(container.innerHTML, /data-resource-progress="resourceOne" style="width:100%"/);
  assert.match(container.innerHTML, /data-resource-progress="resourceTwo" style="width:100%"/);
  assert.match(container.innerHTML, /<small>\/ 20<\/small>/);
  assert.match(container.innerHTML, /class="resource-threshold-row"/);
});

test('Defesas ativas, Defletir e Aparar são botões de alternância', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Agente Teste', kind: 'agent', sheetData: createDefaultSheet() }, container, 'character-tab');
  assert.match(container.innerHTML, /data-sheet-toggle="defenseActive"/);
  assert.match(container.innerHTML, /data-sheet-toggle="defletirActive"/);
  assert.match(container.innerHTML, /data-sheet-toggle="apararActive"/);
  assert.doesNotMatch(container.innerHTML, /type="checkbox" data-sheet-field="(?:defenseActive|defletirActive|apararActive)"/);
});

test('Poderes e Rituais oferecem alternância independente entre duas e três colunas', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = { name: 'Grades', kind: 'agent', sheetData: createDefaultSheet('Grades') };
  renderSheetEditor(character, container, 'powers-tab');
  assert.match(container.innerHTML, /data-entry-grid-toggle="powers" data-columns="2"/);
  assert.match(container.innerHTML, /data-entry-list="powers" data-entry-columns="2" style="--entry-columns:2"/);
  assert.match(container.innerHTML, /data-entry-grid-toggle="rituals" data-columns="2"/);
  assert.ok(container.innerHTML.indexOf('data-entry-grid-toggle="powers"') < container.innerHTML.indexOf('data-add-entry="powers"'));
});

test('a preferência de três colunas é recuperada ao renderizar a aba correspondente', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([['aa-fichas:entry-grid:powers', '3'], ['aa-fichas:entry-grid:rituals', '2']]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => values.get(key) ?? null } });
  try {
    const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
    renderSheetEditor({ name: 'Preferência', kind: 'agent', sheetData: createDefaultSheet() }, container, 'powers-tab');
    assert.match(container.innerHTML, /data-entry-grid-toggle="powers" data-columns="3"[^>]*aria-pressed="true"/);
    assert.match(container.innerHTML, /data-entry-list="powers" data-entry-columns="3" style="--entry-columns:3"/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('Poderes e Rituais exibem Markdown e traços como etiquetas, com edição direta por clique', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Agente Teste');
  sheet.powers = [{ id: 'power-1', name: '**Poder forte**', traits: 'Ação, [Sobrenatural]; Visual', description: 'Texto **importante**, *ênfase*, `código` e [[marcador]].\n\n- Primeiro\n- Segundo' }];
  sheet.rituals = [{ id: 'ritual-1', name: 'Ritual de teste', traits: 'Concentração; Ocultismo', description: 'Descrição do ritual.' }];
  renderSheetEditor({ name: 'Agente Teste', kind: 'agent', sheetData: sheet }, container, 'powers-tab');
  assert.match(container.innerHTML, /<strong>Poder forte<\/strong>/);
  assert.match(container.innerHTML, /ability-trait/);
  assert.match(container.innerHTML, /<em>ênfase<\/em>/);
  assert.match(container.innerHTML, /<code>código<\/code>/);
  assert.match(container.innerHTML, /Primeiro/);
  assert.match(container.innerHTML, /data-entry-expand="power-1"/);
  assert.match(container.innerHTML, /data-entry-inline-trigger="name"/);
  assert.match(container.innerHTML, /data-entry-inline-trigger="traits"/);
  assert.match(container.innerHTML, /data-entry-inline-trigger="description"/);
  assert.match(container.innerHTML, /data-entry-expanded="true"/);
  assert.match(container.innerHTML, /data-inline-entry-editor="description"/);
  assert.doesNotMatch(container.innerHTML, /data-entry-edit/);
  assert.doesNotMatch(container.innerHTML, /data-entry-done/);
});

test('equipamentos sempre começam em modo de visualização e cada informação pode ser editada por clique', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Agente Teste');
  sheet.inventory[0].detailsCollapsed = true;
  renderSheetEditor({ name: 'Agente Teste', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /data-equipment-edit="name"[\s\S]*?Punho/);
  assert.match(container.innerHTML, /data-equipment-edit="spaces"/);
  assert.match(container.innerHTML, /data-equipment-edit="skill"/);
  assert.match(container.innerHTML, /data-equipment-edit="damage"/);
  assert.match(container.innerHTML, /data-equipment-edit="description"/);
  assert.doesNotMatch(container.innerHTML, /data-toggle-equipment/);
  assert.doesNotMatch(container.innerHTML, /data-equipment-name-display/);
});

test('Identidade apresenta imagem e campos no formato Opção: Texto', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = {
    name: 'Agente Vesper',
    kind: 'agent',
    coverBlob: new Blob(['imagem-falsa'], { type: 'image/png' }),
    coverPosition: { x: 25, y: 75 },
    coverZoom: 2,
    coverRotation: 10,
    coverShape: 'circle',
    sheetData: { ...createDefaultSheet('Vesper'), fullName: 'Vesper Silva', characterClass: 'Especialista' }
  };
  renderSheetEditor(character, container, 'character-tab');
  assert.match(container.innerHTML, /identity-id-card/);
  assert.match(container.innerHTML, /identity-portrait-trigger" data-sheet-basic/);
  assert.match(container.innerHTML, /identity-portrait-image" src=/);
  assert.match(container.innerHTML, /object-position:50% 50%;--cover-zoom:2/);
  assert.match(container.innerHTML, /--cover-offset-x:25%;--cover-offset-y:-25%/);
  assert.match(container.innerHTML, /--cover-rotation:10deg/);
  assert.doesNotMatch(container.innerHTML, /identity-portrait-circle/);
  assert.match(container.innerHTML, /identity-option-label">Nome completo:<\/span>/);
  assert.match(container.innerHTML, /identity-option-label">Identificação:<\/span>/);
  assert.match(container.innerHTML, /identity-option-label">Classe:<\/span>/);
});

test('Evolução exibe valor percentual e barra segmentada em dez marcos', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Agente Evoluído');
  sheet.evolution = 35;
  renderSheetEditor({ name: 'Agente Evoluído', kind: 'agent', sheetData: sheet }, container, 'character-tab');
  assert.match(container.innerHTML, /Evolução:<\/span><span class="identity-option-value" data-identity-display>35%/);
  assert.match(container.innerHTML, /class="evolution-meter" data-evolution-meter role="img" aria-label="Evolução 35%"/);
  assert.equal((container.innerHTML.match(/class="evolution-segment"/g) || []).length, 10);
  assert.match(container.innerHTML, /--segment-fill:50%/);
});

test('Parâmetros e Traumas têm edição direta sem campos de traços e nomes padrão próprios', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Agente Teste');
  sheet.parameters = [{ id: 'parameter-1', name: '', description: 'Texto do parâmetro.' }];
  sheet.traumas = [{ id: 'trauma-1', name: '', description: 'Texto do trauma.' }];
  renderSheetEditor({ name: 'Agente Teste', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  assert.match(container.innerHTML, /Novo Parâmetro/);
  assert.match(container.innerHTML, /Novo Trauma/);
  assert.match(container.innerHTML, /data-entry-kind="parameters"/);
  assert.match(container.innerHTML, /data-entry-kind="traumas"/);
  assert.match(container.innerHTML, /data-entry-inline-trigger="name"/);
  assert.match(container.innerHTML, /data-entry-inline-trigger="description"/);
  assert.doesNotMatch(container.innerHTML, /data-entry-inline-trigger="traits"/);
  assert.doesNotMatch(container.innerHTML, /data-entry-field="traits"/);
});

test('a ficha mantém as três colunas esticadas até a mesma altura no desktop', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.sheet-character-grid\s*\{\s*align-items:\s*stretch/);
  assert.match(css, /#sheet-workspace \.identity-column > \.identity-panel,[\s\S]*?#sheet-workspace \.skills-column > \.skills-sheet-panel\s*\{[\s\S]*?height:\s*100%/);
  assert.match(css, /#sheet-workspace \.resources-column\s*\{\s*align-content:\s*space-between/);
});

test('os valores das defesas usam escala tipográfica ampliada e rótulo no topo', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.defense-values strong\s*\{\s*align-self:\s*center;\s*font-size:\s*clamp\(36px,\s*3\.1vw,\s*45px\)/);
  assert.match(css, /\.defense-values span\s*\{\s*align-self:\s*start/);
});

test('retratos rotacionados usam a mesma escala de cobertura do recorte', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/cover-crop.js', import.meta.url), 'utf8');
  assert.match(source, /Math\.abs\(Math\.cos\(radians\)\) \+ Math\.abs\(Math\.sin\(radians\)\)/);
  assert.match(source, /--cover-rotation-scale/);
  assert.match(source, /--cover-offset-x/);
  assert.match(source, /--cover-offset-y/);
});

test('personagens com retrato padrão também exibem sua ilustração no cartão de identidade', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const character = { name: 'Helena Duarte', kind: 'agent', portraitKey: 'helena', sheetData: createDefaultSheet('Helena Duarte') };
  renderSheetEditor(character, container, 'character-tab');
  assert.match(container.innerHTML, /class="identity-portrait-svg"/);
  assert.match(container.innerHTML, /aria-label="Ilustração de Helena Duarte"/);
});


test('layout desktop mantém as três colunas na mesma área útil, sem rolagem da Ficha', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace #character-tab\.active\s*\{\s*overflow:\s*hidden/);
  assert.match(css, /#sheet-workspace #character-tab \.sheet-character-grid\s*\{[\s\S]*?height:\s*100%[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /#sheet-workspace #character-tab \.sheet-character-column\s*\{[\s\S]*?height:\s*100%[\s\S]*?overflow:\s*hidden/);
  assert.match(css, /#sheet-workspace \.identity-portrait-frame\s*\{[\s\S]*?clamp\(176px,\s*24vh,\s*216px\)/);
});

test('barras de Ferimentos e Estresses preservam largura integral e reduzem apenas a altura', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.resources-column \.resource-progress\s*\{[\s\S]*?width:\s*100%[\s\S]*?height:\s*36px/);
  assert.match(css, /#sheet-workspace \.resources-column \.resource-stepper button\s*\{[\s\S]*?width:\s*25px[\s\S]*?height:\s*25px/);
  assert.match(css, /#sheet-workspace \.defense-panel\s*\{[\s\S]*?flex:\s*1 1 auto[\s\S]*?overflow:\s*hidden/);
  assert.match(css, /#sheet-workspace \.defense-panel \.defense-options\s*\{[\s\S]*?margin-top:\s*16px[\s\S]*?padding-top:\s*13px/);
});

test('Perícias ocupam o painel com nomes legíveis e seletores quadrados', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.skill-group-specialties \.skill-grid\s*\{[\s\S]*?grid-template-rows:\s*repeat\(8,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /#sheet-workspace \.skill-row\s*\{[\s\S]*?font-size:\s*12px/);
  assert.match(css, /#sheet-workspace \.skill-row select\s*\{[\s\S]*?width:\s*36px[\s\S]*?height:\s*36px/);
});

test('Inventário mantém três colunas, resumo central e cartões sem linhas pontilhadas', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.equipment-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /#sheet-workspace \.inventory-summary\s*\{[\s\S]*?margin:\s*0 auto/);
  assert.match(css, /#sheet-workspace \.equipment-card\s*\{[\s\S]*?border:\s*0/);
  assert.doesNotMatch(css.slice(css.indexOf('/* Inventário: resumo centralizado'), css.length), /border(?:-top|-bottom|-left|-right)?:\s*[^;]*dotted|border(?:-top|-bottom|-left|-right)?:\s*[^;]*dashed/);
});


test('fórmulas de Evasão e Proteção base aceitam soma com perícias', () => {
  const sheet = createDefaultSheet('Fórmula');
  sheet.skills.find(skill => skill.id === 'agilidade').rank = 3;
  sheet.skills.find(skill => skill.id === 'fortitude').rank = 4;
  sheet.skills.find(skill => skill.id === 'forca').rank = 2;
  sheet.inventory.find(item => item.defaultEquipmentKey === 'no-armor').equipped = false;
  sheet.inventory.push({
    id: 'armadura-formula', category: 'armor', armorKind: 'armadura', equipped: true,
    evasionBase: '3 + Força', protectionBase: '2 + Fortitude'
  });
  assert.equal(evaluateEquipmentFormula('3 + Força', sheet), 5);
  assert.equal(evaluateEquipmentFormula('2 + Fortitude', sheet), 6);
  assert.deepEqual(calculateDefenses(sheet), { evasion: 5, protection: 6, conviction: 1 });
});

test('campos de inventário apresentam rótulo e valor juntos e preservam a edição inline', () => {
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  const sheet = createDefaultSheet('Inventário compacto');
  sheet.inventory[0].damage = '3 + Força';
  renderSheetEditor({ name: 'Inventário compacto', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /equipment-data-phrase/);
  assert.match(container.innerHTML, /equipment-data-label-inline/);
  assert.match(container.innerHTML, /data-equipment-format="spaces"/);
  assert.match(container.innerHTML, /3 \+ Força/);
  assert.match(container.innerHTML, /class="equipment-edit-row" hidden/);
  assert.match(container.innerHTML, /data-equipment-edit="skill" data-equipment-format="value"/);
});


test('equipamentos antigos sem Evasão base preservam o valor legado calculado', () => {
  const sheet = normalizeSheetData({
    equipmentDefaultsInitialized: true,
    inventory: [{ id: 'armor-legacy', category: 'armor', armorKind: 'armadura', name: 'Colete antigo', equipped: true, evasionBonus: 2, protectionBonus: 3 }]
  });
  const armor = sheet.inventory.find(item => item.id === 'armor-legacy');
  assert.equal(armor.evasionBase, '6');
  assert.equal(armor.protectionBase, '3');
});

test('campos do inventário não exibem lápis e mantêm os rótulos junto aos valores', () => {
  const sheet = createDefaultSheet('Inventário sem ícones');
  const weapon = sheet.inventory.find(item => item.category === 'weapon');
  weapon.damage = '3 + Força';
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Inventário sem ícones', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.doesNotMatch(container.innerHTML, /equipment-edit-mark/);
  assert.match(container.innerHTML, /equipment-fields equipment-weapon-fields three/);
  assert.match(container.innerHTML, /equipment-fields equipment-armor-fields three/);
  assert.match(container.innerHTML, /<span class="equipment-data-label-inline">Dano<\/span>/);
});


test('o número dentro das barras soma valores normais e crônicos', () => {
  const sheet = createDefaultSheet('Recursos');
  sheet.resourceOneNormal = 4;
  sheet.resourceOneChronic = 2;
  sheet.resourceTwoNormal = 5;
  sheet.resourceTwoChronic = 3;
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Recursos', kind: 'agent', sheetData: sheet }, container, 'character-tab');
  assert.match(container.innerHTML, /data-resource-current="resourceOne"[^>]*>6<\/output>/);
  assert.match(container.innerHTML, /data-resource-current="resourceTwo"[^>]*>8<\/output>/);
  assert.match(container.innerHTML, /data-resource-normal="resourceTwo" value="5"/);
});

test('a leitura preserva os pontos normais ao alterar os valores crônicos', () => {
  const base = createDefaultSheet('Recursos');
  base.resourceOneNormal = 4;
  base.resourceOneChronic = 2;
  base.resourceTwoNormal = 5;
  base.resourceTwoChronic = 3;
  const inputs = [
    { dataset: { sheetField: 'resourceOneChronic' }, type: 'number', value: '4', min: '0', max: '9999' },
    { dataset: { sheetField: 'resourceTwoChronic' }, type: 'number', value: '6', min: '0', max: '9999' }
  ];
  const normalFields = {
    resourceOne: { value: '4' },
    resourceTwo: { value: '5' }
  };
  const container = {
    querySelectorAll(selector) { return selector === '[data-sheet-field]' ? inputs : []; },
    querySelector(selector) {
      const match = selector.match(/data-resource-normal="(resourceOne|resourceTwo)"/);
      return match ? normalFields[match[1]] : null;
    }
  };
  const result = readSheetEditor(container, base);
  assert.equal(result.resourceOneNormal, 4);
  assert.equal(result.resourceOneChronic, 4);
  assert.equal(result.resourceTwoNormal, 5);
  assert.equal(result.resourceTwoChronic, 6);
});

test('a lista de Especialidades não recebe linha divisória superior', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.skill-group-specialties\s*\{[^}]*border-top:\s*0/);
});

test('os campos de inventário editam apenas o valor, sem repetir o título', () => {
  const sheet = createDefaultSheet('Edição limpa');
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Edição limpa', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.doesNotMatch(container.innerHTML, /equipment-edit-label/);
  assert.match(container.innerHTML, /class="equipment-edit-row" hidden><input/);
});

test('a barra do inventário é segmentada e mantém a largura pelo contêiner', async () => {
  const { readFile } = await import('node:fs/promises');
  const sheet = createDefaultSheet('Inventário segmentado');
  sheet.skills.find(skill => skill.id === 'forca').rank = 3;
  sheet.inventory.push({ id: 'supplies', category: 'supply', name: 'Suprimentos', spaces: 2, usesEnabled: false, uses: '' });
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Inventário segmentado', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /class="inventory-capacity-segments" data-inventory-progress style="--inventory-capacity:7"/);
  assert.equal((container.innerHTML.match(/class="inventory-capacity-segment(?: is-filled)?"/g) || []).length, 7);
  assert.match(renderInventorySegments(8, 5), /is-filled is-overflow/);
  assert.equal((renderInventorySegments(8, 5).match(/is-overflow/g) || []).length, 3);
  assert.equal((renderInventorySegments(8, 5).match(/is-filled/g) || []).length, 8);
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#sheet-workspace \.inventory-capacity-segments\s*\{[^}]*width:\s*100%/);
  assert.match(css, /grid-template-columns:\s*repeat\(var\(--inventory-capacity,\s*5\),\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.inventory-capacity-segment\.is-overflow\.is-filled\s*\{[^}]*background:\s*#f4f1ef/);
});

test('a barra cresce com um segmento branco para cada espaço acima da capacidade', () => {
  const sheet = createDefaultSheet('Excesso de carga');
  sheet.inventory.push({ id: 'overload', category: 'supply', name: 'Carga extra', spaces: 8, usesEnabled: false, uses: '' });
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Excesso de carga', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /data-inventory-progress style="--inventory-capacity:8"/);
  assert.equal((container.innerHTML.match(/class="inventory-capacity-segment is-filled is-overflow"/g) || []).length, 3);
  assert.match(container.innerHTML, /8 espaços usados de 5 disponíveis/);
});

test('Controlar usos fica abaixo de Equipado e revela Usos restantes na coluna de Espaços', () => {
  const sheet = createDefaultSheet('Suprimentos');
  sheet.inventory.push({ id: 'kit', category: 'supply', name: 'Kit médico', spaces: 1, equipped: true, usesEnabled: true, uses: '3', description: '' });
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Suprimentos', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  const cardStart = container.innerHTML.indexOf('data-equipment-card="kit"');
  const cardEnd = container.innerHTML.indexOf('</article>', cardStart);
  const card = container.innerHTML.slice(cardStart, cardEnd);
  const positions = [
    card.indexOf('equipment-data-spaces'),
    card.indexOf('data-equipment-quick-toggle="equipped"'),
    card.indexOf('equipment-data-uses'),
    card.indexOf('data-equipment-quick-toggle="usesEnabled"')
  ];
  assert.ok(positions.every(position => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a,b) => a-b));
  assert.match(card, /data-equipment-format="uses"/);
  assert.match(card, /3 usos/);
});

test('armaduras e escudos mostram apenas o valor do Tipo', () => {
  const sheet = createDefaultSheet('Tipo sem título');
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Tipo sem título', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /data-equipment-edit="armorKind" data-equipment-format="value"/);
  assert.match(container.innerHTML, /<strong data-equipment-display-text>Armadura<\/strong>/);
  assert.doesNotMatch(container.innerHTML, /<span class="equipment-data-label-inline">Tipo<\/span>/);
});

test('o cartão de identidade fixa o espaçamento dos dados e reserva o espaço flexível ao retrato', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const desktopRules = css.slice(css.lastIndexOf('/* v0.3.11:'));
  assert.match(desktopRules, /\.identity-id-card\s*\{[^}]*flex:\s*1 1 0/);
  assert.match(desktopRules, /\.identity-id-card\s*\{[^}]*container-type:\s*size/);
  assert.match(desktopRules, /\.identity-portrait-frame\s*\{[^}]*width:\s*min\(100cqw, 100cqh\)[^}]*height:\s*min\(100cqw, 100cqh\)[^}]*aspect-ratio:\s*1 \/ 1/);
  assert.match(desktopRules, /\.identity-field-stack\s*\{[^}]*flex:\s*0 0 auto[^}]*justify-content:\s*flex-start[^}]*gap:\s*2px/);
});

test('a identidade em tablets centraliza o retrato sem reservar uma coluna estreita para ele', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(min-width: 681px\) and \(max-width: 899px\)\s*\{[^}]*\.identity-id-card\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)[^}]*justify-items:\s*center/);
  assert.match(css, /@media \(min-width: 681px\) and \(max-width: 899px\)[\s\S]*?\.identity-field-stack\s*\{[^}]*gap:\s*2px/);
});

test('todos os botões de remoção da ficha usam o mesmo SVG de lixeira', () => {
  const sheet = createDefaultSheet('Lixeiras');
  sheet.powers = [{ id: 'power-trash', name: 'Poder', description: '', traits: '' }];
  sheet.parameters = [{ id: 'parameter-trash', name: 'Parâmetro', description: '' }];
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Lixeiras', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  assert.equal((container.innerHTML.match(/class="remove-entry-icon"/g) || []).length, 4);
  assert.doesNotMatch(container.innerHTML, /class="remove-entry"[^>]*>×<\/button>/);
});

test('o cartão de História mostra Markdown e mantém o editor separado para edição direta', () => {
  const sheet = createDefaultSheet('História');
  sheet.history = [
    '# A origem',
    'Texto **forte**, *ênfase*, ~~riscado~~, `código`, [[Traço]] e [site](https://example.com).',
    '',
    '- Primeiro item',
    '- Segundo item',
    '',
    '1. Primeiro passo',
    '2. Segundo passo',
    '',
    '> Uma citação',
    '',
    '---',
    '',
    '| Campo | Valor |',
    '| --- | ---: |',
    '| Medo | Alto |',
    '',
    '```js',
    'const segredo = true;',
    '```'
  ].join('\n');
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'História', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  const html = container.innerHTML;
  assert.match(html, /class="history-render-trigger" data-history-trigger role="button"/);
  assert.match(html, /data-history-preview><h1>A origem<\/h1>/);
  assert.match(html, /<strong>forte<\/strong>/);
  assert.match(html, /<em>ênfase<\/em>/);
  assert.match(html, /<del>riscado<\/del>/);
  assert.match(html, /<code>código<\/code>/);
  assert.match(html, /class="ability-trait markdown-inline-trait">Traço<\/span>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<ul><li>Primeiro item<\/li><li>Segundo item<\/li><\/ul>/);
  assert.match(html, /<ol><li>Primeiro passo<\/li><li>Segundo passo<\/li><\/ol>/);
  assert.match(html, /<blockquote>Uma citação<\/blockquote>/);
  assert.match(html, /<hr>/);
  assert.match(html, /<table>/);
  assert.match(html, /<pre><code class="language-js">const segredo = true;/);
  assert.match(html, /data-sheet-field="history" data-history-editor[^>]*hidden/);
});

test('Perfil renderiza Parâmetros e Traumas antes da História, em painéis separados', () => {
  const sheet = createDefaultSheet('Perfil em colunas');
  sheet.parameters = [{ id: 'p1', name: 'Parâmetro', description: 'Texto' }];
  sheet.traumas = [{ id: 't1', name: 'Trauma', description: 'Texto' }];
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Perfil em colunas', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  const grid = container.innerHTML.slice(container.innerHTML.indexOf('class="profile-grid"'));
  assert.ok(grid.indexOf('Parâmetros') < grid.indexOf('Traumas'));
  assert.ok(grid.indexOf('Traumas') < grid.indexOf('História'));
  assert.match(grid, /class="profile-side-sections"/);
  assert.match(grid, /class="sheet-panel history-panel"/);
});

test('Perfil divide a largura em um terço para Parâmetros/Traumas e dois terços para História', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const desktopRules = css.slice(css.lastIndexOf('/* v0.3.13:'));
  assert.match(desktopRules, /#profile-tab \.profile-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) minmax\(0, 2fr\)[^}]*grid-template-rows:\s*minmax\(0, 1fr\)/);
  assert.match(desktopRules, /\.profile-side-sections\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)[^}]*grid-template-rows:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /#sheet-workspace \.history-panel\s*\{[^}]*display:\s*flex[^}]*height:\s*100%/);
  assert.match(css, /#sheet-workspace \.history-render-trigger\s*\{[^}]*flex:\s*1 1 0/);
  assert.match(css, /#sheet-workspace \.history-textarea\s*\{[^}]*height:\s*100%[^}]*resize:\s*none/);
});


test('o painel Especialidades mantém espaço próprio e reduz linhas em janelas baixas', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const desktopRules = css.slice(css.lastIndexOf('/* v0.3.13:'));
  assert.match(desktopRules, /skill-group-specialties \.skill-grid\s*\{[^}]*grid-template-rows:\s*repeat\(8, minmax\(0, 1fr\)\)/);
  assert.match(desktopRules, /skill-group-specialties\s*\{[^}]*padding-top:\s*clamp/);
  assert.match(desktopRules, /skill-row select\s*\{[^}]*height:\s*clamp\(26px, 3\.8vh, 36px\)/);
});




test('Parâmetros ocupa a altura do próprio conteúdo e Traumas preenche o restante da coluna', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const rules = css.slice(css.lastIndexOf('/* v0.3.14:'));
  const sheet = createDefaultSheet('Perfil adaptável');
  sheet.parameters = [{ id: 'p1', name: 'Parâmetro', description: 'Uma frase curta.' }];
  sheet.traumas = [{ id: 't1', name: 'Trauma', description: 'Uma descrição mais longa.' }];
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Perfil adaptável', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  assert.match(container.innerHTML, /data-entry-section="parameters"/);
  assert.match(container.innerHTML, /data-entry-section="traumas"/);
  assert.match(rules, /grid-template-rows:\s*auto minmax\(0, 1fr\)/);
  assert.match(rules, /\[data-entry-section="parameters"\] \.sheet-entry-list \{[^}]*flex:\s*0 0 auto[^}]*overflow:\s*visible/);
  assert.match(rules, /\[data-entry-section="traumas"\] \.sheet-entry-list \{[^}]*flex:\s*1 1 0[^}]*overflow:\s*auto/);
});

test('botões de recolher usam seta SVG centralizada e rotação idêntica ao Inventário', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const rules = css.slice(css.lastIndexOf('/* v0.3.14:'));
  const sheet = createDefaultSheet('Setas');
  sheet.powers = [{ id: 'power-arrow', name: 'Poder', description: '' }];
  sheet.rituals = [{ id: 'ritual-arrow', name: 'Ritual', description: '' }];
  sheet.parameters = [{ id: 'parameter-arrow', name: 'Parâmetro', description: '' }];
  sheet.traumas = [{ id: 'trauma-arrow', name: 'Trauma', description: '' }];
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Setas', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  assert.equal((container.innerHTML.match(/class="ability-expand-button"/g) || []).length, 4);
  assert.equal((container.innerHTML.match(/class="ability-expand-button"[^>]*><svg viewBox="0 0 24 24"/g) || []).length, 4);
  assert.match(rules, /ability-expand-button \{[^}]*width:\s*28px[^}]*height:\s*28px[^}]*place-items:\s*center/);
  assert.match(rules, /ability-expand-button svg \{[^}]*transition:\s*transform \.15s ease/);
  assert.match(rules, /ability-expand-button\[aria-expanded="false"\] svg \{[^}]*rotate\(-90deg\)/);
});

test('seletores quadrados crescem em telas altas sem aumentar os intervalos da grade', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const rules = css.slice(css.lastIndexOf('/* v0.3.15:'));
  assert.match(rules, /skill-row select\[data-skill-rank\] \{[^}]*width:\s*var\(--skill-rank-size\)[^}]*height:\s*var\(--skill-rank-size\)[^}]*aspect-ratio:\s*1 \/ 1/);
  assert.match(rules, /--skill-rank-size:\s*clamp\(30px, min\(5\.2vh, 3\.6vw\), 56px\)/);
  assert.match(rules, /skill-top-groups \.skill-grid,[\s\S]*?skill-group-specialties \.skill-grid \{\s*row-gap:\s*3px/);
  assert.match(rules, /skill-group-specialties \{\s*margin-top:\s*4px;\s*padding-top:\s*4px/);
});

test('barra de Estresses usa azul acinzentado também no estado de alerta', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const rules = css.slice(css.lastIndexOf('/* v0.3.15:'));
  assert.match(rules, /resource-card\.stresses \.resource-progress > span \{\s*background:\s*linear-gradient\(90deg, #3b5c75, #6b8ca5\)/);
  assert.match(rules, /resource-card\.stresses\.past-warning-threshold \.resource-progress \{[^}]*rgba\(112, 158, 189, \.3\)/);
});

test('a visualização da História atualiza com segurança e não interpreta HTML arbitrário', () => {
  const preview = { innerHTML: '' };
  const panel = { querySelector(selector) { return selector === '[data-history-preview]' ? preview : null; } };
  updateHistoryPreview(panel, '# Título\n\n<script>alert(1)</script> **texto**');
  assert.match(preview.innerHTML, /<h1>Título<\/h1>/);
  assert.match(preview.innerHTML, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(preview.innerHTML, /<strong>texto<\/strong>/);
  assert.doesNotMatch(preview.innerHTML, /<script>/);
});


test('equipamentos com Aparar ou Defletir recebem +1 nas respectivas reações', () => {
  const sheet = createDefaultSheet();
  sheet.defletirActive = true;
  sheet.apararActive = true;
  const base = calculateDefenses(sheet);
  assert.equal(base.evasion, 6);
  assert.equal(base.protection, 2);
  const legacy = normalizeSheetData({
    inventory: [
      { id: 'legacy-weapon', category: 'weapon', name: 'Lâmina', equipped: true, description: 'Aparar\nDefletir', aparar: 0, defletir: 0 },
      { id: 'legacy-armor', category: 'armor', armorKind: 'armadura', name: 'Colete', equipped: true, evasionBase: '4', protectionBase: '0', traits: ['Aparar'], aparar: 0 }
    ]
  });
  const weapon = legacy.inventory.find(item => item.id === 'legacy-weapon');
  const armor = legacy.inventory.find(item => item.id === 'legacy-armor');
  assert.equal(weapon.aparar, 1);
  assert.equal(weapon.defletir, 1);
  assert.equal(armor.aparar, 1);
});

test('Poderes, Rituais, Equipamentos, Parâmetros e Traumas exibem alças de seis pontos para reordenação', () => {
  const sheet = createDefaultSheet('Itens ordenáveis');
  sheet.powers = [{ id: 'power-sort', name: 'Poder', traits: 'Combatente', description: '' }];
  sheet.rituals = [{ id: 'ritual-sort', name: 'Ritual', traits: 'Círculos: 1', description: '' }];
  sheet.parameters = [{ id: 'parameter-sort', name: 'Parâmetro', description: '' }];
  sheet.traumas = [{ id: 'trauma-sort', name: 'Trauma', description: '' }];
  sheet.inventory.push({ id: 'weapon-sort', category: 'weapon', name: 'Arma', description: 'Aparar', damage: '1', critical: '1', equipped: true });
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Itens ordenáveis', kind: 'agent', sheetData: sheet }, container, 'profile-tab');
  for (const scope of ['powers', 'rituals', 'parameters', 'traumas', 'inventory-weapon']) {
    assert.match(container.innerHTML, new RegExp(`data-sheet-sort-scope="${scope}"`));
  }
  assert.equal((container.innerHTML.match(/data-sheet-drag-handle/g) || []).length, 7);
  assert.match(container.innerHTML, /aria-keyshortcuts="ArrowUp ArrowDown"/);
});


test('traços antigos de Rituais são normalizados para separação por vírgulas', () => {
  const sheet = normalizeSheetData({
    rituals: [{ id: 'old-ritual', name: 'Ritual', traits: 'Círculos: 1 · Duração: Instantâneo · Alcance: Toque · Alvo: Um ser' }]
  });
  assert.equal(sheet.rituals[0].traits, 'Círculos: 1, Duração: Instantâneo, Alcance: Toque, Alvo: Um ser');
});


test('Inventário não repete identificadores de tipo ao lado dos nomes dos equipamentos', () => {
  const sheet = createDefaultSheet('Tipos de equipamento');
  sheet.inventory.push({ id: 'shield-badge', category: 'armor', armorKind: 'escudo', name: 'Escudo', catalogGroup: 'Armaduras e Escudos', description: '' });
  const container = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
  renderSheetEditor({ name: 'Tipos de equipamento', kind: 'agent', sheetData: sheet }, container, 'inventory-tab');
  assert.match(container.innerHTML, /data-equipment-card="shield-badge"/);
  assert.match(container.innerHTML, /Escudo/);
  assert.doesNotMatch(container.innerHTML, /equipment-category-label/);
});


test('Poderes já existentes são normalizados para a notação de ações internas', () => {
  const sheet = normalizeSheetData({
    powers: [{ id: 'old-power', name: 'Poder antigo', traits: 'Combatente', description: 'Texto inicial.\n\n**Reposicionar**\n*Ação · Movimento · Segura*\nRealiza a ação.' }]
  });
  assert.match(sheet.powers[0].description, /## Reposicionar/);
  assert.match(sheet.powers[0].description, /\[\[Ação\]\] \[\[Movimento\]\] \[\[Segura\]\]/);
});

test('descrições técnicas antigas dos Equipamentos são convertidas de pontos para linhas', () => {
  const sheet = normalizeSheetData({
    inventory: [{ id: 'old-weapon', category: 'weapon', name: 'Arma antiga', description: 'Categoria: Armas Simples · Empunhadura: 1 · Engates: 2 · Aparar' }],
    equipmentDefaultsInitialized: true
  });
  const description = sheet.inventory.find(item => item.id === 'old-weapon').description;
  assert.equal(description, 'Categoria: Armas Simples\nEmpunhadura: 1\nEngates: 2\nAparar');
});


test('Rituais já existentes normalizam ações e modificações para a nova formatação', () => {
  const sheet = normalizeSheetData({
    rituals: [{ id: 'old-replicas', name: 'Réplicas', traits: 'Círculos: 1', description: '**Troca**\n\n*Reação*\nTexto.\n\n**Modificações**\n\n**Efeito Aumentado** (+1 Círculo)\nCria uma duplicata.' }]
  });
  const description = sheet.rituals[0].description;
  assert.match(description, /## Troca\n\[\[Reação\]\]/);
  assert.match(description, /## Efeito Aumentado\n\[\[\+1 Círculo\]\]/);
});
