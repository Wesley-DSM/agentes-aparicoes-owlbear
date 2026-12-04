export const CONTENT_FORMAT = 'aa-fichas-content';
export const CONTENT_VERSION = 1;
export const CONTENT_STORAGE_KEY = 'content-library';
export const EMPTY_CONTENT_LIBRARY = Object.freeze({
  format: CONTENT_FORMAT,
  version: CONTENT_VERSION,
  metadata: { game: 'Agentes & Aparições', bookVersion: '', note: '' },
  powers: [],
  rituals: [],
  equipment: []
});

const MAX_ITEMS = 2000;
const MAX_TEXT = 20000;
const LIST_KEYS = ['powers', 'rituals', 'equipment'];

function cleanText(value, limit = MAX_TEXT) {
  return String(value ?? '').trim().slice(0, limit);
}

function makeId(prefix = 'item') {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

function validateItem(item, listKey) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Um item de ${listKey} não é válido.`);
  const id = cleanText(item.id, 120);
  const name = cleanText(item.name, 160);
  if (!id) throw new Error(`Todo item de ${listKey} precisa ter identificador.`);
  if (item._delete === true) return { id, _delete: true };
  if (!name) throw new Error(`Todo item de ${listKey} precisa ter nome.`);
  const result = { ...item, id, name };
  delete result._delete;
  for (const key of ['description', 'traits', 'className', 'group', 'type', 'duration', 'range', 'target']) {
    if (result[key] != null) result[key] = cleanText(result[key], MAX_TEXT);
  }
  if (result.data != null && (typeof result.data !== 'object' || Array.isArray(result.data))) {
    throw new Error(`Os dados técnicos de “${name}” não são válidos.`);
  }
  if (result.modifications != null) {
    if (!Array.isArray(result.modifications) || result.modifications.length > 100) throw new Error(`As modificações de “${name}” não são válidas.`);
    result.modifications = result.modifications.map(mod => {
      if (!mod || typeof mod !== 'object' || !cleanText(mod.name, 120)) throw new Error(`Uma modificação de “${name}” está inválida.`);
      return {
        ...mod,
        name: cleanText(mod.name, 120),
        description: cleanText(mod.description, MAX_TEXT),
        requirements: cleanText(mod.requirements, 300),
        circles: clampInteger(mod.circles, 0, 99, 0)
      };
    });
  }
  if (listKey === 'equipment') {
    if (!['weapon', 'armor', 'shield', 'supply', 'accessory'].includes(result.type)) throw new Error(`O equipamento “${name}” tem um tipo desconhecido.`);
    result.data = result.data || {};
  }
  if (listKey === 'rituals') {
    result.circles = clampInteger(result.circles, 0, 99, 0);
  }
  return result;
}

function clampInteger(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, Math.round(number))) : fallback;
}

export function validateContentBundle(data) {
  if (!data || typeof data !== 'object' || data.format !== CONTENT_FORMAT || data.version !== CONTENT_VERSION) {
    throw new Error('Este arquivo não é um conteúdo compatível do A&A Fichas.');
  }
  const mode = data.mode || 'replace';
  if (!['replace', 'merge'].includes(mode)) throw new Error('O modo do arquivo de conteúdo não é reconhecido.');
  const keysPresent = LIST_KEYS.filter(key => Object.prototype.hasOwnProperty.call(data, key));
  if (!keysPresent.length) throw new Error('O arquivo não contém Poderes, Rituais ou Equipamentos.');
  if (mode === 'replace' && keysPresent.length !== LIST_KEYS.length) {
    throw new Error('Um arquivo completo precisa conter as três listas: powers, rituals e equipment.');
  }
  for (const key of keysPresent) {
    if (!Array.isArray(data[key]) || data[key].length > MAX_ITEMS) throw new Error(`A lista ${key} está inválida ou ultrapassa ${MAX_ITEMS} itens.`);
    const seen = new Set();
    for (const raw of data[key]) {
      const item = validateItem(raw, key);
      if (seen.has(item.id)) throw new Error(`O arquivo contém identificadores duplicados em ${key}.`);
      seen.add(item.id);
    }
  }
  if (data.metadata != null && (typeof data.metadata !== 'object' || Array.isArray(data.metadata))) {
    throw new Error('Os metadados do conteúdo estão inválidos.');
  }
  return { mode, keysPresent };
}

export function normalizeContentLibrary(data) {
  const source = data && typeof data === 'object' ? data : EMPTY_CONTENT_LIBRARY;
  const normalized = {
    format: CONTENT_FORMAT,
    version: CONTENT_VERSION,
    metadata: {
      game: cleanText(source.metadata?.game || 'Agentes & Aparições', 120),
      bookVersion: cleanText(source.metadata?.bookVersion, 80),
      source: cleanText(source.metadata?.source, 500),
      note: cleanText(source.metadata?.note, 1000),
      createdAt: cleanText(source.metadata?.createdAt, 80),
      updatedAt: cleanText(source.metadata?.updatedAt, 80),
      sourcePages: source.metadata?.sourcePages && typeof source.metadata.sourcePages === 'object'
        ? {
            powers: cleanText(source.metadata.sourcePages.powers, 40),
            rituals: cleanText(source.metadata.sourcePages.rituals, 40),
            equipment: cleanText(source.metadata.sourcePages.equipment, 40)
          }
        : {},
      migrations: source.metadata?.migrations && typeof source.metadata.migrations === 'object'
        ? {
            alpha08AccessorySpacesV1: Boolean(source.metadata.migrations.alpha08AccessorySpacesV1),
            alpha08WeaponDefenseTraitsV1: Boolean(source.metadata.migrations.alpha08WeaponDefenseTraitsV1)
          }
        : {}
    },
    powers: [],
    rituals: [],
    equipment: []
  };
  for (const key of LIST_KEYS) {
    const values = Array.isArray(source[key]) ? source[key] : [];
    normalized[key] = values.map(item => validateItem(item, key)).filter(item => !item._delete).map(item => {
      if (key !== 'powers') return item;
      return { ...item, description: formatPowerActionDescription(item.description || '') };
    });
  }
  return normalized;
}

export function mergeContentLibrary(current, incoming) {
  const validation = validateContentBundle(incoming);
  const base = normalizeContentLibrary(current || EMPTY_CONTENT_LIBRARY);
  const mode = validation.mode;
  const next = { ...base, metadata: { ...base.metadata, ...(incoming.metadata || {}), updatedAt: new Date().toISOString() } };
  for (const key of validation.keysPresent) {
    const incomingItems = incoming[key].map(item => validateItem(item, key));
    if (mode === 'replace') {
      next[key] = incomingItems.filter(item => !item._delete);
      continue;
    }
    const byId = new Map(next[key].map(item => [item.id, item]));
    for (const item of incomingItems) {
      if (item._delete) byId.delete(item.id);
      else byId.set(item.id, item);
    }
    next[key] = [...byId.values()];
  }
  const normalizedNext = normalizeContentLibrary(next);
  const accessoriesMigrated = migrateAlpha08AccessorySpaces(normalizedNext).library;
  return migrateAlpha08WeaponDefenseTraits(accessoriesMigrated).library;
}

export function makeContentExport(library, mode = 'replace') {
  const normalized = normalizeContentLibrary(library);
  return {
    format: CONTENT_FORMAT,
    version: CONTENT_VERSION,
    mode,
    exportedAt: new Date().toISOString(),
    metadata: normalized.metadata,
    ...(mode === 'replace'
      ? { powers: normalized.powers, rituals: normalized.rituals, equipment: normalized.equipment }
      : {})
  };
}

export function formatPowerActionDescription(source) {
  const excludedHeadings = new Set(['Requisitos', 'Gatilho', 'Sucesso', 'Falha', 'Modificações']);
  return String(source ?? '').replace(/\r\n?/g, '\n').split('\n').map(line => {
    const trimmed = line.trim();
    const heading = trimmed.match(/^\*\*([^*]+)\*\*$/);
    if (heading && !excludedHeadings.has(heading[1].trim())) return `## ${heading[1].trim()}`;
    const italicTraits = trimmed.match(/^\*([^*\n]+)\*$/);
    if (italicTraits) {
      const traits = italicTraits[1].split(/\s*[·,]\s*/).map(value => value.trim()).filter(Boolean);
      if (traits.length) return traits.map(value => `[[${value}]]`).join(' ');
    }
    return line;
  }).join('\n');
}

function formatRitualActionBlocks(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const result = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const title = line.trim().match(/^\*\*([^*]+)\*\*$/);
    if (title) {
      let traitIndex = index + 1;
      while (traitIndex < lines.length && !lines[traitIndex].trim()) traitIndex += 1;
      const traitLine = lines[traitIndex]?.trim().match(/^\*([^*\n]+)\*$/);
      if (traitLine) {
        result.push(`## ${title[1].trim()}`);
        const tags = traitLine[1].split(/\s*[·,]\s*/).map(value => value.trim()).filter(Boolean);
        result.push(tags.map(value => `[[${value}]]`).join(' '));
        index = traitIndex;
        continue;
      }
    }
    result.push(line);
  }
  return result.join('\n');
}

export function formatRitualSheetDescription(source) {
  return formatRitualActionBlocks(source)
    .replace(/^\*\*Modificações\*\*$/gm, '## Modificações')
    .replace(/^\*\*([^*]+)\*\* \(#?\+(\d+)\s+Círculos?(?:\s*·\s*Requisito:\s*([^)]*))?\)$/gm, (_, name, circles, requirement = '') => {
      const circleLabel = `[[+${circles} ${Number(circles) === 1 ? 'Círculo' : 'Círculos'}]]`;
      const requirementLabel = requirement.trim() ? ` [[${requirement.trim()}]]` : '';
      return `## ${name.trim()}\n${circleLabel}${requirementLabel}`;
    });
}

export function formatRitualEntry(item) {
  const parts = [];
  if (item.circles != null) parts.push(`Círculos: ${item.circles}`);
  if (item.duration) parts.push(`Duração: ${item.duration}`);
  if (item.range) parts.push(`Alcance: ${item.range}`);
  if (item.target) parts.push(`Alvo: ${item.target}`);
  let description = formatRitualSheetDescription(item.description || '');
  if (item.modifications?.length) {
    const modifications = item.modifications.map(mod => {
      const circleLabel = `[[+${mod.circles} ${Number(mod.circles) === 1 ? 'Círculo' : 'Círculos'}]]`;
      const requirementLabel = mod.requirements ? ` [[${cleanText(mod.requirements, 300)}]]` : '';
      return `## ${mod.name}\n${circleLabel}${requirementLabel}\n${mod.description}`;
    }).join('\n\n');
    description = [description, '## Modificações', modifications].filter(Boolean).join('\n\n');
  }
  return { traits: parts.join(', '), description };
}

export function migrateAlpha08AccessorySpaces(library) {
  const normalized = normalizeContentLibrary(library);
  const isAlpha08 = /alpha\s*0\.8/i.test(normalized.metadata.bookVersion || '')
    || /alpha\s*0\.8/i.test(normalized.metadata.source || '');
  const hasPendingAccessories = normalized.equipment.some(item =>
    item.type === 'accessory' && item.data?.spacesUnspecified === true && Number(item.data?.spaces || 0) === 0
  );
  if (!isAlpha08 || (normalized.metadata.migrations?.alpha08AccessorySpacesV1 && !hasPendingAccessories)) {
    return { library: normalized, changed: false };
  }
  const equipment = normalized.equipment.map(item => {
    if (item.type !== 'accessory') return item;
    const data = { ...(item.data || {}) };
    const needsDefault = data.spacesUnspecified === true && Number(data.spaces || 0) === 0;
    if (!needsDefault) return item;
    data.spaces = 1;
    delete data.spacesUnspecified;
    return { ...item, data };
  });
  const next = normalizeContentLibrary({
    ...normalized,
    equipment,
    metadata: {
      ...normalized.metadata,
      migrations: { ...(normalized.metadata.migrations || {}), alpha08AccessorySpacesV1: true },
      note: 'Acessórios da Alpha 0.8 configurados com 1 Espaço cada, conforme definição atual.'
    }
  });
  return { library: next, changed: true };
}

export function migrateAlpha08WeaponDefenseTraits(library) {
  const normalized = normalizeContentLibrary(library);
  const isAlpha08 = /alpha\s*0\.8/i.test(normalized.metadata.bookVersion || '')
    || /alpha\s*0\.8/i.test(normalized.metadata.source || '');
  if (!isAlpha08 || normalized.metadata.migrations?.alpha08WeaponDefenseTraitsV1) {
    return { library: normalized, changed: false };
  }

  const equipment = normalized.equipment.map(item => {
    if (item.type !== 'weapon') return item;
    const data = { ...(item.data || {}) };
    const traits = Array.isArray(data.traits) ? [...data.traits] : [];
    const other = Array.isArray(data.other) ? [...data.other] : [];
    for (const trait of ['Aparar', 'Defletir']) {
      const found = other.some(value => String(value).trim().toLocaleLowerCase('pt-BR') === trait.toLocaleLowerCase('pt-BR'));
      if (found && !traits.some(value => String(value).trim().toLocaleLowerCase('pt-BR') === trait.toLocaleLowerCase('pt-BR'))) {
        traits.push(trait);
      }
    }
    data.other = other.filter(value => !['Aparar', 'Defletir'].includes(String(value).trim()));
    if (item.id === 'equip-faca' && !traits.some(value => String(value).trim().toLocaleLowerCase('pt-BR') === 'defletir')) {
      traits.push('Defletir');
    }
    if (JSON.stringify(traits) === JSON.stringify(data.traits || []) && JSON.stringify(data.other) === JSON.stringify(other)) return item;
    data.traits = traits;
    return { ...item, data };
  });

  const next = normalizeContentLibrary({
    ...normalized,
    equipment,
    metadata: {
      ...normalized.metadata,
      migrations: { ...(normalized.metadata.migrations || {}), alpha08WeaponDefenseTraitsV1: true },
      note: 'Traços Aparar e Defletir revisados conforme as tabelas de armas da Alpha 0.8; Faca recebe Defletir.'
    }
  });
  return { library: next, changed: true };
}

export function contentItemToSheetEntry(item, kind) {
  const id = makeId(kind === 'powers' ? 'power' : 'ritual');
  if (kind === 'rituals') {
    const formatted = formatRitualEntry(item);
    return { id, catalogId: item.id, name: item.name, traits: formatted.traits, description: formatted.description, expanded: true };
  }
  return {
    id,
    catalogId: item.id,
    name: item.name,
    traits: [item.className, item.traits].filter(Boolean).join(', '),
    description: formatPowerActionDescription(item.description || ''),
    expanded: true
  };
}

function textLines(item) {
  const data = item.data || {};
  const lines = [];
  if (item.group) lines.push(`Categoria: ${item.group}`);
  if (data.hands != null) lines.push(`Empunhadura: ${data.hands}`);
  if (data.engates != null) lines.push(`Engates: ${data.engates}`);
  if (data.spaces != null) lines.push(`Espaços: ${data.spaces}`);
  if (data.range) lines.push(data.range);
  if (data.traits?.length) lines.push(...data.traits.map(trait => `Traço: ${trait}`));
  if (data.other?.length) lines.push(...data.other);
  if (item.description) lines.push(item.description);
  return lines.join('\n');
}

function hasEquipmentTrait(data, trait) {
  const values = [...(Array.isArray(data.traits) ? data.traits : []), ...(Array.isArray(data.other) ? data.other : [])];
  const normalized = trait.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  return values.some(value => String(value).trim().replace(/\s*[:：].*$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR') === normalized);
}

function defenseTraitValue(data, key, trait) {
  const value = clampInteger(data[key], -999, 999, 0);
  return hasEquipmentTrait(data, trait) ? Math.max(1, value) : value;
}

export function contentEquipmentToSheetItem(item) {
  const data = item.data || {};
  const common = {
    id: makeId('equipment'),
    catalogId: item.id,
    catalogGroup: item.group || '',
    name: item.name,
    spaces: clampInteger(data.spaces, 0, 9999, 0),
    description: textLines(item),
    detailsCollapsed: false,
    equipped: data.equipped ?? (item.type === 'weapon' || item.type === 'armor' || item.type === 'shield'),
    defletir: defenseTraitValue(data, 'defletir', 'Defletir'),
    aparar: defenseTraitValue(data, 'aparar', 'Aparar')
  };
  if (item.type === 'weapon') {
    return {
      ...common,
      category: 'weapon',
      skill: data.skill === 'armas-de-fogo' ? 'armas-de-fogo' : 'armas-simples',
      damage: cleanText(data.damage, 100),
      critical: String(data.critical ?? 0),
      defletir: common.defletir,
      aparar: common.aparar,
      reactionActive: false
    };
  }
  if (item.type === 'armor' || item.type === 'shield') {
    const shield = item.type === 'shield';
    return {
      ...common,
      category: 'armor',
      armorKind: shield ? 'escudo' : 'armadura',
      evasionBase: shield ? '4 + Agilidade' : cleanText(data.evasionBase ?? data.evasion, 100),
      protectionBase: shield ? 'Fortitude' : cleanText(data.protectionBase ?? data.protection, 100),
      evasionBonus: clampInteger(data.evasionBonus ?? (shield ? data.evasionBase : 0), -999, 999, 0),
      protectionBonus: clampInteger(data.protectionBonus ?? (shield ? data.protectionBase : 0), -999, 999, 0),
      activeEvasion: clampInteger(data.activeEvasion, -999, 999, 0),
      activeProtection: clampInteger(data.activeProtection, -999, 999, 0)
    };
  }
  if (item.type === 'accessory') {
    return {
      ...common,
      category: 'accessory',
      equipped: false,
      compatibleWith: cleanText(data.compatibleWith, 300),
      usesEnabled: false,
      uses: ''
    };
  }
  return {
    ...common,
    category: 'supply',
    equipped: data.equipped ?? true,
    usesEnabled: data.uses != null,
    uses: data.uses == null ? '' : String(clampInteger(data.uses, 0, 9999, 0))
  };
}

export function createContentItem(kind) {
  const id = makeId(kind === 'powers' ? 'power' : kind === 'rituals' ? 'ritual' : 'equipment');
  if (kind === 'powers') return { id, name: 'Novo poder', className: '', traits: '', description: '' };
  if (kind === 'rituals') return { id, name: 'Novo ritual', circles: 1, duration: 'Instantâneo', range: 'Toque', target: '', description: '', modifications: [] };
  return { id, name: 'Novo equipamento', type: 'supply', group: 'Suprimentos', data: { spaces: 1, uses: 1, usesEnabled: true }, description: '' };
}
