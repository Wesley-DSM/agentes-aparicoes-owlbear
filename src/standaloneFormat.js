export function parseExchangeTags(value) {
  return [...new Set(String(value ?? "").split(/[,;\n]/)
    .map((tag) => tag.trim().slice(0, 35))
    .filter(Boolean))].slice(0, 30);
}

export function extractSheetFromImport(text, filename = "") {
  if (typeof text !== "string" || !text.trim()) throw new Error("O arquivo está vazio.");
  let parsed;
  const looksLikeHtml = /\.html?$/i.test(filename) || /<!doctype\s+html|<html\b/i.test(text) || /id=["']aa-sheet-data["']/i.test(text);
  if (looksLikeHtml) {
    const match = text.match(/<script\b(?=[^>]*\bid=["']aa-sheet-data["'])(?=[^>]*\btype=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/i);
    if (!match) throw new Error("Este HTML não contém dados de uma ficha A&A exportada pela extensão.");
    parsed = JSON.parse(match[1]);
  } else {
    parsed = JSON.parse(text);
  }

  let candidate;
  let explicitlyCompleteLists = false;

  if (parsed?.format === "aa-fichas-character" && parsed.version === 1 && parsed.character && typeof parsed.character === "object") {
    const character = parsed.character;
    const sheetData = character.sheetData && typeof character.sheetData === "object" && !Array.isArray(character.sheetData)
      ? character.sheetData : {};
    candidate = {
      ...sheetData,
      characterName: String(sheetData.characterName || character.name || "Personagem"),
      fullName: String(sheetData.fullName ?? ""),
      characterKind: character.kind === "threat" ? "threat" : "agent",
      exchangeTags: Array.isArray(character.tags) ? character.tags : (Array.isArray(sheetData.exchangeTags) ? sheetData.exchangeTags : []),
    };
    explicitlyCompleteLists = Array.isArray(sheetData.powers) && Array.isArray(sheetData.rituals);
  } else if (parsed?.format === "aa-fichas-backup" && parsed.version === 1 && Array.isArray(parsed.characters)) {
    if (parsed.characters.length !== 1) {
      throw new Error("Este backup contém mais de um personagem. Exporte uma ficha individual em A&A Fichas para importá-la neste token.");
    }
    const character = parsed.characters[0];
    const sheetData = character?.sheetData && typeof character.sheetData === "object" && !Array.isArray(character.sheetData)
      ? character.sheetData : {};
    candidate = {
      ...sheetData,
      characterName: String(sheetData.characterName || character?.name || "Personagem"),
      fullName: String(sheetData.fullName ?? ""),
      characterKind: character?.kind === "threat" ? "threat" : "agent",
      exchangeTags: Array.isArray(character?.tags) ? character.tags : (Array.isArray(sheetData.exchangeTags) ? sheetData.exchangeTags : []),
    };
    explicitlyCompleteLists = Array.isArray(sheetData.powers) && Array.isArray(sheetData.rituals);
  } else {
    const nestedSheet = parsed?.sheet && typeof parsed.sheet === "object" && !Array.isArray(parsed.sheet)
      ? parsed.sheet
      : null;
    candidate = nestedSheet ? { ...nestedSheet } : { ...parsed };
    // Some legacy wrappers stored ability lists beside the nested `sheet` object.
    // Recover those lists when the nested object omitted the properties entirely.
    for (const field of ["powers", "rituals"]) {
      if (!Object.prototype.hasOwnProperty.call(candidate, field) && Array.isArray(parsed?.[field])) {
        candidate[field] = parsed[field];
      }
    }
  }

  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    throw new Error("O arquivo não contém uma ficha válida.");
  }
  const recognizedFields = ["characterName", "fullName", "skills", "inventory", "powers", "rituals", "resourceOneNormal", "resourceTwoNormal", "evasion", "protection", "conviction"];
  if (!recognizedFields.some((key) => Object.prototype.hasOwnProperty.call(candidate, key))) {
    throw new Error("Este arquivo não parece ser uma ficha exportada de Agentes & Aparições.");
  }
  const editedLists = explicitlyCompleteLists
    ? ["powers", "rituals"]
    : (Array.isArray(parsed?.abilityListsEdited)
      ? parsed.abilityListsEdited.filter((key) => key === "powers" || key === "rituals")
      : []);
  return { ...candidate, __abilityListsEdited: editedLists };
}

/** Avoid accidental loss of powers and rituals when importing partial or older exports. */
export function preserveExistingAbilityLists(incomingSheet, existingSheet = {}) {
  const result = { ...(incomingSheet && typeof incomingSheet === "object" ? incomingSheet : {}) };
  const explicitlyEdited = new Set(Array.isArray(result.__abilityListsEdited) ? result.__abilityListsEdited : []);
  const preserved = [];
  for (const field of ["powers", "rituals"]) {
    const incoming = result[field];
    const existing = existingSheet?.[field];
    const incomingHasUsableEntries = Array.isArray(incoming)
      && incoming.some((entry) => entry && typeof entry === "object" && !Array.isArray(entry));
    if (!incomingHasUsableEntries
      && Array.isArray(existing) && existing.length > 0
      && !explicitlyEdited.has(field)) {
      result[field] = existing;
      preserved.push(field);
    }
  }
  delete result.__abilityListsEdited;
  return { sheet: result, preserved };
}
