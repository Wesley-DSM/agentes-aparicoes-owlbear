import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  EMPTY_CONTENT_LIBRARY,
  validateContentBundle,
  normalizeContentLibrary,
  mergeContentLibrary,
  formatRitualEntry,
  formatRitualSheetDescription,
  formatPowerActionDescription,
  migrateAlpha08AccessorySpaces,
  migrateAlpha08WeaponDefenseTraits,
  contentItemToSheetEntry,
  contentEquipmentToSheetItem
} from '../src/content-library.js';

const seed = JSON.parse(await readFile(new URL('../assets/content-library.json', import.meta.url), 'utf8'));

test('o catálogo inicial da Alpha 0.8 tem as três categorias e identificadores únicos', () => {
  assert.deepEqual(validateContentBundle(seed).keysPresent.sort(), ['equipment', 'powers', 'rituals']);
  assert.equal(seed.powers.length, 36);
  assert.equal(seed.rituals.length, 6);
  assert.equal(seed.equipment.length, 64);
  for (const key of ['powers', 'rituals', 'equipment']) {
    assert.equal(new Set(seed[key].map(item => item.id)).size, seed[key].length);
  }
});

test('o conteúdo da Alpha 0.8 conserva os grupos de poderes e tipos de equipamentos', () => {
  const classes = new Set(seed.powers.map(item => item.className));
  assert.deepEqual([...classes].sort(), ['Combatente', 'Especialista', 'Exorcista', 'Monstruoso', 'Ocultista'].sort());
  assert.ok(seed.equipment.some(item => item.type === 'weapon'));
  assert.ok(seed.equipment.some(item => item.type === 'armor'));
  assert.ok(seed.equipment.some(item => item.type === 'shield'));
  assert.ok(seed.equipment.some(item => item.type === 'supply'));
  assert.ok(seed.equipment.some(item => item.type === 'accessory'));
});

test('o importador rejeita conteúdo incompatível, IDs vazios e duplicados', () => {
  assert.throws(() => validateContentBundle({ format: 'other', version: 1, mode: 'replace', powers: [], rituals: [], equipment: [] }), /compatível/);
  assert.throws(() => validateContentBundle({ ...seed, powers: [{ id: '', name: 'Sem ID' }] }), /identificador/);
  assert.throws(() => validateContentBundle({ ...seed, powers: [seed.powers[0], seed.powers[0]] }), /identificadores duplicados/);
});

test('modo merge atualiza, adiciona e remove apenas IDs enviados', () => {
  const current = normalizeContentLibrary(seed);
  const patch = {
    format: 'aa-fichas-content', version: 1, mode: 'merge',
    powers: [
      { ...current.powers[0], description: 'Texto atualizado.' },
      { id: 'power-custom-test', name: 'Poder novo', className: 'Combatente', traits: '', description: 'Novo.' },
      { id: current.powers[1].id, _delete: true }
    ]
  };
  const merged = mergeContentLibrary(current, patch);
  assert.equal(merged.powers.find(item => item.id === current.powers[0].id).description, 'Texto atualizado.');
  assert.ok(merged.powers.some(item => item.id === 'power-custom-test'));
  assert.ok(!merged.powers.some(item => item.id === current.powers[1].id));
  assert.equal(merged.rituals.length, current.rituals.length);
  assert.equal(merged.equipment.length, current.equipment.length);
});

test('modo replace substitui o catálogo completo e exige as três listas', () => {
  const replaced = mergeContentLibrary(seed, { format: 'aa-fichas-content', version: 1, mode: 'replace', powers: [], rituals: [], equipment: [] });
  assert.deepEqual(replaced.powers, []);
  assert.deepEqual(replaced.rituals, []);
  assert.deepEqual(replaced.equipment, []);
  assert.throws(() => validateContentBundle({ format: 'aa-fichas-content', version: 1, mode: 'replace', powers: [] }), /três listas/);
});

test('rituais são copiados para fichas com metadados e modificações em texto editável', () => {
  const cura = seed.rituals.find(item => item.id === 'ritual-cura');
  const formatted = formatRitualEntry(cura);
  const entry = contentItemToSheetEntry(cura, 'rituals');
  assert.equal(formatted.traits, 'Círculos: 1, Duração: Instantâneo, Alcance: Toque, Alvo: Um ser');
  assert.doesNotMatch(formatted.traits, / · /);
  assert.match(formatted.description, /Efeito Aumentado/);
  assert.equal(entry.name, 'Cura');
  assert.match(entry.traits, /Instantâneo/);
  assert.match(entry.description, /Distante/);
});


test('modificações dos Rituais usam títulos ## e círculos extras entre colchetes duplos', () => {
  const cura = seed.rituals.find(item => item.id === 'ritual-cura');
  const description = formatRitualEntry(cura).description;
  assert.match(description, /^## Modificações/m);
  assert.match(description, /## Efeito Aumentado\n\[\[\+1 Círculo\]\]/);
  assert.match(description, /## Concentrado\n\[\[\+2 Círculos\]\]/);
  assert.ok(description.includes('## Queima-Roupa\n[[+1 Círculo]] [[Em Área]]'));
});

test('ação do ritual Réplicas usa título ## e traço Reação entre colchetes duplos', () => {
  const replicas = seed.rituals.find(item => item.id === 'ritual-replicas');
  const description = formatRitualEntry(replicas).description;
  assert.match(description, /## Troca\n\[\[Reação\]\]/);
});

test('descrições antigas de Rituais recebem a formatação de ações e modificações', () => {
  const old = '**Troca**\n\n*Reação*\nTexto.\n\n**Modificações**\n\n**Efeito Aumentado** (+1 Círculo)\nAumenta.\n\n**Queima-Roupa** (+1 Círculo · Requisito: Em Área)\nDescrição.';
  const formatted = formatRitualSheetDescription(old);
  assert.match(formatted, /## Troca\n\[\[Reação\]\]/);
  assert.match(formatted, /## Efeito Aumentado\n\[\[\+1 Círculo\]\]/);
  assert.ok(formatted.includes('## Queima-Roupa\n[[+1 Círculo]] [[Em Área]]'));
  assert.equal(formatRitualSheetDescription(formatted), formatted);
});

test('equipamentos prontos são mapeados para os campos editáveis do Inventário', () => {
  const pistol = contentEquipmentToSheetItem(seed.equipment.find(item => item.id === 'equip-pistola'));
  assert.equal(pistol.category, 'weapon');
  assert.equal(pistol.skill, 'armas-de-fogo');
  assert.equal(pistol.damage, '3 + Destreza');
  assert.equal(pistol.critical, '2');
  const shield = contentEquipmentToSheetItem(seed.equipment.find(item => item.id === 'equip-escudo-grande'));
  assert.equal(shield.category, 'armor');
  assert.equal(shield.armorKind, 'escudo');
  assert.equal(shield.activeProtection, 2);
  const accessory = contentEquipmentToSheetItem(seed.equipment.find(item => item.id === 'equip-acessorio-silenciador'));
  assert.equal(accessory.category, 'accessory');
  assert.match(accessory.compatibleWith, /Armas de Fogo/);
});

test('o site oferece a opção Conteúdo, editor, importador JSON e seletor na ficha', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(html, /data-library-action="content"/);
  assert.match(html, /id="content-import-file"/);
  assert.match(html, /id="content-modal"/);
  assert.match(html, /id="content-picker-modal"/);
  assert.match(app, /kind === 'parameters' \\|\| kind === 'traumas'[\s\S]*?addBlankSheetEntry\(kind\)/);
  assert.match(app, /function addBlankSheetEntry\(kind\)/);
  assert.match(app, /openContentPicker\(kind\)/);
  assert.match(app, /openContentPicker\('equipment'/);
});

test('escudos mantêm apenas os bônus de Defesa Ativa informados na Alpha 0.8', () => {
  const shield = seed.equipment.find(item => item.id === 'equip-escudo-medio');
  const mapped = contentEquipmentToSheetItem(shield);
  assert.equal(mapped.evasionBonus, 0);
  assert.equal(mapped.protectionBonus, 0);
  assert.equal(mapped.activeEvasion, 1);
  assert.equal(mapped.activeProtection, 1);
});

test('todos os Acessórios da Alpha 0.8 ocupam 1 Espaço e são copiados assim para o Inventário', () => {
  const accessories = seed.equipment.filter(item => item.type === 'accessory');
  assert.equal(accessories.length, 10);
  for (const accessory of accessories) {
    assert.equal(accessory.data.spaces, 1, accessory.name);
    assert.equal(accessory.data.spacesUnspecified, undefined, accessory.name);
    assert.equal(contentEquipmentToSheetItem(accessory).spaces, 1, accessory.name);
  }
});

test('migração de acessórios atualiza o catálogo antigo sem sobrescrever valores que o usuário já ajustou', () => {
  const legacy = structuredClone(seed);
  legacy.metadata.migrations = {};
  const bandoleira = legacy.equipment.find(item => item.id === 'equip-acessorio-bandoleira');
  bandoleira.data.spaces = 0;
  bandoleira.data.spacesUnspecified = true;
  const silenciador = legacy.equipment.find(item => item.id === 'equip-acessorio-silenciador');
  silenciador.data.spaces = 2;
  silenciador.data.spacesUnspecified = false;
  const migrated = migrateAlpha08AccessorySpaces(legacy);
  assert.equal(migrated.changed, true);
  assert.equal(migrated.library.equipment.find(item => item.id === bandoleira.id).data.spaces, 1);
  assert.equal(migrated.library.equipment.find(item => item.id === silenciador.id).data.spaces, 2);
  assert.equal(migrated.library.metadata.migrations.alpha08AccessorySpacesV1, true);
});


test('importar um catálogo Alpha 0.8 antigo por replace reaplica a migração dos Acessórios', () => {
  const migratedCurrent = mergeContentLibrary(EMPTY_CONTENT_LIBRARY, seed);
  const legacyImport = structuredClone(seed);
  delete legacyImport.metadata.migrations;
  for (const item of legacyImport.equipment.filter(entry => entry.type === 'accessory')) {
    item.data.spaces = 0;
    item.data.spacesUnspecified = true;
  }
  const replaced = mergeContentLibrary(migratedCurrent, legacyImport);
  assert.equal(replaced.equipment.filter(item => item.type === 'accessory').length, 10);
  assert.ok(replaced.equipment.filter(item => item.type === 'accessory').every(item => item.data.spaces === 1 && !item.data.spacesUnspecified));
});

test('o seletor pesquisável inclui dados técnicos de armas, armaduras, suprimentos e acessórios', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /function contentSearchText\(kind, item\)/);
  assert.match(app, /data\.traits/);
  assert.match(app, /data\.compatibleWith/);
  assert.match(app, /function contentPickerPreview\(kind, item\)/);
  assert.match(app, /Dano: \$\{data\.damage\}/);
});


test('ações internas dos Poderes usam títulos Markdown e traços de ação destacados', () => {
  const source = '**Reposicionar**\n*Ação · Movimento · Segura*\nRealiza a ação Passo de Ajuste.\n**Gatilho:** Você é alvo de um ataque.';
  const formatted = formatPowerActionDescription(source);
  assert.match(formatted, /^## Reposicionar/m);
  assert.match(formatted, /\[\[Ação\]\] \[\[Movimento\]\] \[\[Segura\]\]/);
  assert.match(formatted, /\*\*Gatilho:\*\*/);
  assert.equal(formatPowerActionDescription(formatted), formatted);
});

test('descrições de Equipamentos separam metadados e cada traço em linhas próprias', () => {
  const punch = seed.equipment.find(item => item.id === 'equip-punho');
  const mapped = contentEquipmentToSheetItem(punch);
  assert.equal(mapped.aparar, 1);
  assert.equal(mapped.defletir, 1);
  assert.match(mapped.description, /Traço: Multiataque\nTraço: Marcial\nTraço: Discreta\nTraço: Aparar\nTraço: Defletir/);
  assert.doesNotMatch(mapped.description, / · /);
});


test('traços de Aparar e Defletir das armas conferem com as tabelas da Alpha 0.8, incluindo a Faca', () => {
  const expected = {
    'Punho': ['Aparar', 'Defletir'],
    'Faca': ['Defletir'],
    'Bastão': ['Aparar', 'Defletir'],
    'Cassetete': ['Aparar', 'Defletir'],
    'Chicote': ['Defletir'],
    'Machadinha': ['Aparar'],
    'Machado': ['Aparar'],
    'Marreta': ['Aparar'],
    'Rapieira': ['Defletir'],
    'Sabre': ['Aparar', 'Defletir'],
    'Espada Longa': ['Aparar', 'Defletir'],
    'Espada Grande': ['Aparar'],
    'Lança de Arremesso': ['Defletir'],
    'Lança Longa': ['Defletir'],
    'Lança de Formação': ['Defletir']
  };
  for (const [name, traits] of Object.entries(expected)) {
    const item = seed.equipment.find(entry => entry.name === name);
    assert.ok(item, `Arma ausente: ${name}`);
    assert.deepEqual(item.data.traits.filter(trait => ['Aparar', 'Defletir'].includes(trait)), traits, name);
    assert.ok(!item.data.other.some(value => ['Aparar', 'Defletir'].includes(value)), `${name}: traços devem ficar em data.traits`);
  }
  const faca = contentEquipmentToSheetItem(seed.equipment.find(item => item.id === 'equip-faca'));
  assert.equal(faca.defletir, 1);
  assert.equal(faca.aparar, 0);
});

test('migração Alpha 0.8 corrige o catálogo já salvo, movendo traços e adicionando Defletir à Faca', () => {
  const legacy = structuredClone(seed);
  delete legacy.metadata.migrations.alpha08WeaponDefenseTraitsV1;
  const faca = legacy.equipment.find(item => item.id === 'equip-faca');
  faca.data.traits = faca.data.traits.filter(value => value !== 'Defletir');
  faca.data.other = ['Arremesso: 5m'];
  const punho = legacy.equipment.find(item => item.id === 'equip-punho');
  punho.data.traits = punho.data.traits.filter(value => !['Aparar', 'Defletir'].includes(value));
  punho.data.other = ['Aparar', 'Defletir'];
  const migrated = migrateAlpha08WeaponDefenseTraits(legacy);
  assert.equal(migrated.changed, true);
  assert.ok(migrated.library.equipment.find(item => item.id === 'equip-faca').data.traits.includes('Defletir'));
  assert.ok(migrated.library.equipment.find(item => item.id === 'equip-punho').data.traits.includes('Aparar'));
  assert.ok(migrated.library.equipment.find(item => item.id === 'equip-punho').data.traits.includes('Defletir'));
  assert.deepEqual(migrated.library.equipment.find(item => item.id === 'equip-punho').data.other, []);
  assert.equal(migrated.library.metadata.migrations.alpha08WeaponDefenseTraitsV1, true);
  assert.equal(migrateAlpha08WeaponDefenseTraits(migrated.library).changed, false);
});

test('equipamentos que possuem valores maiores de Aparar ou Defletir preservam esses valores', () => {
  const custom = { id: 'custom-parry', name: 'Espada de teste', type: 'weapon', data: { other: ['Aparar', 'Defletir'], aparar: 2, defletir: 3 } };
  const mapped = contentEquipmentToSheetItem(custom);
  assert.equal(mapped.aparar, 2);
  assert.equal(mapped.defletir, 3);
});
