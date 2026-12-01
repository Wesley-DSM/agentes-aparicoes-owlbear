import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { extractSheetFromImport, parseExchangeTags, preserveExistingAbilityLists } from "../src/standaloneFormat.js";

const legacyHtml = `<!doctype html><html><head><title>Ficha A&A</title></head><body><script id="aa-sheet-data" type="application/json">{"format":"agentes-aparicoes-sheet","formatVersion":2,"sheet":{"characterName":"Ana","fullName":"Ana de Souza","history":"História antiga","powers":[{"id":"p1","name":"Força Sobrenatural","traits":"Passivo","description":"Texto do poder"}],"rituals":[{"id":"r1","name":"Selo","traits":"Ação","description":"Texto do ritual"}]}}</script></body></html>`;

test("imports legacy standalone HTML by reading its embedded JSON without executing the file", () => {
  const imported = extractSheetFromImport(legacyHtml, "Ficha-Ana.html");
  assert.equal(imported.characterName, "Ana");
  assert.equal(imported.fullName, "Ana de Souza");
  assert.equal(imported.history, "História antiga");
  assert.equal(imported.powers[0].name, "Força Sobrenatural");
  assert.equal(imported.rituals[0].name, "Selo");
});

test("legacy JSON exports are still accepted", () => {
  const legacy = JSON.stringify({ format: "agentes-aparicoes-sheet", formatVersion: 1, sheet: { characterName: "Bia", powers: [] } });
  assert.equal(extractSheetFromImport(legacy, "Ficha-Bia.json").characterName, "Bia");
});

test("unrecognized HTML does not import as a character sheet", () => {
  assert.throws(() => extractSheetFromImport("<!doctype html><html><body>Not a sheet</body></html>", "bad.html"), /não contém dados/i);
});


test("import protects existing powers and rituals when the exported arrays are missing or accidentally empty", () => {
  const existing = {
    powers: [{ id: "p1", name: "Poder" }],
    rituals: [{ id: "r1", name: "Ritual" }],
  };
  const result = preserveExistingAbilityLists({ characterName: "Ana", powers: [], rituals: null }, existing);
  assert.deepEqual(result.sheet.powers, existing.powers);
  assert.deepEqual(result.sheet.rituals, existing.rituals);
  assert.deepEqual(result.preserved, ["powers", "rituals"]);
});

test("explicit list edits allow intentionally clearing powers or rituals", () => {
  const existing = { powers: [{ id: "p1", name: "Poder" }], rituals: [{ id: "r1", name: "Ritual" }] };
  const result = preserveExistingAbilityLists({ powers: [], rituals: [], __abilityListsEdited: ["powers"] }, existing);
  assert.deepEqual(result.sheet.powers, []);
  assert.deepEqual(result.sheet.rituals, existing.rituals);
});


test("import protects powers and rituals when arrays contain only malformed entries", () => {
  const existing = {
    powers: [{ id: "p1", name: "Poder", traits: "Passivo", description: "Mantido" }],
    rituals: [{ id: "r1", name: "Ritual", traits: "Ação", description: "Mantido" }],
  };
  const result = preserveExistingAbilityLists({ powers: [null, "inválido"], rituals: [null] }, existing);
  assert.deepEqual(result.sheet.powers, existing.powers);
  assert.deepEqual(result.sheet.rituals, existing.rituals);
  assert.deepEqual(result.preserved, ["powers", "rituals"]);
});


test("import recovers legacy power and ritual arrays stored outside a nested sheet object", () => {
  const legacyWrapped = JSON.stringify({
    format: "agentes-aparicoes-sheet",
    sheet: { characterName: "Ana" },
    powers: [{ id: "p1", name: "Poder", traits: "Passivo", description: "Dados legados" }],
    rituals: [{ id: "r1", name: "Ritual", traits: "Ação", description: "Dados legados" }],
  });
  const imported = extractSheetFromImport(legacyWrapped, "Ficha-Ana.json");
  assert.equal(imported.powers[0].name, "Poder");
  assert.equal(imported.rituals[0].name, "Ritual");
});


test("imports an individual character exported by A&A Fichas, preserving identity, category, tags and formulas", () => {
  const siteExport = {
    format: "aa-fichas-character",
    version: 1,
    character: {
      name: "Corvo",
      kind: "threat",
      tags: ["Campanha A", "NPC"],
      sheetData: {
        characterName: "Corvo",
        fullName: "Nome Civil Completo",
        powers: [],
        rituals: [],
        inventory: [{ id: "armor-1", category: "armor", armorKind: "armadura", equipped: true, evasionBase: "3 + Agilidade", protectionBase: "Fortitude" }],
      },
    },
  };
  const imported = extractSheetFromImport(JSON.stringify(siteExport), "corvo.aaficha.json");
  assert.equal(imported.characterName, "Corvo");
  assert.equal(imported.fullName, "Nome Civil Completo");
  assert.equal(imported.characterKind, "threat");
  assert.deepEqual(imported.exchangeTags, ["Campanha A", "NPC"]);
  assert.equal(imported.inventory[0].evasionBase, "3 + Agilidade");
  assert.equal(imported.inventory[0].protectionBase, "Fortitude");
  assert.deepEqual(imported.__abilityListsEdited, ["powers", "rituals"]);
});

test("imports a one-character A&A Fichas library backup", () => {
  const fullBackup = {
    format: "aa-fichas-backup",
    version: 1,
    characters: [{
      id: "site-id",
      name: "Agente",
      kind: "agent",
      tags: ["Equipe"],
      sheetData: { characterName: "Agente", fullName: "Nome Completo", powers: [], rituals: [] },
    }],
    folders: [],
  };
  const imported = extractSheetFromImport(JSON.stringify(fullBackup), "backup.json");
  assert.equal(imported.fullName, "Nome Completo");
  assert.deepEqual(imported.exchangeTags, ["Equipe"]);
});


test("normalizes editable exchange tags separated by commas, semicolons or line breaks", () => {
  assert.deepEqual(parseExchangeTags("Campanha A, NPC; Investigador\nNPC"), ["Campanha A", "NPC", "Investigador"]);
  assert.deepEqual(parseExchangeTags(" , ; "), []);
});


test("Owlbear identity form exposes full name, identification, category and editable tags", async () => {
  const html = await readFile(new URL("../sheet.html", import.meta.url), "utf8");
  assert.match(html, /id="character-full-name"/);
  assert.match(html, /<span>Identificação<\/span>/);
  assert.match(html, /id="character-kind"/);
  assert.match(html, /id="character-tags"/);
});
