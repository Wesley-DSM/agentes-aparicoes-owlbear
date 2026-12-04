const OWLBEAR_FORMAT = 'agentes-aparicoes-sheet';

/**
 * Reads the data block embedded in an Owlbear standalone HTML export.
 * The HTML is never executed: only the application/json payload is parsed.
 */
export function parseOwlbearStandaloneHtml(text, filename = '') {
  if (typeof text !== 'string' || !text.trim()) return null;
  const looksLikeHtml = /\.html?$/i.test(filename)
    || /<!doctype\s+html|<html\b/i.test(text)
    || /id=["']aa-sheet-data["']/i.test(text);
  if (!looksLikeHtml) return null;

  const match = text.match(/<script\b(?=[^>]*\bid=["']aa-sheet-data["'])(?=[^>]*\btype=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/i);
  if (!match) throw new Error('Este HTML não contém dados de uma ficha A&A exportada pelo Owlbear.');

  const payload = JSON.parse(match[1]);
  if (payload?.format !== OWLBEAR_FORMAT || !payload.sheet || typeof payload.sheet !== 'object' || Array.isArray(payload.sheet)) {
    throw new Error('O arquivo HTML não contém uma ficha A&A compatível.');
  }
  return payload;
}

/** Converts the Owlbear sheet payload to the library's character record shape. */
export function owlBearPayloadToLibraryCharacter(payload, id, now = Date.now()) {
  const sheet = payload?.sheet;
  if (payload?.format !== OWLBEAR_FORMAT || !sheet || typeof sheet !== 'object' || Array.isArray(sheet)) {
    throw new Error('O arquivo não contém uma ficha válida do Owlbear.');
  }

  const name = String(sheet.characterName ?? '').trim().slice(0, 70);
  if (!name) throw new Error('A ficha do Owlbear não possui uma Identificação.');

  const tags = Array.isArray(sheet.exchangeTags)
    ? [...new Set(sheet.exchangeTags.filter(tag => typeof tag === 'string').map(tag => tag.trim().slice(0, 35)).filter(Boolean))].slice(0, 30)
    : [];

  return {
    id,
    name,
    kind: sheet.characterKind === 'threat' ? 'threat' : 'agent',
    role: String(sheet.characterClass ?? '').slice(0, 50),
    organization: String(sheet.organization ?? '').slice(0, 60),
    occupation: String(sheet.occupation ?? '').slice(0, 60),
    folderId: '',
    tags,
    archived: false,
    coverDataUrl: null,
    coverPosition: { x: 50, y: 50 },
    coverZoom: 1,
    coverRotation: 0,
    coverShape: 'square',
    sheetData: { ...sheet },
    createdAt: now,
    updatedAt: now,
    sortOrder: now,
    isDemo: false
  };
}

export function isOwlbearSheetJson(data) {
  return data?.format === OWLBEAR_FORMAT
    && data.sheet && typeof data.sheet === 'object' && !Array.isArray(data.sheet);
}
