import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
const editor = await readFile(new URL('../src/sheet-editor.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

test('a ficha não possui botão para alternar estilo visual', () => {
  assert.doesNotMatch(editor, /data-sheet-style-toggle|sheet-style-toggle/);
  assert.doesNotMatch(app, /data-sheet-style-toggle|sheet-visual-style/);
});

test('o estilo Arquivo Paranormal e suas regras CSS foram removidos', () => {
  assert.doesNotMatch(editor, /Arquivo Paranormal|SHEET_VISUAL_STYLE_KEY|isArchiveVisualStyleEnabled/);
  assert.doesNotMatch(css, /data-visual-style|sheet-style-toggle|Arquivo Paranormal/);
});

test('a ficha mantém somente sua estrutura visual padrão', () => {
  assert.doesNotMatch(editor, /sheet-tab-primary-group/);
  assert.doesNotMatch(css, /sheet-tab-primary-group/);
});
