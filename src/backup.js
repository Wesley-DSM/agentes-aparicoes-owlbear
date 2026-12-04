import { normalizeSheetData } from './sheet-editor.js';

const BACKUP_FORMAT = 'aa-fichas-backup';
const BACKUP_VERSION = 1;
export const MAX_BACKUP_FILE_BYTES = 80 * 1024 * 1024;
const MAX_COVER_BYTES = 8 * 1024 * 1024;
const MAX_CHARACTERS = 10000;
const MAX_FOLDERS = 1000;

function blobToDataUrl(blob) {
  if (!(blob instanceof Blob) || blob.size > MAX_COVER_BYTES) throw new Error('Uma imagem ultrapassa o limite de 8 MB e não pode ser exportada.');
  if (!/^image\/(?:png|jpeg|webp|gif|avif|bmp|svg\+xml)$/i.test(blob.type)) throw new Error('Uma imagem usa um formato não compatível com o backup.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Não foi possível preparar uma imagem para o backup.'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== 'string' || dataUrl.length > Math.ceil(MAX_COVER_BYTES * 4 / 3) + 256) {
    throw new Error('Uma das imagens do backup ultrapassa o limite de 8 MB.');
  }
  const match = /^data:(image\/(?:png|jpeg|webp|gif|avif|bmp|svg\+xml));base64,([a-z0-9+/]+=*)$/i.exec(dataUrl);
  if (!match) throw new Error('Uma das imagens do backup está em formato inválido ou não é compatível.');
  const estimatedBytes = Math.floor(match[2].length * 3 / 4) - (match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0);
  if (estimatedBytes > MAX_COVER_BYTES) throw new Error('Uma das imagens do backup ultrapassa o limite de 8 MB.');
  const bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
  return new Blob([bytes], { type: match[1].toLowerCase() });
}

export async function createBackup(characters, folders) {
  const serializedCharacters = await Promise.all(characters.map(async character => {
    const { coverBlob, ...plainCharacter } = character;
    return {
      ...plainCharacter,
      coverDataUrl: coverBlob instanceof Blob ? await blobToDataUrl(coverBlob) : null
    };
  }));

  const backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    characters: serializedCharacters,
    folders
  };
  if (new Blob([JSON.stringify(backup)]).size > MAX_BACKUP_FILE_BYTES) {
    throw new Error('O backup ultrapassa o limite de 80 MB. Remova imagens ou personagens antes de exportar.');
  }
  return backup;
}

export function validateBackup(data) {
  if (!data || data.format !== BACKUP_FORMAT || data.version !== BACKUP_VERSION) {
    throw new Error('Este arquivo não é um backup compatível do A&A Fichas.');
  }
  if (!Array.isArray(data.characters) || !Array.isArray(data.folders)) {
    throw new Error('O backup está incompleto ou corrompido.');
  }
  if (data.characters.length > MAX_CHARACTERS || data.folders.length > MAX_FOLDERS) {
    throw new Error('O backup excede os limites de importação desta versão.');
  }
}

export async function restoreBackup(data) {
  validateBackup(data);
  const folderIdsSeen = new Set();
  const folders = data.folders.map(folder => {
    if (!folder || typeof folder.id !== 'string' || !folder.id.trim() || folder.id.length > 128 || typeof folder.name !== 'string' || !folder.name.trim()) {
      throw new Error('Uma pasta do backup está inválida.');
    }
    if (folderIdsSeen.has(folder.id)) throw new Error('O backup contém pastas duplicadas.');
    folderIdsSeen.add(folder.id);
    return { id: folder.id, name: folder.name.trim().slice(0, 60), createdAt: Number(folder.createdAt) || Date.now() };
  });
  const characterIdsSeen = new Set();

  const folderIds = new Set(folders.map(folder => folder.id));
  const characters = await Promise.all(data.characters.map(async item => {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || item.id.length > 128 || typeof item.name !== 'string' || !item.name.trim()) {
      throw new Error('Um personagem do backup está inválido.');
    }
    if (characterIdsSeen.has(item.id)) throw new Error('O backup contém personagens duplicados.');
    characterIdsSeen.add(item.id);
    const coverBlob = typeof item.coverDataUrl === 'string' ? dataUrlToBlob(item.coverDataUrl) : null;
    if (item.coverDataUrl != null && typeof item.coverDataUrl !== 'string') throw new Error('A imagem de um personagem está inválida.');
    if (item.sheetData != null && (typeof item.sheetData !== 'object' || Array.isArray(item.sheetData))) throw new Error('Os dados de uma ficha estão inválidos.');
    const sheetData = item.sheetData && typeof item.sheetData === 'object' ? item.sheetData : {};
    const collectionLimits = { skills: 100, inventory: 1000, powers: 500, rituals: 500, parameters: 500, traumas: 500 };
    for (const [key, limit] of Object.entries(collectionLimits)) {
      if (Array.isArray(sheetData[key]) && sheetData[key].length > limit) throw new Error(`A lista ${key} de uma ficha ultrapassa o limite de importação.`);
    }
    if (Array.isArray(item.tags) && (item.tags.length > 30 || item.tags.some(tag => typeof tag !== 'string'))) throw new Error('As etiquetas de um personagem estão inválidas.');
    const folderId = typeof item.folderId === 'string' && folderIds.has(item.folderId) ? item.folderId : '';
    return {
      id: item.id,
      name: item.name.trim().slice(0, 70),
      kind: item.kind === 'threat' ? 'threat' : 'agent',
      role: typeof item.role === 'string' ? item.role.slice(0, 50) : '',
      organization: typeof item.organization === 'string' ? item.organization.slice(0, 60) : '',
      occupation: typeof item.occupation === 'string' ? item.occupation.slice(0, 60) : '',
      folderId,
      tags: Array.isArray(item.tags) ? item.tags.filter(tag => typeof tag === 'string').slice(0, 30).map(tag => tag.slice(0, 35)) : [],
      archived: Boolean(item.archived),
      coverBlob,
      coverPosition: {
        x: clamp(item.coverPosition?.x, 0, 100, 50),
        y: clamp(item.coverPosition?.y, 0, 100, 50)
      },
      coverZoom: clamp(item.coverZoom, 1, 3, 1),
      coverRotation: clamp(item.coverRotation, -180, 180, 0),
      coverShape: 'square',
      portraitKey: typeof item.portraitKey === 'string' ? item.portraitKey.slice(0, 100) : '',
      sheetData: normalizeSheetData(item.sheetData && typeof item.sheetData === 'object' && !Array.isArray(item.sheetData) ? item.sheetData : {}, item.name),
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || Date.now(),
      sortOrder: Number(item.sortOrder) || 0,
      isDemo: false
    };
  }));
  return { characters, folders };
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
