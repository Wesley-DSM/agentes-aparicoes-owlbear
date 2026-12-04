import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const pinSvg = await readFile(new URL('../assets/pushpin.svg', import.meta.url), 'utf8');

test('biblioteca 0.4 usa navegação compacta sem pesquisa fixa nem faixa de pastas', () => {
  assert.doesNotMatch(html, /class="library-intro"|ARQUIVO DE INVESTIGAÇÃO|Personagens reunidos neste dispositivo|id="folder-strip"/);
  assert.match(html, /id="search-toggle"/);
  assert.match(html, /id="search-wrap" hidden/);
  assert.match(html, /id="folders-trigger"/);
  assert.match(html, /id="filter-trigger"/);
  assert.match(html, /id="filter-popover" role="dialog" aria-label="Filtros e visualização" hidden/);
  assert.doesNotMatch(html, /id="result-count"/);
});

test('Polaroids usam o alfinete vetorial extraído do arquivo Affinity enviado', () => {
  assert.match(app, /function stableTilt\(id\)/);
  assert.match(app, /class="polaroid-paper"/);
  assert.match(app, /class="red-pin" src="\.\/assets\/pushpin\.svg"/);
  assert.match(pinSvg, /<svg[^>]+viewBox="90 35 475 565"/);
  for (const layer of ['Metal', 'Base', 'Caule', 'Cabeça']) {
    assert.ok(pinSvg.includes(`inkscape:label="${layer}"`));
  }
  assert.ok(pinSvg.split('<path ').length - 1 >= 16);
  assert.match(pinSvg, /linearGradient|radialGradient/);
  assert.doesNotMatch(pinSvg, /<image|data:image\//);
  assert.doesNotMatch(html, /id="i-pin"/);
  assert.ok(css.includes('top:-8px;'));
  assert.ok(css.includes('left:calc(50% - 4.225px);'));
  assert.ok(css.includes('width:21px;'));
  assert.ok(css.includes('height:24.98px;'));
  assert.doesNotMatch(css, /\.red-pin\s*\{[^}]*width:10\.5px/s);
  assert.ok(css.includes('gap:16px 14px;'));
  assert.ok(css.includes('.character-grid.is-compact { grid-template-columns:repeat(auto-fill,minmax(145px,1fr)); gap:13px 12px; }'));
  assert.ok(css.includes('.character-grid { grid-template-columns:repeat(auto-fill,minmax(145px,1fr)); gap:15px 12px; }'));
  assert.doesNotMatch(css, /\.red-pin::after/);
});

test('ponta metálica fica dentro do topo da fotografia e os cartões mantêm espaçamento compacto', () => {
  // O SVG tem a ponta metálica no limite inferior do viewBox (cerca de 24,7 px).
  // Com top:-8 e padding superior de 10 px, a ponta fica ~6,7 px dentro da foto.
  assert.match(css, /\.red-pin\s*\{[^}]*top:-8px;/s);
  assert.match(css, /\.character-grid \{[^}]*gap:16px 14px;/);
  assert.match(css, /\.character-grid\.is-compact \{[^}]*gap:13px 12px;/);
  assert.match(css, /\.character-grid \{ grid-template-columns:repeat\(auto-fill,minmax\(145px,1fr\)\); gap:15px 12px;/);
});

test('cartões mostram apenas nome, categoria e até duas etiquetas, sem contagens ou metadados', () => {
  assert.match(app, /polaroid-tags/);
  assert.match(app, /class="polaroid-category"/);
  assert.doesNotMatch(app.slice(app.indexOf('function renderCards'), app.indexOf('function render()')), /card-role|polaroid-meta|folderName\(character\.folderId\)|folder-count/);
  assert.doesNotMatch(html, /id="result-count"|class="folder-count"/);
});

test('menu de ações dos cartões é contextual e acessível por foco', () => {
  assert.match(css, /\.card:hover \.card-menu-button/);
  assert.match(css, /\.card:focus-within \.card-menu-button/);
  assert.match(css, /@media \(hover:none\)/);
});

test('filtros apresentam valores atuais em botões e menus de opções', () => {
  for (const id of ['kind-choice-label','tag-choice-label','sort-choice-label','density-choice-label']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /data-open-filter-choice="kind"/);
  assert.match(html, /data-filter-choice-value="agent"/);
  assert.match(app, /function renderFilterChoiceUI\(\)/);
  assert.match(app, /data-filter-choice-value/);
});

test('painel de pastas permite seleção, reordenação, edição e atribuição de fichas', () => {
  assert.match(html, /id="folders-trigger"/);
  assert.match(html, /id="folder-manager-list"/);
  assert.match(html, /id="folder-edit-form"/);
  assert.match(html, /id="folder-character-list"/);
  assert.match(app, /class=\"folder-drag-handle\" draggable=\"true\"/);
  assert.match(app, /function onFolderManagerDragStart/);
  assert.match(app, /function reorderFolders\(/);
  assert.match(app, /function saveFolderEditor\(/);
  assert.match(app, /data-select-folder/);
});

test('ícone de configurações possui geometria SVG válida e sem escala compensatória', () => {
  assert.match(html, /id="i-settings" viewBox="0 0 24 24"/);
  assert.doesNotMatch(html.match(/<symbol id="i-settings"[\s\S]*?<\/symbol>/)?.[0] || '', /transform=/);
});

test('biblioteca mantém apenas a grade, com controle de densidade', () => {
  assert.match(html, /data-filter-choice-value="compact" data-filter-choice="density"/);
  assert.match(app, /Densidade \$\{state\.density === 'compact' \? 'Pequena' : 'Grande'\}/);
  assert.doesNotMatch(html, /data-open-filter-choice="view"|data-filter-choice-value="list"|>Lista</);
  assert.doesNotMatch(app, /viewMode/);
  assert.match(app, /localStorage\.removeItem\('aa-fichas:view'\)/);
  assert.doesNotMatch(css, /\.character-grid\.is-list/);
  assert.match(css, /\.character-grid\.is-compact/);
});

test('seleção múltipla oferece mover, arquivar, exportar e excluir', () => {
  for (const action of ['move','add-tag','remove-tag','archive','export','delete','cancel']) assert.match(html, new RegExp(`data-bulk="${action}"`));
  assert.match(app, /selectedIds: new Set\(\)/);
});

test('reordenação por teclado é oferecida e filtros parciais impedem reordenação inconsistente', () => {
  assert.match(app, /Alt\+ArrowUp Alt\+ArrowDown/);
  assert.match(app, /Limpe os filtros antes de reorganizar os personagens/);
});

test('etiquetas do formulário são chips e sugerem valores existentes', () => {
  assert.match(html, /id="tag-chips"/);
  assert.match(html, /id="existing-tags"/);
  assert.match(app, /function renderTagChips/);
  assert.match(html, /id="reset-cover-crop"/);
});

test('importação de biblioteca oferece substituição ou mesclagem', () => {
  assert.match(app, /Backup mesclado à biblioteca/);
  assert.match(app, /Biblioteca substituída pelo backup/);
  assert.match(html, /id="confirm-merge"/);
});

test('a faixa inferior de armazenamento, backup e versão foi removida', () => {
  assert.doesNotMatch(html, /id="storage-status"|id="backup-status"|class="app-footer"/);
  assert.doesNotMatch(app, /storage-status|backup-status/);
});


test('modais abertos em sequência recebem sobreposição crescente e limpam o nível ao fechar', () => {
  assert.match(app, /const openModalCount = modalIds\.filter\(modalId => !\$\(`#\$\{modalId\}`\)\.hidden\)\.length/);
  assert.match(app, /modal\.style\.zIndex = String\(30 \+ openModalCount \* 2\)/);
  assert.match(app, /modal\.style\.removeProperty\('z-index'\)/);
});


test('a seleção de pasta permanece à esquerda e centralizada verticalmente', () => {
  const finalRules = css.slice(css.lastIndexOf('/* O item selecionável da pasta'));
  assert.match(finalRules, /align-items:center !important/);
  assert.match(finalRules, /justify-content:flex-start !important/);
  assert.match(finalRules, /text-align:left !important/);
});


test('a biblioteca mantém um único cabeçalho com ferramentas ao lado do menu de três pontos', () => {
  assert.doesNotMatch(html, /class="toolbar"|class="library-navigation"/);
  assert.equal((html.match(/<header\b/g) || []).length, 1);
  const header = html.slice(html.indexOf('<header class="topbar"'), html.indexOf('</header>'));
  const menu = header.indexOf('id="library-menu-button"');
  const search = header.indexOf('id="search-toggle"');
  const folders = header.indexOf('id="folders-trigger"');
  const filters = header.indexOf('id="filter-trigger"');
  const create = header.indexOf('id="new-character"');
  assert.ok(search >= 0 && search < folders);
  assert.ok(folders < filters && filters < create && create < menu);
  assert.match(header, /class="header-library-tools"/);
});

test('os quatro controles da biblioteca são botões quadrados apenas com ícones e rótulos acessíveis', () => {
  for (const [id, icon, label] of [
    ['search-toggle', 'i-search', 'Pesquisar fichas'],
    ['folders-trigger', 'i-folder', 'Pastas'],
    ['filter-trigger', 'i-filter', 'Filtros'],
    ['new-character', 'i-plus', 'Nova ficha'],
  ]) {
    const buttonStart = html.indexOf(`id="${id}"`);
    const button = html.slice(html.lastIndexOf('<button', buttonStart), html.indexOf('</button>', buttonStart) + 9);
    assert.ok(button.includes(`href="#${icon}"`), `Ícone ausente em ${id}`);
    assert.match(button, /aria-label=/, `Rótulo acessível ausente em ${id}`);
  }
  assert.match(css, /\.header-tool-button\s*\{[\s\S]*?width: 36px;[\s\S]*?height: 36px;[\s\S]*?border: 0 !important/);
  assert.match(css, /\.header-library-tools \.new-button \{[\s\S]*?background: #a93432/);
  assert.match(html, /id="folders-trigger"[^>]*><svg[\s\S]*?<span class="sr-only">Pastas<\/span>/);
  assert.match(html, /id="filter-trigger"[^>]*><svg[\s\S]*?<span class="sr-only">Filtros<\/span>/);
});

test('o gerenciador de pastas não exibe setas de subir e descer', () => {
  assert.doesNotMatch(app, /data-folder-shift/);
  assert.match(app, /class="folder-drag-handle" draggable="true"/);
  assert.match(app, /aria-keyshortcuts="Alt\+ArrowUp Alt\+ArrowDown"/);
});

test('popups de edição mostram o valor e abrem o controle somente após clique', () => {
  assert.match(html, /id="folder-edit-name-display" class="view-edit-value"/);
  assert.match(html, /id="folder-edit-name" maxlength="40" required hidden/);
  assert.match(html, /id="move-folder-display" class="view-edit-value"/);
  assert.match(html, /id="move-folder-options" class="view-edit-options" hidden/);
  assert.match(app, /folder-edit-name-display'\)\.addEventListener\('click'/);
  assert.match(app, /move-folder-display'\)\.addEventListener\('click'/);
});

test('atribuição de fichas em pasta usa valores clicáveis em vez de caixas de seleção', () => {
  assert.match(app, /class="folder-character-assignment[\s\S]*?aria-pressed="\$\{assigned\}"/);
  assert.match(app, /folder-character-state/);
  assert.doesNotMatch(app.slice(app.indexOf('function openFolderEditor'), app.indexOf('function openFolderManager')), /type="checkbox"/);
});

test('todos os subtítulos decorativos dos diálogos foram removidos', () => {
  assert.doesNotMatch(html, /class="modal-sub"/);
  assert.doesNotMatch(html, /Selecione uma pasta ou arraste para reorganizar/);
});


test('os botões do cabeçalho não exibem bordas e Pastas não exibe seta', () => {
  const header = html.slice(html.indexOf('<header class="topbar"'), html.indexOf('</header>'));
  const foldersButton = header.match(/<button[^>]*id="folders-trigger"[\s\S]*?<\/button>/)?.[0] || '';
  assert.doesNotMatch(foldersButton, /nav-chevron|i-chevron/);
  assert.match(css, /\.header-tool-button\s*\{[\s\S]*?border: 0 !important/);
  assert.match(css, /\.header-actions \.icon-button/);
});

test('os filtros mostram somente a seleção atual, sem subtítulos redundantes', () => {
  for (const text of ['Todas as Categorias','Todas Etiquetas','Ordem de: Mais recentes','Densidade Grande']) assert.ok(html.includes(text), `Texto ausente: ${text}`);
  assert.doesNotMatch(html, /Categoria ·|Etiqueta ·|Ordenação ·|filter-view-controls/);
  assert.match(app, /const selectedValues = \{ kind:currentKind, tag:currentTag, sort:currentSort, density:state\.density \}/);
});


test('dados básicos substituem a ação de alterar imagem e o retrato da ficha abre o diálogo', async () => {
  const sheet = await readFile(new URL('../src/sheet-editor.js', import.meta.url), 'utf8');
  assert.match(app, /data-action="details"[^>]*>\$\{svgIcon\('edit'\)\}Dados básicos/);
  assert.doesNotMatch(app, /data-action="image"/);
  assert.match(sheet, /class="identity-portrait-trigger" data-sheet-basic/);
  assert.doesNotMatch(sheet, /data-sheet-basic>Dados básicos/);
});

test('o diálogo de dados básicos usa enquadramento quadrado com quatro cantos e alça de rotação', () => {
  const modal = html.slice(html.indexOf('id="character-modal"'), html.indexOf('<!-- Criar pasta -->'));
  assert.match(modal, /Identificação/);
  assert.equal((modal.match(/data-crop-handle/g) || []).length, 4);
  assert.match(modal, /data-crop-rotate/);
  assert.doesNotMatch(modal, /crop-shape-toggle|Recorte circular|crop-help|crop-handle-(tm|ml|mr|bm)/);
  assert.ok(modal.indexOf('cover-image-actions') > modal.indexOf('cover-preview'));
  assert.ok(modal.indexOf('basic-fields-column') > modal.indexOf('basic-image-column'));
  assert.match(modal, /id="character-name-display"[^>]*data-basic-view="identification"/);
  assert.match(modal, /id="character-kind-display"[^>]*data-basic-view="category"/);
  assert.match(modal, /id="character-folder-display"[^>]*data-basic-view="folder"/);
  assert.match(modal, /id="character-tags-display"[^>]*data-basic-view="tags"/);
  assert.match(css, /\.modal-create\s*\{[\s\S]*?overflow:hidden/);
});

test('a rotação da imagem é guardada nos cartões e nos dados básicos', () => {
  assert.match(app, /pendingCoverRotation/);
  assert.match(app, /coverRotation: clamp\(state\.pendingCoverRotation, -180, 180, 0\)/);
  assert.match(app, /coverCropStyle\(character\)/);
  assert.match(app, /mode: rotateHandle \? 'rotate'/);
  assert.match(app, /getCoverCropTransform\(\{/);
  assert.match(css, /rotate\(var\(--cover-rotation, 0deg\)\)/);
  assert.match(css, /crop-rotate-handle/);
  assert.match(css, /\.basic-value\[hidden\].*display:none !important/);
  assert.match(css, /--basic-image-size:clamp\(/);
  assert.match(css, /overflow:hidden;[\s\S]*padding:22px/);
});

test('cartões usam o mesmo enquadramento salvo aplicado pela prévia de Dados Básicos', () => {
  assert.match(app, /import \{ coverCropStyle, getCoverCropTransform \} from '\.\/cover-crop\.js'/);
  assert.match(app, /style="\$\{coverCropStyle\(character\)\}"/);
  assert.match(app, /const crop = getCoverCropTransform\(\{/);
  assert.doesNotMatch(app, /object-position:\$\{x\}% \$\{y\}%/);
});
