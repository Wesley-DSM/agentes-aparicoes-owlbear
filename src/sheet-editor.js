import { portraitSvg } from './portraits.js';
import { coverCropStyle } from './cover-crop.js';
import { formatPowerActionDescription, formatRitualSheetDescription } from './content-library.js';

const SKILL_GROUPS = [
  { name: 'Resistências', skills: [
    { id: 'agilidade', name: 'Agilidade' },
    { id: 'fortitude', name: 'Fortitude' },
    { id: 'vontade', name: 'Vontade' }
  ]},
  { name: 'Equipamentos', skills: [
    { id: 'armaduras', name: 'Armaduras' },
    { id: 'armas-de-fogo', name: 'Armas de Fogo' },
    { id: 'armas-simples', name: 'Armas Simples' }
  ]},
  { name: 'Especialidades', skills: [
    { id: 'acrobacia', name: 'Acrobacia' },
    { id: 'artes', name: 'Artes' },
    { id: 'atletismo', name: 'Atletismo' },
    { id: 'ciencias', name: 'Ciências' },
    { id: 'cultura', name: 'Cultura' },
    { id: 'destreza', name: 'Destreza' },
    { id: 'diplomacia', name: 'Diplomacia' },
    { id: 'empatia', name: 'Empatia' },
    { id: 'enganacao', name: 'Enganação' },
    { id: 'forca', name: 'Força' },
    { id: 'furtividade', name: 'Furtividade' },
    { id: 'intimidacao', name: 'Intimidação' },
    { id: 'ocultismo', name: 'Ocultismo' },
    { id: 'percepcao', name: 'Percepção' },
    { id: 'tatica', name: 'Tática' },
    { id: 'tecnologia', name: 'Tecnologia' }
  ]}
];

const ALL_SKILLS = SKILL_GROUPS.flatMap(group => group.skills.map(skill => ({ ...skill, group: group.name })));
const uid = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2, 12)}`;
const ENTRY_GRID_PREFERENCE_PREFIX = 'aa-fichas:entry-grid:';
function getEntryGridColumns(kind) {
  try {
    return globalThis.localStorage?.getItem(`${ENTRY_GRID_PREFERENCE_PREFIX}${kind}`) === '3' ? 3 : 2;
  } catch {
    return 2;
  }
}
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const number = (value, fallback = 0, min = 0, max = 9999) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
};
const signed = (value, fallback = 0) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(-999, Math.min(999, parsed)) : fallback;
};
const sixDotsIcon = () => '<svg viewBox="0 0 16 20" aria-hidden="true" focusable="false"><circle cx="4" cy="3" r="1.45"/><circle cx="12" cy="3" r="1.45"/><circle cx="4" cy="10" r="1.45"/><circle cx="12" cy="10" r="1.45"/><circle cx="4" cy="17" r="1.45"/><circle cx="12" cy="17" r="1.45"/></svg>';
function descriptionHasEquipmentTrait(description, trait) {
  const source = Array.isArray(description) ? description.flat(Infinity).join('\n') : String(description || '');
  const normalized = source.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const needle = trait.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  return new RegExp(`(^|[^a-z])${needle}($|[^a-z])`).test(normalized);
}
function traitBonusFromDescription(description, trait, current) {
  const value = signed(current);
  return descriptionHasEquipmentTrait(description, trait) ? Math.max(1, value) : value;
}

const trashIconSvg = () => '<svg class="remove-entry-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 6.5h15M9 6.5V4.25h6V6.5m-8.25 0 .9 13.25h8.7l.9-13.25M10 10v6.5m4-6.5v6.5" /></svg>';

export function calculateInventoryCapacity(sheet = {}) {
  const strength = Array.isArray(sheet.skills)
    ? sheet.skills.find(skill => skill?.id === 'forca')?.rank
    : 1;
  return 4 + number(strength, 1, 1, 5);
}

const ROMAN_BY_RANK = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
const sheetPortraitUrls = new WeakMap();

export function createDefaultSheet(name = 'Personagem') {
  return {
    characterName: String(name || 'Personagem'),
    fullName: '',
    characterClass: '',
    organization: '',
    occupation: '',
    evolution: 1,
    resourceOneNormal: 0,
    resourceOneChronic: 0,
    resourceOneUnconscious: 10,
    resourceOneHurtAt: 5,
    resourceOneDeadAt: 20,
    resourceTwoNormal: 0,
    resourceTwoChronic: 0,
    resourceTwoUnconscious: 10,
    resourceTwoStressedAt: 5,
    resourceTwoInsaneAt: 20,
    defenseActive: false,
    defletirActive: false,
    apararActive: false,
    skills: ALL_SKILLS.map(skill => ({ ...skill, rank: 1 })),
    inventorySpaces: 5,
    equipmentDefaultsInitialized: true,
    inventory: [
      {
        id: 'default-punch', defaultEquipmentKey: 'punch', category: 'weapon', name: 'Punho', spaces: 0,
        description: 'Multiataque\nMarcial\nEmpunhadura: 1\nEspaços: 0\nEngates: 0\nDiscreta\nCorporal: 1m\nAparar, Defletir.',
        skill: 'armas-simples', damage: 'Força', critical: '1', defletir: 1, aparar: 1, reactionActive: false, equipped: true
      },
      {
        id: 'default-no-armor', defaultEquipmentKey: 'no-armor', category: 'armor', armorKind: 'armadura', name: 'Sem Armadura', spaces: 0,
        description: 'Evasão: 4 + Agilidade\nProteção: Fortitude\nEspaços: 0\nEngates: 0',
        evasionBase: 4, protectionBase: 0, evasionBonus: 0, protectionBonus: 0, activeEvasion: 1, activeProtection: 0, equipped: true
      }
    ],
    powers: [],
    rituals: [],
    parameters: [],
    traumas: [],
    history: ''
  };
}

export function normalizeSheetData(saved = {}, fallbackName = 'Personagem') {
  const raw = saved && typeof saved === 'object' ? saved : {};
  const defaults = createDefaultSheet(fallbackName);
  const result = { ...defaults, ...raw };
  result.characterName = String(result.characterName || fallbackName || 'Personagem').slice(0, 100);
  result.fullName = String(result.fullName || '').slice(0, 140);
  result.characterClass = String(result.characterClass || '');
  result.organization = String(result.organization || '');
  result.occupation = String(result.occupation || '').slice(0, 100);
  result.evolution = number(result.evolution, 1, 0, 100);
  // Aceita também nomes antigos usados pela ficha independente do Owlbear.
  result.resourceOneNormal = number(raw.resourceOneNormal ?? raw.resourceOneCurrent ?? result.resourceOneNormal, defaults.resourceOneNormal, 0, 9999);
  result.resourceOneUnconscious = number(raw.resourceOneUnconsciousAt ?? raw.resourceOneUnconscious ?? raw.resourceOneMax ?? result.resourceOneUnconscious, defaults.resourceOneUnconscious, 0, 9999);
  result.resourceTwoNormal = number(raw.resourceTwoNormal ?? raw.resourceTwoCurrent ?? result.resourceTwoNormal, defaults.resourceTwoNormal, 0, 9999);
  result.resourceTwoUnconscious = number(raw.resourceTwoLosingMindAt ?? raw.resourceTwoUnconsciousAt ?? raw.resourceTwoUnconscious ?? raw.resourceTwoMax ?? result.resourceTwoUnconscious, defaults.resourceTwoUnconscious, 0, 9999);
  result.inventorySpaces = number(raw.inventorySpaces ?? raw.inventoryMaxSpaces ?? result.inventorySpaces, defaults.inventorySpaces, 0, 9999);
  for (const key of ['resourceOneChronic','resourceOneHurtAt','resourceOneDeadAt','resourceTwoChronic','resourceTwoStressedAt','resourceTwoInsaneAt']) {
    result[key] = number(result[key], defaults[key] ?? 0, 0, 9999);
  }
  result.resourceOneHurtAt = Math.max(1, result.resourceOneHurtAt);
  result.resourceOneUnconscious = Math.max(result.resourceOneHurtAt + 1, 1, result.resourceOneUnconscious);
  result.resourceOneDeadAt = Math.max(result.resourceOneUnconscious + 1, 1, result.resourceOneDeadAt);
  result.resourceTwoStressedAt = Math.max(1, result.resourceTwoStressedAt);
  result.resourceTwoUnconscious = Math.max(result.resourceTwoStressedAt + 1, 1, result.resourceTwoUnconscious);
  result.resourceTwoInsaneAt = Math.max(result.resourceTwoUnconscious + 1, 1, result.resourceTwoInsaneAt);
  for (const key of ['defenseActive','defletirActive','apararActive']) result[key] = Boolean(result[key]);
  const savedSkills = new Map((Array.isArray(result.skills) ? result.skills : []).filter(item => item && typeof item.id === 'string').map(item => [item.id, item]));
  result.skills = ALL_SKILLS.map(skill => ({ ...skill, rank: number(savedSkills.get(skill.id)?.rank, 1, 1, 5) }));
  result.inventorySpaces = calculateInventoryCapacity(result);
  const equipmentDefaultsInitialized = Object.prototype.hasOwnProperty.call(raw, 'equipmentDefaultsInitialized')
    ? Boolean(raw.equipmentDefaultsInitialized) : false;
  result.inventory = normalizeInventory(result.inventory, equipmentDefaultsInitialized);
  result.equipmentDefaultsInitialized = true;
  for (const key of ['powers','rituals']) result[key] = normalizeAbilityEntries(result[key], key);
  for (const key of ['parameters','traumas']) result[key] = normalizeNamedEntries(result[key], key.slice(0, -1));
  result.history = String(result.history || '').slice(0, 16000);
  return result;
}

function normalizeEquipmentDescription(source) {
  const description = String(source || '').slice(0, 4000);
  const hasStructuredMetadata = /(?:Categoria:|Empunhadura:|Engates:|Espaços:|Corporal:|À Distância:|Arremesso:|Traços:)/i.test(description);
  return hasStructuredMetadata ? description.replace(/\s*[·•]\s*/g, '\n').trim() : description;
}

function normalizeInventory(items, initialized = false) {
  const list = Array.isArray(items) ? items.filter(item => item && typeof item === 'object').map(rawItem => {
    const category = ['weapon','armor','supply','accessory'].includes(rawItem.category) ? rawItem.category : 'supply';
    const name = String(rawItem.name || '').slice(0, 140);
    let defaultEquipmentKey = ['punch','no-armor'].includes(rawItem.defaultEquipmentKey) ? rawItem.defaultEquipmentKey : '';
    if (!defaultEquipmentKey && category === 'weapon' && name.trim().toLocaleLowerCase('pt-BR') === 'punho') defaultEquipmentKey = 'punch';
    if (!defaultEquipmentKey && category === 'armor' && name.trim().toLocaleLowerCase('pt-BR') === 'sem armadura') defaultEquipmentKey = 'no-armor';
    const usesEnabled = rawItem.usesEnabled === undefined
      ? rawItem.uses !== '' && rawItem.uses !== null && rawItem.uses !== undefined
      : Boolean(rawItem.usesEnabled);
    return {
      ...rawItem,
      id: String(rawItem.id || uid('item')),
      defaultEquipmentKey,
      category,
      name,
      spaces: number(rawItem.spaces, category === 'supply' ? 1 : 0, 0, 9999),
      description: normalizeEquipmentDescription(rawItem.description),
      equipped: category === 'supply' ? true : rawItem.equipped === undefined ? (category === 'armor' ? defaultEquipmentKey === 'no-armor' : category === 'accessory' ? false : true) : Boolean(rawItem.equipped),
      usesEnabled: category === 'supply' && usesEnabled,
      uses: category === 'supply' && usesEnabled ? String(number(rawItem.uses, 1, 0, 9999)) : '',
      compatibleWith: String(rawItem.compatibleWith || '').slice(0, 300),
      skill: rawItem.skill === 'armas-de-fogo' ? 'armas-de-fogo' : 'armas-simples',
      damage: String(rawItem.damage || '').slice(0, 100),
      critical: String(rawItem.critical ?? '').slice(0, 30),
      armorKind: rawItem.armorKind === 'escudo' ? 'escudo' : 'armadura',
      evasionBase: String(rawItem.evasionBase ?? (defaultEquipmentKey === 'no-armor' ? 4 : 4 + signed(rawItem.evasionBonus))).slice(0, 100),
      protectionBase: String(rawItem.protectionBase ?? rawItem.protectionBonus ?? 0).slice(0, 100),
      evasionBonus: signed(rawItem.evasionBonus),
      protectionBonus: signed(rawItem.protectionBonus),
      activeEvasion: signed(rawItem.activeEvasion),
      activeProtection: signed(rawItem.activeProtection),
      defletir: traitBonusFromDescription([rawItem.description, rawItem.traits, rawItem.other], 'Defletir', rawItem.defletir ?? rawItem.reactionEvasion),
      aparar: traitBonusFromDescription([rawItem.description, rawItem.traits, rawItem.other], 'Aparar', rawItem.aparar ?? rawItem.reactionProtection),
      reactionActive: category === 'weapon' && Boolean(rawItem.reactionActive)
    };
  }) : [];
  if (!initialized) {
    const defaults = createDefaultSheet().inventory;
    for (const item of defaults) if (!list.some(existing => existing.defaultEquipmentKey === item.defaultEquipmentKey)) list.unshift(item);
  }
  return list;
}

function normalizeAbilityEntries(entries, kind = 'powers') {
  if (!Array.isArray(entries)) return [];
  return entries.filter(item => item && typeof item === 'object').map(item => ({
    id: String(item.id || uid('entry')),
    name: String(item.name || '').slice(0, 140),
    traits: (kind === 'rituals' ? String(item.traits || '').replace(/\s*[·•]\s*/g, ', ') : String(item.traits || '')).slice(0, 500),
    description: (kind === 'powers' ? formatPowerActionDescription(item.description || '') : formatRitualSheetDescription(item.description || '')).slice(0, 6000),
    expanded: typeof item.expanded === 'boolean' ? item.expanded : true
  }));
}

function normalizeNamedEntries(entries, prefix) {
  if (!Array.isArray(entries)) return [];
  return entries.filter(item => item && typeof item === 'object').map(item => ({
    id: String(item.id || uid(prefix)),
    name: String(item.name || '').slice(0, 140),
    description: String(item.description || '').slice(0, 6000),
    expanded: typeof item.expanded === 'boolean' ? item.expanded : true
  }));
}

export function evaluateEquipmentFormula(value, sheet = {}, fallback = 0) {
  const original = String(value ?? '').trim();
  if (!original) return fallback;
  const normalize = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  let expression = normalize(original);
  const ranks = new Map();
  for (const skill of ALL_SKILLS) {
    const rank = number(sheet.skills?.find(item => item.id === skill.id)?.rank, 1, 1, 5);
    ranks.set(normalize(skill.name), rank);
    ranks.set(normalize(skill.id), rank);
  }
  for (const [name, rank] of [...ranks.entries()].sort((a, b) => b[0].length - a[0].length)) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    expression = expression.replace(new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'g'), (_match, prefix) => `${prefix}${rank}`);
  }
  expression = expression.replace(/\s+/g, '');
  if (!/^[+-]?\d+(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)*$/.test(expression)) return fallback;
  const terms = expression.match(/[+-]?\d+(?:\.\d+)?/g) || [];
  const result = terms.reduce((sum, term) => sum + Number(term), 0);
  return Number.isFinite(result) ? Math.round(result) : fallback;
}

function equipmentFormulaUsesSkill(value) {
  const normalized = String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  return ALL_SKILLS.some(skill => {
    const names = [skill.name, skill.id].map(name => String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR'));
    return names.some(name => new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^a-z0-9])`).test(normalized));
  });
}

export function calculateDefenses(sheet) {
  const inventory = Array.isArray(sheet.inventory) ? sheet.inventory : [];
  const armor = inventory.filter(item => item.category === 'armor' && item.equipped && item.armorKind !== 'escudo');
  const shields = inventory.filter(item => item.category === 'armor' && item.equipped && item.armorKind === 'escudo');
  const defensive = inventory.filter(item => item.equipped && (item.category === 'weapon' || item.category === 'armor'));
  const evasionFormula = armor.length ? armor.at(-1).evasionBase : '4';
  const protectionFormula = armor.length ? armor.at(-1).protectionBase : '0';
  const baseEvasion = evaluateEquipmentFormula(evasionFormula, sheet, 4);
  const baseProtection = evaluateEquipmentFormula(protectionFormula, sheet, 0);
  const skillRank = id => number(sheet.skills?.find(skill => skill.id === id)?.rank, 1, 1, 5);
  const formulaEvasionIncludesSkill = armor.length > 0 && equipmentFormulaUsesSkill(evasionFormula);
  const formulaProtectionIncludesSkill = armor.length > 0 && equipmentFormulaUsesSkill(protectionFormula);
  const shieldEvasion = shields.reduce((sum, item) => sum + signed(item.evasionBonus), 0);
  const shieldProtection = shields.reduce((sum, item) => sum + signed(item.protectionBonus), 0);
  const activeEvasion = sheet.defenseActive ? armor.concat(shields).reduce((sum, item) => sum + signed(item.activeEvasion), 0) : 0;
  const activeProtection = sheet.defenseActive ? armor.concat(shields).reduce((sum, item) => sum + signed(item.activeProtection), 0) : 0;
  const defletir = sheet.defletirActive ? defensive.reduce((sum, item) => sum + signed(item.defletir), 0) : 0;
  const aparar = sheet.apararActive ? defensive.reduce((sum, item) => sum + signed(item.aparar), 0) : 0;
  return {
    evasion: baseEvasion + (formulaEvasionIncludesSkill ? 0 : skillRank('agilidade')) + shieldEvasion + activeEvasion + defletir,
    protection: baseProtection + (formulaProtectionIncludesSkill ? 0 : skillRank('fortitude')) + shieldProtection + activeProtection + aparar,
    conviction: skillRank('vontade')
  };
}

function identityItem(label, key, value, type = 'text', options = null, placeholder = 'Adicionar informação') {
  const current = String(value ?? '');
  const isSelect = Array.isArray(options);
  const control = isSelect
    ? `<select class="identity-inline-editor" data-identity-editor="${key}" hidden>${options.map(([optionValue, optionLabel]) => `<option value="${esc(optionValue)}" ${optionValue === current ? 'selected' : ''}>${esc(optionLabel)}</option>`).join('')}</select>`
    : `<input class="identity-inline-editor" data-identity-editor="${key}" type="${type}" value="${esc(current)}" ${key === 'evolution' ? 'min="0" max="100" step="1"' : ''} maxlength="${key === 'fullName' ? '140' : '100'}" hidden>`;
  const displayValue = key === 'evolution' ? `${esc(current || '0')}%` : esc(current || placeholder);
  const valueClass = 'identity-option-value';
  const meter = key === 'evolution' ? evolutionMeter(number(current, 0, 0, 100)) : '';
  return `<div class="identity-item identity-item-${key}" data-identity-item="${key}">
    <button type="button" class="identity-value" data-identity-edit="${key}" data-placeholder="${esc(placeholder)}" aria-label="Editar ${label}">
      <span class="identity-option-label">${esc(label)}:</span><span class="${valueClass}" data-identity-display>${displayValue}</span><span class="identity-edit-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4.2-.8L20 7.4 16.6 4 4.8 15.8z"/></svg></span>
    </button>${control}${meter}<input type="hidden" data-sheet-field="${key}" value="${esc(current)}">
  </div>`;
}

function evolutionMeter(value) {
  const progress = number(value, 0, 0, 100);
  const segments = Array.from({ length: 10 }, (_, index) => {
    const portion = Math.max(0, Math.min(10, progress - index * 10));
    return `<span class="evolution-segment" style="--segment-fill:${portion * 10}%" aria-hidden="true"></span>`;
  }).join('');
  return `<div class="evolution-meter" data-evolution-meter role="img" aria-label="Evolução ${progress}%">${segments}</div>`;
}


export function updateIdentityEvolution(wrapper, value) {
  const meter = wrapper?.querySelector('[data-evolution-meter]');
  if (!meter) return;
  const progress = number(value, 0, 0, 100);
  meter.setAttribute('aria-label', `Evolução ${progress}%`);
  meter.innerHTML = Array.from({ length: 10 }, (_, index) => {
    const portion = Math.max(0, Math.min(10, progress - index * 10));
    return `<span class="evolution-segment" style="--segment-fill:${portion * 10}%" aria-hidden="true"></span>`;
  }).join('');
  const display = wrapper.querySelector('[data-identity-display]');
  if (display) display.textContent = `${progress}%`;
}

function renderIdentityPortrait(character, container) {
  const previousUrl = sheetPortraitUrls.get(container);
  if (previousUrl) {
    URL.revokeObjectURL(previousUrl);
    sheetPortraitUrls.delete(container);
  }
  if (typeof Blob !== 'undefined' && character.coverBlob instanceof Blob && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(character.coverBlob);
    sheetPortraitUrls.set(container, url);
    return `<button type="button" class="identity-portrait-trigger" data-sheet-basic aria-label="Abrir dados básicos de ${esc(character.name || 'personagem')}"><img class="identity-portrait-image" src="${url}" alt="" style="${coverCropStyle(character)}" /></button>`;
  }
  return `<button type="button" class="identity-portrait-trigger" data-sheet-basic aria-label="Abrir dados básicos de ${esc(character.name || 'personagem')}"><span class="identity-portrait-svg">${portraitSvg(character)}</span></button>`;
}

function resourceCard(title, prefix, current, chronic, firstThreshold, firstValue, firstLabel, middleThreshold, middleValue, middleLabel, lastThreshold, lastValue, lastLabel) {
  const displayMax = Math.max(1, middleValue);
  const filled = Math.min(100, ((current + chronic) / displayMax) * 100);
  const thresholds = [
    [firstThreshold, firstLabel, firstValue],
    [middleThreshold, middleLabel, middleValue],
    [lastThreshold, lastLabel, lastValue]
  ];
  return `<article class="resource-card ${prefix === 'resourceOne' ? 'wounds' : 'stresses'}" data-resource-card="${prefix}" data-warning-threshold="${middleValue}">
    <div class="resource-card-head">
      <button type="button" class="resource-config-trigger" data-resource-settings="${prefix}" aria-haspopup="dialog" aria-controls="${prefix}-settings"><span>${title}</span></button>
      <output data-resource-total="${prefix}" aria-label="Total de ${title}">${current + chronic} <small>/ ${lastValue}</small></output>
    </div>
    <div class="resource-progress" role="group" aria-label="${title}">
      <span data-resource-progress="${prefix}" style="width:${filled}%"></span>
      <div class="resource-stepper">
        <button type="button" data-resource-step="${prefix}" data-delta="-1" aria-label="Diminuir ${title}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
        <output data-resource-current="${prefix}" aria-live="polite">${current + chronic}</output>
        <input type="hidden" data-resource-normal="${prefix}" value="${current}">
        <button type="button" data-resource-step="${prefix}" data-delta="1" aria-label="Aumentar ${title}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
    </div>
    <dialog class="resource-settings-dialog" id="${prefix}-settings" data-resource-dialog="${prefix}" aria-labelledby="${prefix}-settings-title">
      <div class="resource-settings-heading"><div><span class="dialog-kicker">AJUSTES DE RECURSO</span><h3 id="${prefix}-settings-title">${title}</h3></div><button type="button" class="resource-dialog-close" data-close-resource-dialog="${prefix}" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
      <div class="resource-settings-grid">
        <label class="sheet-field chronic-setting"><span>Crônicos</span><input type="number" min="0" max="9999" step="1" data-sheet-field="${prefix}Chronic" value="${chronic}"></label>
        <div class="resource-threshold-row">${thresholds.map(([key,label,value]) => `<label class="sheet-field"><span>${label}</span><input type="number" min="1" max="9999" step="1" data-sheet-field="${key}" value="${value}"></label>`).join('')}</div>
      </div>
      <p class="resource-settings-note">Os crônicos contam no total. A barra atinge 100% no segundo limite, mas os pontos podem continuar até o último.</p>
      <div class="resource-settings-actions"><button type="button" class="secondary" data-close-resource-dialog="${prefix}">Concluir</button></div>
    </dialog>
  </article>`;
}
function renderSkillGroup(group, sheet, extraClass = '') {
  return `<section class="skill-group ${extraClass}"><h3>${esc(group.name)}</h3><div class="skill-grid ${extraClass === 'skill-group-specialties' ? 'specialty-grid' : 'single-skill-column'}">${group.skills.map(skill => {
    const rank = sheet.skills.find(item => item.id === skill.id)?.rank || 1;
    const roman = ROMAN_BY_RANK[rank] || 'I';
    return `<label class="skill-row"><select data-skill-rank="${skill.id}" aria-label="Treinamento ${roman} em ${esc(skill.name)}">${[1,2,3,4,5].map(value => `<option value="${value}" ${rank === value ? 'selected' : ''}>${ROMAN_BY_RANK[value]}</option>`).join('')}</select><span>${esc(skill.name)}</span></label>`;
  }).join('')}</div></section>`;
}

function equipmentEditorControl(key, value, type = 'text', extra = '', options = null, label = key) {
  if (Array.isArray(options)) {
    return `<select class="equipment-inline-editor" data-equipment-field="${key}" aria-label="${esc(label)}" hidden>${options.map(([optionValue, optionLabel]) => `<option value="${esc(optionValue)}" ${optionValue === value ? 'selected' : ''}>${esc(optionLabel)}</option>`).join('')}</select>`;
  }
  if (type === 'textarea') {
    return `<textarea class="equipment-inline-editor" data-equipment-field="${key}" aria-label="${esc(label)}" rows="3" placeholder="${esc(extra || 'Adicionar descrição')}" hidden>${esc(value ?? '')}</textarea>`;
  }
  return `<input class="equipment-inline-editor" type="${type}" data-equipment-field="${key}" aria-label="${esc(label)}" value="${esc(value ?? '')}" ${extra} hidden>`;
}

function equipmentInlineField(label, key, value, type = 'text', extra = '', options = null, displayValue = null, disabled = false, displayMode = 'label-value') {
  const selectedLabel = Array.isArray(options)
    ? (options.find(([optionValue]) => optionValue === value)?.[1] || 'Não definido')
    : null;
  let shown = displayValue ?? selectedLabel ?? (value === '' || value === null || value === undefined ? 'Adicionar' : String(value));
  if (displayMode === 'spaces') {
    const count = number(value, 0, 0, 9999);
    shown = `${count} ${count === 1 ? 'Espaço' : 'Espaços'}`;
  } else if (displayMode === 'uses') {
    const count = number(value, 0, 0, 9999);
    shown = `${count} ${count === 1 ? 'uso' : 'usos'}`;
  }
  const showLabel = displayMode === 'label-value';
  return `<div class="equipment-data-item equipment-data-${key}">
    <button type="button" class="equipment-display-trigger" data-equipment-edit="${key}" data-equipment-format="${displayMode}" aria-label="Editar ${esc(label)}" ${disabled ? 'disabled aria-disabled="true"' : ''}>
      <span class="equipment-data-phrase">${showLabel ? `<span class="equipment-data-label-inline">${esc(label)}</span>` : ''}<strong data-equipment-display-text>${esc(shown)}</strong></span>
    </button>
    <div class="equipment-edit-row" hidden>${equipmentEditorControl(key, value, type, extra, options, label)}</div>
  </div>`;
}
function equipmentCheck(label, key, checked) {
  return `<button type="button" class="equipment-status-toggle ${checked ? 'is-active' : ''}" data-equipment-quick-toggle="${key}" aria-pressed="${checked}" title="Alternar ${esc(label)}"><span class="equipment-status-indicator" aria-hidden="true"></span><span>${esc(label)}</span></button><input class="equipment-quick-input" type="checkbox" data-equipment-field="${key}" ${checked ? 'checked' : ''} hidden>`;
}

function renderEquipmentCard(item) {
  const category = item.category;
  const collapsed = item.detailsCollapsed === true;
  const name = equipmentInlineField('Nome', 'name', item.name, 'text', 'maxlength="140" placeholder="Nome do item"', null, item.name || 'Item sem nome', collapsed, 'value');
  const spaces = equipmentInlineField('Espaços', 'spaces', item.spaces, 'number', 'min="0" max="9999" step="1"', null, null, false, 'spaces');
  const equippedLabel = category === 'armor' ? 'Em uso' : category === 'accessory' ? 'Instalado' : 'Equipado';
  const equippedControl = equipmentCheck(equippedLabel, 'equipped', item.equipped);
  const usesField = equipmentInlineField('Usos restantes','uses',item.uses,'number','min="0" max="9999"',null,null,false,'uses');
  const commonMeta = category === 'supply'
    ? `<div class="equipment-meta-row equipment-supply-meta">${spaces}${equippedControl}${item.usesEnabled ? usesField : '<span class="equipment-meta-empty" aria-hidden="true"></span>'}${equipmentCheck('Controlar usos','usesEnabled',item.usesEnabled)}</div>`
    : `<div class="equipment-meta-row">${spaces}${equippedControl}</div>`;
  let body = '';

  if (category === 'weapon') {
    body = `${commonMeta}
      <div class="equipment-fields equipment-weapon-fields three">
        ${equipmentInlineField('Perícia','skill',item.skill,'text','', [['armas-simples','Armas Simples'],['armas-de-fogo','Armas de Fogo']], null, false, 'value')}
        ${equipmentInlineField('Dano','damage',item.damage)}
        ${equipmentInlineField('Crítico','critical',item.critical,'number','min="0" max="99"')}
        ${equipmentInlineField('Defletir','defletir',item.defletir,'number','min="-99" max="99"')}
        ${equipmentInlineField('Aparar','aparar',item.aparar,'number','min="-99" max="99"')}
      </div>
      ${equipmentInlineField('Descrição','description',item.description,'textarea','Propriedades, alcance e observações...',null,item.description || 'Adicionar descrição')}`;
  } else if (category === 'armor') {
    const shield = item.armorKind === 'escudo';
    const evasionKey = shield ? 'evasionBonus' : 'evasionBase';
    const protectionKey = shield ? 'protectionBonus' : 'protectionBase';
    body = `${commonMeta}
      <div class="equipment-fields equipment-armor-fields three">
        ${equipmentInlineField('Tipo','armorKind',item.armorKind,'text','', [['armadura','Armadura'],['escudo','Escudo']], null, false, 'value')}
        ${equipmentInlineField(shield ? 'Bônus de Evasão' : 'Evasão base',evasionKey,shield ? item.evasionBonus : item.evasionBase,shield ? 'number' : 'text',shield ? 'min="-99" max="99"' : 'maxlength="100" placeholder="Ex.: 3 + Agilidade"')}
        ${equipmentInlineField(shield ? 'Bônus de Proteção' : 'Proteção base',protectionKey,shield ? item.protectionBonus : item.protectionBase,shield ? 'number' : 'text',shield ? 'min="-99" max="99"' : 'maxlength="100" placeholder="Ex.: 3 + Fortitude"')}
        ${equipmentInlineField('Evasão ativa','activeEvasion',item.activeEvasion,'number','min="-99" max="99"')}
        ${equipmentInlineField('Proteção ativa','activeProtection',item.activeProtection,'number','min="-99" max="99"')}
      </div>
      ${equipmentInlineField('Descrição','description',item.description,'textarea','Propriedades e observações...',null,item.description || 'Adicionar descrição')}`;
  } else if (category === 'accessory') {
    body = `<div class="equipment-meta-row">${spaces}${equippedControl}</div>
      ${equipmentInlineField('Compatibilidade','compatibleWith',item.compatibleWith,'text','maxlength="300" placeholder="Equipamentos compatíveis"',null,item.compatibleWith || 'Definir compatibilidade')}
      ${equipmentInlineField('Descrição','description',item.description,'textarea','Conteúdo e observações...',null,item.description || 'Adicionar descrição')}`;
  } else {
    body = `${commonMeta}
      ${equipmentInlineField('Descrição','description',item.description,'textarea','Conteúdo e observações...',null,item.description || 'Adicionar descrição')}`;
  }

  return `<article class="equipment-card ${collapsed ? 'is-collapsed' : ''}" data-equipment-card="${esc(item.id)}" data-equipment-category="${category}" data-details-collapsed="${collapsed}" data-sheet-sort-item data-sheet-sort-scope="inventory-${category}">
    <header class="equipment-card-head">
      <div class="equipment-name-field">${name}</div>
      <div class="equipment-card-actions">
        <button type="button" class="sheet-drag-handle equipment-drag-handle" data-sheet-drag-handle draggable="true" aria-label="Reordenar ${esc(item.name || 'equipamento')}" aria-keyshortcuts="ArrowUp ArrowDown" title="Arrastar para reordenar; use as setas para mover com o teclado">${sixDotsIcon()}</button>
        <button type="button" class="equipment-collapse-toggle" data-equipment-collapse aria-expanded="${!collapsed}" aria-label="${collapsed ? 'Mostrar informações' : 'Ocultar informações'}" title="${collapsed ? 'Mostrar informações' : 'Ocultar informações'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
        <button type="button" class="remove-entry" data-remove-equipment="${esc(item.id)}" aria-label="Remover ${esc(item.name || 'equipamento')}" title="Remover item">${trashIconSvg()}</button>
      </div>
    </header>
    <div class="equipment-card-body" ${collapsed ? 'hidden' : ''}>${body}</div>
  </article>`;
}

function markdownInline(source) {
  let html = esc(source);
  const protectedParts = [];
  const protect = value => {
    const token = `\uE000MD${protectedParts.length}\uE001`;
    protectedParts.push(value);
    return token;
  };

  html = html.replace(/`([^`]+)`/g, (_, code) => protect(`<code>${code}</code>`));
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) =>
    protect(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`));
  html = html.replace(/\[\[([^\[\]]+)\]\]/g, (_, trait) => protect(`<span class="ability-trait markdown-inline-trait">${trait}</span>`));
  html = html.replace(/(?<!\[)\[([^\[\]]+)\](?!\])/g, (_, trait) => protect(`<span class="ability-trait markdown-inline-trait">${trait}</span>`));
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>')
    .replace(/(?<!_)_([^_\n]+)_(?!_)/g, '<em>$1</em>');
  return html.replace(/\uE000MD(\d+)\uE001/g, (_, index) => protectedParts[Number(index)] ?? '');
}

function markdownHtml(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let index = 0;
  const isBlank = line => !line.trim();
  const isFence = line => /^\s*```/.test(line);
  const isHeading = line => /^\s{0,3}#{1,6}\s+/.test(line);
  const isRule = line => /^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(line);
  const isQuote = line => /^\s{0,3}>/.test(line);
  const listMatch = line => line.match(/^\s{0,3}([-+*]|\d+[.)])\s+(.+)$/);
  const isTableDivider = line => /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
  const tableCells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim());

  while (index < lines.length) {
    const line = lines[index];
    if (isBlank(line)) { index += 1; continue; }

    if (isFence(line)) {
      const language = line.trim().slice(3).trim().split(/\s+/)[0] || '';
      const code = [];
      index += 1;
      while (index < lines.length && !isFence(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index += 1;
      const languageClass = /^[a-z0-9_-]{1,24}$/i.test(language) ? ` class="language-${esc(language)}"` : '';
      blocks.push(`<pre><code${languageClass}>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }

    if (isRule(line)) { blocks.push('<hr>'); index += 1; continue; }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${markdownInline(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }

    if (index + 1 < lines.length && line.includes('|') && isTableDivider(lines[index + 1])) {
      const headers = tableCells(line);
      const alignments = tableCells(lines[index + 1]).map(cell => cell.startsWith(':') && cell.endsWith(':') ? 'center' : cell.endsWith(':') ? 'right' : cell.startsWith(':') ? 'left' : '');
      const rows = [];
      index += 2;
      while (index < lines.length && !isBlank(lines[index]) && lines[index].includes('|')) rows.push(tableCells(lines[index++]));
      const headerHtml = headers.map((cell, cellIndex) => `<th${alignments[cellIndex] ? ` style="text-align:${alignments[cellIndex]}"` : ''}>${markdownInline(cell)}</th>`).join('');
      const bodyHtml = rows.map(row => `<tr>${headers.map((_, cellIndex) => `<td${alignments[cellIndex] ? ` style="text-align:${alignments[cellIndex]}"` : ''}>${markdownInline(row[cellIndex] || '')}</td>`).join('')}</tr>`).join('');
      blocks.push(`<div class="markdown-table-wrap"><table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`);
      continue;
    }

    if (isQuote(line)) {
      const quote = [];
      while (index < lines.length && isQuote(lines[index])) quote.push(markdownInline(lines[index++].replace(/^\s{0,3}>\s?/, '')));
      blocks.push(`<blockquote>${quote.join('<br>')}</blockquote>`);
      continue;
    }

    const firstList = listMatch(line);
    if (firstList) {
      const ordered = /^\d/.test(firstList[1]);
      const items = [];
      while (index < lines.length) {
        const match = listMatch(lines[index]);
        if (!match || /^\d/.test(match[1]) !== ordered) break;
        items.push(`<li>${markdownInline(match[2])}</li>`);
        index += 1;
      }
      blocks.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }

    const paragraph = [];
    while (index < lines.length && !isBlank(lines[index]) && !isFence(lines[index]) && !isHeading(lines[index]) && !isRule(lines[index]) && !isQuote(lines[index]) && !listMatch(lines[index])) {
      paragraph.push(markdownInline(lines[index++]));
    }
    if (paragraph.length) blocks.push(`<p>${paragraph.join('<br>')}</p>`);
    else index += 1;
  }
  return blocks.join('');
}

export function updateHistoryPreview(panel, value) {
  const preview = panel?.querySelector('[data-history-preview]');
  if (preview) preview.innerHTML = markdownHtml(String(value || '').trim() ? value : '*Escreva a história do personagem...*');
}

function renderAbilityTraits(value) {
  const traits = String(value || '').split(/[;,]/).map(item => item.trim()).filter(Boolean).slice(0, 20);
  return traits.length ? traits.map(trait => `<span class="ability-trait">${markdownInline(trait.slice(0, 100))}</span>`).join('') : '<span class="ability-traits-empty">Sem traços</span>';
}

function entryDefaultName(kind) {
  return ({ powers: 'Novo poder', rituals: 'Novo ritual', parameters: 'Novo Parâmetro', traumas: 'Novo Trauma' })[kind] || 'Novo item';
}

function renderAbilityCard(item, kind) {
  const expanded = typeof item.expanded === 'boolean' ? item.expanded : true;
  const name = item.name || entryDefaultName(kind);
  const label = kind === 'powers' ? 'poder' : 'ritual';
  return `<article class="sheet-entry-card ability-card" data-entry-card="${esc(item.id)}" data-entry-kind="${kind}" data-entry-expanded="${expanded}" data-sheet-sort-item data-sheet-sort-scope="${kind}">
    <header class="ability-card-heading">
      <div class="ability-inline-fields">
        <div class="ability-inline-field ability-name-field">
          <button type="button" class="ability-inline-trigger ability-title-render" data-entry-inline-trigger="name" aria-label="Editar nome do ${label}"><span data-entry-name-preview>${markdownInline(name)}</span></button>
          <input type="text" class="ability-inline-editor" data-inline-entry-editor="name" maxlength="140" placeholder="Nome do ${label}" hidden>
          <input type="hidden" data-entry-field="name" value="${esc(item.name)}">
        </div>
        <div class="ability-inline-field ability-traits-field">
          <button type="button" class="ability-inline-trigger ability-traits-trigger" data-entry-inline-trigger="traits" aria-label="Editar traços do ${label}"><span class="ability-traits" data-entry-traits-preview>${renderAbilityTraits(item.traits)}</span></button>
          <input type="text" class="ability-inline-editor" data-inline-entry-editor="traits" maxlength="500" placeholder="Traços separados por vírgula ou ponto e vírgula" hidden>
          <input type="hidden" data-entry-field="traits" value="${esc(item.traits || '')}">
        </div>
      </div>
      <div class="ability-heading-actions">
        <button type="button" class="sheet-drag-handle" data-sheet-drag-handle draggable="true" aria-label="Reordenar ${label}" aria-keyshortcuts="ArrowUp ArrowDown" title="Arrastar para reordenar; use as setas para mover com o teclado">${sixDotsIcon()}</button>
        <button type="button" class="ability-expand-button" data-entry-expand="${esc(item.id)}" aria-expanded="${expanded}" aria-label="${expanded ? 'Recolher' : 'Expandir'} ${label}" title="${expanded ? 'Recolher' : 'Expandir'} ${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
        <button type="button" class="remove-entry" data-remove-entry="${esc(item.id)}" data-entry-kind="${kind}" aria-label="Remover ${label}" title="Remover">${trashIconSvg()}</button>
      </div>
    </header>
    <div class="ability-card-content" data-entry-content ${expanded ? '' : 'hidden'}>
      <div class="ability-inline-field ability-description-field">
        <div class="ability-inline-trigger ability-description-trigger" role="button" tabindex="0" data-entry-inline-trigger="description" aria-label="Editar descrição do ${label}"><div class="ability-description" data-entry-description-preview>${markdownHtml(item.description || '*Clique para adicionar uma descrição.*')}</div></div>
        <textarea class="ability-inline-editor ability-description-editor" data-inline-entry-editor="description" rows="6" maxlength="6000" placeholder="Descrição com Markdown..." hidden></textarea>
        <input type="hidden" data-entry-field="description" value="${esc(item.description || '')}">
      </div>
    </div>
  </article>`;
}

function renderNamedEntryCard(item, kind) {
  const expanded = typeof item.expanded === 'boolean' ? item.expanded : true;
  const label = kind === 'parameters' ? 'parâmetro' : 'trauma';
  const defaultName = entryDefaultName(kind);
  return `<article class="sheet-entry-card ability-card named-entry-card" data-entry-card="${esc(item.id)}" data-entry-kind="${kind}" data-entry-expanded="${expanded}" data-sheet-sort-item data-sheet-sort-scope="${kind}">
    <header class="ability-card-heading">
      <div class="ability-inline-field ability-name-field">
        <button type="button" class="ability-inline-trigger ability-title-render" data-entry-inline-trigger="name" aria-label="Editar nome do ${label}"><span data-entry-name-preview>${markdownInline(item.name || defaultName)}</span></button>
        <input type="text" class="ability-inline-editor" data-inline-entry-editor="name" maxlength="140" placeholder="Nome do ${label}" hidden>
        <input type="hidden" data-entry-field="name" value="${esc(item.name || '')}">
      </div>
      <div class="ability-heading-actions">
        <button type="button" class="sheet-drag-handle" data-sheet-drag-handle draggable="true" aria-label="Reordenar ${label}" aria-keyshortcuts="ArrowUp ArrowDown" title="Arrastar para reordenar; use as setas para mover com o teclado">${sixDotsIcon()}</button>
        <button type="button" class="ability-expand-button" data-entry-expand="${esc(item.id)}" aria-expanded="${expanded}" aria-label="${expanded ? 'Recolher' : 'Expandir'} ${label}" title="${expanded ? 'Recolher' : 'Expandir'} ${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
        <button type="button" class="remove-entry" data-remove-entry="${esc(item.id)}" data-entry-kind="${kind}" aria-label="Remover ${label}" title="Remover">${trashIconSvg()}</button>
      </div>
    </header>
    <div class="ability-card-content" data-entry-content ${expanded ? '' : 'hidden'}>
      <div class="ability-inline-field ability-description-field">
        <div class="ability-inline-trigger ability-description-trigger" role="button" tabindex="0" data-entry-inline-trigger="description" aria-label="Editar descrição do ${label}"><div class="ability-description" data-entry-description-preview>${markdownHtml(item.description || '*Clique para adicionar uma descrição.*')}</div></div>
        <textarea class="ability-inline-editor ability-description-editor" data-inline-entry-editor="description" rows="5" maxlength="6000" placeholder="Descrição com Markdown..." hidden></textarea>
        <input type="hidden" data-entry-field="description" value="${esc(item.description || '')}">
      </div>
    </div>
  </article>`;
}

export function updateAbilityCardPreview(card) {
  if (!card) return;
  const get = key => card.querySelector(`[data-entry-field="${key}"]`)?.value || '';
  const name = card.querySelector('[data-entry-name-preview]');
  const traits = card.querySelector('[data-entry-traits-preview]');
  const description = card.querySelector('[data-entry-description-preview]');
  const kind = card.dataset.entryKind;
  if (name) name.innerHTML = markdownInline(get('name') || entryDefaultName(kind));
  if (traits) traits.innerHTML = renderAbilityTraits(get('traits'));
  if (description) description.innerHTML = markdownHtml(get('description') || '*Clique para adicionar uma descrição.*');
}

function renderEntryGridIcon(columns) {
  return `<span class="entry-grid-toggle-icon" style="--entry-grid-columns:${columns}" aria-hidden="true">${Array.from({ length: columns }, () => '<span></span>').join('')}</span>`;
}

function renderEntrySection(title, kind, entries) {
  const renderer = ['parameters', 'traumas'].includes(kind) ? renderNamedEntryCard : renderAbilityCard;
  const hasGridToggle = ['powers', 'rituals'].includes(kind);
  const columns = hasGridToggle ? getEntryGridColumns(kind) : 1;
  const gridToggle = hasGridToggle
    ? `<button type="button" class="entry-grid-toggle" data-entry-grid-toggle="${kind}" data-columns="${columns}" aria-label="Alternar visualização: ${columns} colunas" aria-pressed="${columns === 3}" title="Visualização em ${columns} colunas">${renderEntryGridIcon(columns)}</button>`
    : '';
  return `<section class="sheet-panel" data-entry-section="${kind}"><div class="sheet-panel-heading"><h2>${title}</h2><div class="sheet-entry-heading-actions">${gridToggle}<button type="button" class="add-entry" data-add-entry="${kind}">+ Adicionar</button></div></div><div class="sheet-entry-list" data-entry-list="${kind}" data-entry-columns="${columns}" style="--entry-columns:${columns}">${entries.length ? entries.map(item => renderer(item, kind)).join('') : `<div class="sheet-empty">Nenhum item cadastrado.</div>`}</div></section>`;
}

function inventorySegmentCount(used, capacity) {
  const limit = number(capacity, 1, 1, 9999);
  const filled = number(used, 0, 0, 9999);
  return Math.max(1, limit, filled);
}

export function renderInventorySegments(used, capacity) {
  const limit = number(capacity, 1, 1, 9999);
  const filled = number(used, 0, 0, 9999);
  const count = inventorySegmentCount(filled, limit);
  return Array.from({ length: count }, (_, index) => {
    const classes = ['inventory-capacity-segment'];
    if (index < filled) classes.push('is-filled');
    if (index >= limit) classes.push('is-overflow');
    return `<span class="${classes.join(' ')}" aria-hidden="true"></span>`;
  }).join('');
}

export function renderSheetEditor(character, container, activeTab = 'character-tab') {
  const sheet = normalizeSheetData(character.sheetData, character.name);
  character.sheetData = sheet;
  const defense = calculateDefenses(sheet);
  const agents = [ ['','Selecionar classe'], ['Combatente','Combatente'], ['Especialista','Especialista'], ['Exorcista','Exorcista'], ['Monstruoso','Monstruoso'], ['Ocultista','Ocultista'] ];
  const orgs = [ ['','Selecionar organização'], ['Instituto','Instituto'], ['EMPAP','EMPAP'], ['ABIN','ABIN'], ['Paralink','Paralink'], ['Sexto Círculo','Sexto Círculo'] ];
  const weaponItems = sheet.inventory.filter(item => item.category === 'weapon');
  const armorItems = sheet.inventory.filter(item => item.category === 'armor');
  const supplies = sheet.inventory.filter(item => item.category === 'supply');
  const skillGroups = `<div class="skill-top-groups">${renderSkillGroup(SKILL_GROUPS[0], sheet, 'skill-group-resistances')}${renderSkillGroup(SKILL_GROUPS[1], sheet, 'skill-group-equipment')}</div>${renderSkillGroup(SKILL_GROUPS[2], sheet, 'skill-group-specialties')}`;
  const tab = id => activeTab === id ? ' active' : '';
  const tabAttributes = id => `role="tab" aria-selected="${activeTab === id}" aria-controls="${id}" tabindex="${activeTab === id ? '0' : '-1'}"`;
  container.innerHTML = `
    <header class="sheet-appbar">
      <button class="sheet-back" type="button" data-sheet-back aria-label="Voltar à biblioteca"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg><span>Biblioteca</span></button>
      <div class="sheet-appbar-title"><div class="sheet-appbar-copy"><strong id="sheet-title-name">${esc(sheet.characterName || character.name)}</strong><span>${character.kind === 'threat' ? 'AMEAÇA' : 'AGENTE'} <i>·</i> <span id="sheet-save-status">Salvando...</span></span></div></div>
      <div class="sheet-appbar-actions"><button type="button" class="sheet-quiet-button" data-sheet-export>Exportar</button></div>
    </header>
    <nav class="sheet-tabs" role="tablist" aria-label="Seções da ficha" aria-orientation="horizontal">
      <button type="button" class="sheet-tab${tab('character-tab')}" id="character-tab-tab-button" data-sheet-tab="character-tab" ${tabAttributes('character-tab')}>Ficha</button>
      <button type="button" class="sheet-tab${tab('inventory-tab')}" id="inventory-tab-tab-button" data-sheet-tab="inventory-tab" ${tabAttributes('inventory-tab')}>Inventário</button>
      <button type="button" class="sheet-tab${tab('powers-tab')}" id="powers-tab-tab-button" data-sheet-tab="powers-tab" ${tabAttributes('powers-tab')}>Poderes</button>
      <button type="button" class="sheet-tab${tab('rituals-tab')}" id="rituals-tab-tab-button" data-sheet-tab="rituals-tab" ${tabAttributes('rituals-tab')}>Rituais</button>
      <button type="button" class="sheet-tab${tab('profile-tab')}" id="profile-tab-tab-button" data-sheet-tab="profile-tab" ${tabAttributes('profile-tab')}>Perfil</button>
    </nav>
    <form id="sheet-editor-form" class="sheet-editor-form" autocomplete="off">
      <section id="character-tab" role="tabpanel" aria-labelledby="character-tab-tab-button" tabindex="0" class="sheet-tab-panel${activeTab === 'character-tab' ? ' active' : ''}" data-sheet-panel ${activeTab !== 'character-tab' ? 'hidden' : ''}>
        <div class="sheet-character-grid">
          <section class="sheet-character-column identity-column"><section class="sheet-panel identity-panel"><div class="sheet-panel-heading"><h2>Identidade</h2></div>
            <div class="identity-id-card"><div class="identity-portrait-frame">${renderIdentityPortrait(character, container)}</div></div>
            <div class="identity-field-stack">
              ${identityItem('Nome completo','fullName',sheet.fullName,'text',null,'Adicionar nome completo')}
              ${identityItem('Identificação','characterName',sheet.characterName,'text',null,'Adicionar identificação')}
              ${identityItem('Classe','characterClass',sheet.characterClass,'text',agents,'Selecionar classe')}
              ${identityItem('Organização','organization',sheet.organization,'text',orgs,'Selecionar organização')}
              ${identityItem('Ocupação','occupation',sheet.occupation,'text',null,'Adicionar ocupação')}
              ${identityItem('Evolução','evolution',sheet.evolution,'number',null,'Adicionar evolução')}
            </div>
          </section></section>
          <section class="sheet-character-column resources-column">
            ${resourceCard('Ferimentos','resourceOne',sheet.resourceOneNormal,sheet.resourceOneChronic,'resourceOneHurtAt',sheet.resourceOneHurtAt,'Machucado','resourceOneUnconscious',sheet.resourceOneUnconscious,'Inconsciente','resourceOneDeadAt',sheet.resourceOneDeadAt,'Morto')}
            ${resourceCard('Estresses','resourceTwo',sheet.resourceTwoNormal,sheet.resourceTwoChronic,'resourceTwoStressedAt',sheet.resourceTwoStressedAt,'Estressado','resourceTwoUnconscious',sheet.resourceTwoUnconscious,'Enlouquecendo','resourceTwoInsaneAt',sheet.resourceTwoInsaneAt,'Insano')}
            <section class="sheet-panel defense-panel"><div class="sheet-panel-heading"><h2>Defesas</h2></div>
              <div class="defense-values"><div><span>Evasão</span><strong id="sheet-evasion">${defense.evasion}</strong></div><div><span>Proteção</span><strong id="sheet-protection">${defense.protection}</strong></div><div><span>Convicção</span><strong id="sheet-conviction">${defense.conviction}</strong></div></div>
              <div class="defense-options"><button type="button" class="defense-toggle-button ${sheet.defenseActive ? 'is-active' : ''}" data-sheet-toggle="defenseActive" aria-pressed="${sheet.defenseActive}">Defesas ativas</button><button type="button" class="defense-toggle-button ${sheet.defletirActive ? 'is-active' : ''}" data-sheet-toggle="defletirActive" aria-pressed="${sheet.defletirActive}">Defletir</button><button type="button" class="defense-toggle-button ${sheet.apararActive ? 'is-active' : ''}" data-sheet-toggle="apararActive" aria-pressed="${sheet.apararActive}">Aparar</button></div>
            </section>
          </section>
          <section class="sheet-character-column skills-column"><section class="sheet-panel skills-sheet-panel"><div class="sheet-panel-heading"><h2>Perícias</h2><span class="sheet-hint">Treinamento I–V</span></div>${skillGroups}</section></section>
        </div>
      </section>
      <section id="inventory-tab" role="tabpanel" aria-labelledby="inventory-tab-tab-button" tabindex="0" class="sheet-tab-panel${activeTab === 'inventory-tab' ? ' active' : ''}" data-sheet-panel ${activeTab !== 'inventory-tab' ? 'hidden' : ''}>
        <section class="sheet-panel inventory-panel"><div class="sheet-panel-heading inventory-heading"><div class="inventory-summary"><span class="inventory-used" id="inventory-used">${sheet.inventory.reduce((sum,item)=>sum+(item.spaces||0),0)} / ${calculateInventoryCapacity(sheet)} espaços ocupados</span><div class="inventory-capacity-track" role="img" aria-label="${sheet.inventory.reduce((sum,item)=>sum+(item.spaces||0),0)} espaços usados de ${calculateInventoryCapacity(sheet)} disponíveis"><div class="inventory-capacity-segments" data-inventory-progress style="--inventory-capacity:${inventorySegmentCount(sheet.inventory.reduce((sum,item)=>sum+(item.spaces||0),0), calculateInventoryCapacity(sheet))}">${renderInventorySegments(sheet.inventory.reduce((sum,item)=>sum+(item.spaces||0),0), calculateInventoryCapacity(sheet))}</div></div></div></div>
          <div class="equipment-grid">
            <section class="equipment-group"><div class="equipment-group-heading"><h3>Armas</h3><button type="button" class="add-entry" data-add-equipment="weapon">+ Adicionar</button></div>${weaponItems.length ? weaponItems.map(renderEquipmentCard).join('') : '<div class="sheet-empty">Nenhuma arma cadastrada.</div>'}</section>
            <section class="equipment-group"><div class="equipment-group-heading"><h3>Armaduras e escudos</h3><button type="button" class="add-entry" data-add-equipment="armor">+ Adicionar</button></div>${armorItems.length ? armorItems.map(renderEquipmentCard).join('') : '<div class="sheet-empty">Nenhuma armadura ou escudo cadastrado.</div>'}</section>
            <section class="equipment-group"><div class="equipment-group-heading"><h3>Suprimentos</h3><button type="button" class="add-entry" data-add-equipment="supply">+ Adicionar</button></div>${supplies.length ? supplies.map(renderEquipmentCard).join('') : '<div class="sheet-empty">Nenhum suprimento cadastrado.</div>'}
              <div class="equipment-subgroup-heading"><h4>Acessórios</h4><button type="button" class="add-entry" data-add-equipment="accessory">+ Adicionar</button></div>
              ${sheet.inventory.filter(item => item.category === 'accessory').length ? sheet.inventory.filter(item => item.category === 'accessory').map(renderEquipmentCard).join('') : '<div class="sheet-empty">Nenhum acessório cadastrado.</div>'}
            </section>
          </div>
        </section>
      </section>
      <section id="powers-tab" role="tabpanel" aria-labelledby="powers-tab-tab-button" tabindex="0" class="sheet-tab-panel${activeTab === 'powers-tab' ? ' active' : ''}" data-sheet-panel ${activeTab !== 'powers-tab' ? 'hidden' : ''}>${renderEntrySection('Poderes','powers',sheet.powers)}</section>
      <section id="rituals-tab" role="tabpanel" aria-labelledby="rituals-tab-tab-button" tabindex="0" class="sheet-tab-panel${activeTab === 'rituals-tab' ? ' active' : ''}" data-sheet-panel ${activeTab !== 'rituals-tab' ? 'hidden' : ''}>${renderEntrySection('Rituais','rituals',sheet.rituals)}</section>
      <section id="profile-tab" role="tabpanel" aria-labelledby="profile-tab-tab-button" tabindex="0" class="sheet-tab-panel${activeTab === 'profile-tab' ? ' active' : ''}" data-sheet-panel ${activeTab !== 'profile-tab' ? 'hidden' : ''}>
        <div class="profile-grid">
          <div class="profile-side-sections">${renderEntrySection('Parâmetros','parameters',sheet.parameters)}${renderEntrySection('Traumas','traumas',sheet.traumas)}</div>
          <section class="sheet-panel history-panel" data-history-panel>
            <div class="sheet-panel-heading"><h2>História</h2><span class="history-edit-hint">Clique no texto para editar</span></div>
            <div class="history-render-trigger" data-history-trigger role="button" tabindex="0" aria-label="Editar história do personagem">
              <article class="history-rendered-content" data-history-preview>${markdownHtml(String(sheet.history || '').trim() ? sheet.history : '*Escreva a história do personagem...*')}</article>
            </div>
            <textarea class="history-textarea" data-sheet-field="history" data-history-editor rows="18" maxlength="16000" placeholder="Escreva a história do personagem..." hidden>${esc(sheet.history)}</textarea>
          </section>
        </div>
      </section>
    </form>
    <footer class="sheet-editor-footer"><span>Ficha salva automaticamente neste dispositivo</span><span>A&amp;A Fichas · Modelo baseado na ficha da extensão Owlbear</span></footer>`;
  updateSheetEditorDerived(container, sheet);
}

export function readSheetEditor(container, previousData = {}) {
  const sheet = { ...normalizeSheetData(previousData) };
  for (const input of container.querySelectorAll('[data-sheet-field]')) {
    const key = input.dataset.sheetField;
    sheet[key] = input.type === 'checkbox' ? input.checked : input.type === 'number' ? number(input.value, 0, Number(input.min || 0), Number(input.max || 9999)) : input.value;
  }
  for (const button of container.querySelectorAll('[data-sheet-toggle]')) {
    sheet[button.dataset.sheetToggle] = button.getAttribute('aria-pressed') === 'true';
  }
  for (const prefix of ['resourceOne','resourceTwo']) {
    const normal = container.querySelector(`[data-resource-normal="${prefix}"]`);
    if (normal) {
      sheet[`${prefix}Normal`] = number(normal.value, sheet[`${prefix}Normal`] || 0, 0, 9999);
    } else {
      const current = container.querySelector(`[data-resource-current="${prefix}"]`);
      if (current) {
        const total = number(current.textContent, (sheet[`${prefix}Normal`] || 0) + (sheet[`${prefix}Chronic`] || 0), 0, 9999);
        sheet[`${prefix}Normal`] = Math.max(0, total - number(sheet[`${prefix}Chronic`], 0, 0, 9999));
      }
    }
  }
  sheet.skills = ALL_SKILLS.map(skill => ({ ...skill, rank: number(container.querySelector(`[data-skill-rank="${skill.id}"]`)?.value, 1, 1, 5) }));
  sheet.inventorySpaces = calculateInventoryCapacity(sheet);
  sheet.inventory = [...container.querySelectorAll('[data-equipment-card]')].map(card => {
    const item = sheet.inventory.find(entry => entry.id === card.dataset.equipmentCard) || {};
    const value = key => card.querySelector(`[data-equipment-field="${key}"]`);
    const get = key => {
      const input = value(key);
      if (!input) return item[key] ?? '';
      if (input.type === 'checkbox') return input.checked;
      if (input.type === 'number') {
        const parsed = Number.parseInt(input.value, 10);
        const min = Number.isFinite(Number(input.min)) ? Number(input.min) : -999;
        const max = Number.isFinite(Number(input.max)) ? Number(input.max) : 999;
        return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : (item[key] ?? 0);
      }
      return input.value;
    };
    const armorKind = get('armorKind') || item.armorKind;
    return { ...item, id: card.dataset.equipmentCard, category: card.dataset.equipmentCategory, detailsCollapsed: card.dataset.detailsCollapsed === 'true', name: get('name'), spaces: number(get('spaces'),0,0,9999), description: get('description'), equipped: get('equipped'), compatibleWith: get('compatibleWith'), skill: get('skill'), damage: get('damage'), critical: get('critical'), defletir: signed(get('defletir')), aparar: signed(get('aparar')), reactionActive: get('reactionActive'), armorKind, evasionBase: String(get('evasionBase') ?? item.evasionBase ?? '0').trim().slice(0, 100), protectionBase: String(get('protectionBase') ?? item.protectionBase ?? '0').trim().slice(0, 100), evasionBonus: signed(get('evasionBonus'), item.evasionBonus || 0), protectionBonus: signed(get('protectionBonus'), item.protectionBonus || 0), activeEvasion: signed(get('activeEvasion')), activeProtection: signed(get('activeProtection')), usesEnabled: get('usesEnabled'), uses: get('uses') };
  });
  for (const key of ['powers','rituals']) {
    sheet[key] = [...container.querySelectorAll(`[data-entry-card][data-entry-kind="${key}"]`)].map(card => ({
      id: card.dataset.entryId || card.dataset.entryCard,
      name: card.querySelector('[data-entry-field="name"]')?.value.trim() || '',
      traits: card.querySelector('[data-entry-field="traits"]')?.value || '',
      description: card.querySelector('[data-entry-field="description"]')?.value || '',
      expanded: card.dataset.entryExpanded === 'true'
    }));
  }
  for (const key of ['parameters','traumas']) {
    sheet[key] = [...container.querySelectorAll(`[data-entry-card][data-entry-kind="${key}"]`)].map(card => ({
      id: card.dataset.entryCard,
      name: card.querySelector('[data-entry-field="name"]')?.value.trim() || '',
      description: card.querySelector('[data-entry-field="description"]')?.value || '',
      expanded: card.dataset.entryExpanded === 'true'
    }));
  }
  return normalizeSheetData(sheet, sheet.characterName);
}

export function updateSheetEditorDerived(container, sheetInput) {
  const sheet = normalizeSheetData(sheetInput, sheetInput.characterName);
  const defense = calculateDefenses(sheet);
  const evasion = container.querySelector('#sheet-evasion');
  const protection = container.querySelector('#sheet-protection');
  const conviction = container.querySelector('#sheet-conviction');
  if (evasion) {
    evasion.textContent = defense.evasion;
    evasion.classList.toggle('has-three-digits', Math.abs(defense.evasion) >= 100);
  }
  if (protection) {
    protection.textContent = defense.protection;
    protection.classList.toggle('has-three-digits', Math.abs(defense.protection) >= 100);
  }
  if (conviction) {
    conviction.textContent = defense.conviction;
    conviction.classList.toggle('has-three-digits', Math.abs(defense.conviction) >= 100);
  }
  for (const [prefix,currentKey,chronicKey,maxKey,barMaxKey] of [
    ['resourceOne','resourceOneNormal','resourceOneChronic','resourceOneDeadAt','resourceOneUnconscious'],
    ['resourceTwo','resourceTwoNormal','resourceTwoChronic','resourceTwoInsaneAt','resourceTwoUnconscious']
  ]) {
    const current = sheet[currentKey], chronic = sheet[chronicKey], max = Math.max(1,sheet[maxKey]);
    const barMax = Math.max(1,sheet[barMaxKey]);
    const total = current + chronic;
    const readout = container.querySelector(`[data-resource-current="${prefix}"]`);
    const normalInput = container.querySelector(`[data-resource-normal="${prefix}"]`);
    const totalReadout = container.querySelector(`[data-resource-total="${prefix}"]`);
    const progress = container.querySelector(`[data-resource-progress="${prefix}"]`);
    if (readout) readout.textContent = total;
    if (normalInput) normalInput.value = String(current);
    if (totalReadout) { totalReadout.innerHTML = `${total} <small>/ ${max}</small>`; totalReadout.setAttribute('aria-label', `${total} de ${max} ${prefix === 'resourceOne' ? 'ferimentos' : 'estresses'}`); }
    if (progress) progress.style.width = `${Math.min(100,total/barMax*100)}%`;
    const resourceCard = container.querySelector(`[data-resource-card="${prefix}"]`);
    if (resourceCard) resourceCard.classList.toggle('past-warning-threshold', total >= barMax);
    for (const button of container.querySelectorAll(`[data-resource-step="${prefix}"]`)) {
      const delta = Number(button.dataset.delta || 0);
      button.disabled = delta < 0 ? current <= 0 : total >= max;
    }
  }
  for (const key of ['defenseActive','defletirActive','apararActive']) {
    const button = container.querySelector(`[data-sheet-toggle="${key}"]`);
    if (button) {
      const active = Boolean(sheet[key]);
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('is-active', active);
    }
  }
  const used = sheet.inventory.reduce((sum,item)=>sum+(Number(item.spaces)||0),0);
  const capacity = calculateInventoryCapacity(sheet);
  const usedOutput = container.querySelector('#inventory-used');
  if (usedOutput) usedOutput.textContent = `${used} / ${capacity} espaços`;
  const inventoryTrack = container.querySelector('.inventory-capacity-track');
  if (inventoryTrack) inventoryTrack.setAttribute('aria-label', `${used} espaços usados de ${capacity} disponíveis`);
  const inventoryProgress = container.querySelector('[data-inventory-progress]');
  if (inventoryProgress) {
    inventoryProgress.style.setProperty('--inventory-capacity', String(inventorySegmentCount(used, capacity)));
    inventoryProgress.innerHTML = renderInventorySegments(used, capacity);
  }
}

export function createEquipmentEntry(category) {
  const id = uid('item');
  if (category === 'weapon') return { id, category, name: '', spaces: 1, description: '', detailsCollapsed: false, equipped: true, skill: 'armas-simples', damage: '', critical: '1', defletir: 0, aparar: 0, reactionActive: false };
  if (category === 'armor') return { id, category, armorKind: 'armadura', name: '', spaces: 1, description: '', detailsCollapsed: false, equipped: false, evasionBase: 4, protectionBase: 0, evasionBonus: 0, protectionBonus: 0, activeEvasion: 0, activeProtection: 0 };
  if (category === 'accessory') return { id, category, name: '', spaces: 1, description: '', compatibleWith: '', detailsCollapsed: false, equipped: false, usesEnabled: false, uses: '' };
  return { id, category: 'supply', name: '', spaces: 1, description: '', detailsCollapsed: false, equipped: true, usesEnabled: false, uses: '' };
}

export function createSheetEntry(kind) {
  const id = uid('entry');
  return ['powers','rituals'].includes(kind) ? { id, name: '', traits: '', description: '', expanded: true } : { id, name: '', description: '', expanded: true };
}
