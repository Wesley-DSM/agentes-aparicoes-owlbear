import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

const viteConfig = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");

test("Vite production build includes active HTML entry pages", () => {
  for (const file of ["index.html", "sheet.html", "background.html"]) {
    assert.ok(viteConfig.includes(`"${file}"`), `${file} needs to be a build input`);
  }
});

test("obsolete standalone roll popup code is removed", () => {
  for (const file of ["roll-result.html", "src/roll-result.js", "src/rollWindow.js"]) {
    assert.equal(existsSync(new URL(`../${file}`, import.meta.url)), false, `${file} should not remain after roll popup removal`);
  }
  for (const file of ["src/main.js", "src/sheet.js", "src/inlineRolls.js"]) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /openRollResultWindow|roll-result\.html/);
  }
});

test("HTML export is removed while legacy HTML import remains available", () => {
  const template = readFileSync(new URL("../sheet.html", import.meta.url), "utf8");
  const sheet = readFileSync(new URL("../src/sheet.js", import.meta.url), "utf8");
  const format = readFileSync(new URL("../src/standaloneFormat.js", import.meta.url), "utf8");
  assert.doesNotMatch(template, /id="sheet-option-export"/);
  assert.doesNotMatch(sheet, /buildStandaloneHtml|exportCurrentSheet\(/);
  assert.match(template, /accept="application\/json,\.json,text\/html,\.html,\.htm"/);
  assert.match(sheet, /extractSheetFromImport/);
  assert.match(format, /id=\["'\]aa-sheet-data/);
  assert.equal(existsSync(new URL("../src/standalone-runtime.js", import.meta.url)), false);
});
