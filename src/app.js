import { LocalRepository } from './local-repository.js';
import { portraitSvg } from './portraits.js';
import { coverCropStyle, getCoverCropTransform } from './cover-crop.js';
import { createBackup, downloadJson, restoreBackup, MAX_BACKUP_FILE_BYTES } from './backup.js';
import { createSerializedQueue } from './save-queue.js';
import { isOwlbearSheetJson, owlBearPayloadToLibraryCharacter, parseOwlbearStandaloneHtml } from './interoperability.js';
import { createDefaultSheet, renderSheetEditor, readSheetEditor, updateSheetEditorDerived, updateAbilityCardPreview, updateIdentityEvolution, updateHistoryPreview, createEquipmentEntry, createSheetEntry } from './sheet-editor.js';
import { CONTENT_STORAGE_KEY, EMPTY_CONTENT_LIBRARY, validateContentBundle, normalizeContentLibrary, migrateAlpha08AccessorySpaces, migrateAlpha08WeaponDefenseTraits, mergeContentLibrary, makeContentExport, contentItemToSheetEntry, contentEquipmentToSheetItem, createContentItem, formatRitualEntry } from './content-library.js';

const repository = new LocalRepository();
const enqueueSheetWrite = createSerializedQueue();
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const state = {
  characters: [],
  folders: [],
  currentFolder: '__all__',
  editingId: null,
  selectedId: null,
  draggedId: null,
  draggedFolderId: null,
  editingFolderId: null,
  confirmAction: null,
  confirmMergeAction: null,
  pendingCoverBlob: null,
  pendingCoverPosition: { x: 50, y: 50 },
  pendingCoverZoom: 1,
  pendingCoverRotation: 0,
  coverRemoved: false,
  returnToSheetAfterMetadata: false,
  activeSheetId: null,
  activeSheetTab: 'character-tab',
  sheetSaveTimer: null,
  sheetSaveRequest: 0,
  modalReturnFocus: null,
  cropInteraction: null,
  selectedIds: new Set(),
  density: 'comfortable',
  lastBackupAt: null,
  contentManagerKind: 'powers',
  contentEditKind: null,
  contentEditId: null,
  contentEditDraft: null,
  contentPickerKind: null,
  contentPickerCategory: null,
  contentPickerDescriptionsVisible: true
};

const modalIds = ['character-modal', 'folder-modal', 'folders-modal', 'folder-edit-modal', 'move-modal', 'confirm-modal', 'content-modal', 'content-edit-modal', 'content-picker-modal'];
const grid = $('#character-grid');
const searchInput = $('#search');
const kindFilter = $('#kind-filter');
const tagFilter = $('#tag-filter');
const sortSelect = $('#sort');
const toastElement = $('#toast');
let toastTimer = null;
let sheetDragSource = null;
let previewUrl = null;
let cardObjectUrls = [];
let contentLibrary = normalizeContentLibrary(EMPTY_CONTENT_LIBRARY);

function uid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const random = Math.random() * 16 | 0;
    return (character === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
  });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function svgIcon(name) {
  return `<svg aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

function notify(message) {
  toastElement.textContent = message;
  toastElement.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastElement.hidden = true; }, 2700);
}

function getModalFocusable(modal) {
  return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
    .filter(element => !element.hidden && element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
}

function showModal(id, initialFocusSelector = null) {
  const modal = document.getElementById(id);
  if (!modal) return;
  const dialog = $('.modal', modal);
  if (!dialog) return;
  if (!modalReturnFocusIsSet()) state.modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  // Modal empilhado (por exemplo, criar uma pasta a partir do gerenciador) deve ficar acima do anterior.
  const openModalCount = modalIds.filter(modalId => !$(`#${modalId}`).hidden).length;
  modal.style.zIndex = String(30 + openModalCount * 2);
  modal.hidden = false;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
  const heading = $('h1, h2, h3', dialog);
  if (heading) {
    if (!heading.id) heading.id = `${id}-title`;
    dialog.setAttribute('aria-labelledby', heading.id);
  }
  document.body.classList.add('modal-open');
  window.setTimeout(() => {
    const preferred = initialFocusSelector ? $(initialFocusSelector, dialog) : $('input:not([type="file"]):not([type="hidden"]):not([hidden]), select, textarea', dialog);
    (preferred && !preferred.disabled ? preferred : getModalFocusable(dialog)[0] || dialog).focus?.();
  }, 20);
}

function modalReturnFocusIsSet() {
  return state.modalReturnFocus instanceof HTMLElement;
}

function hideModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  modal.style.removeProperty('z-index');
  if (modalIds.every(modalId => $(`#${modalId}`).hidden)) {
    document.body.classList.remove('modal-open');
    const returnFocus = state.modalReturnFocus;
    state.modalReturnFocus = null;
    if (returnFocus?.isConnected) window.setTimeout(() => returnFocus.focus?.(), 0);
  } else {
    const nextDialog = modalIds.map(modalId => $(`#${modalId}`)).find(element => !element.hidden);
    getModalFocusable($('.modal', nextDialog) || nextDialog)[0]?.focus();
  }
}

function closeAllModals() {
  for (const id of modalIds) hideModal(id);
}

function getCharacter(id) {
  return state.characters.find(character => character.id === id) || null;
}

function folderName(folderId) {
  if (!folderId) return 'Sem pasta';
  return state.folders.find(folder => folder.id === folderId)?.name || 'Sem pasta';
}

function normalizeTags(value) {
  const parts = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(parts.map(tag => String(tag).trim().replace(/\s+/g, ' ')).filter(Boolean).map(tag => tag.slice(0, 35)))].slice(0, 30);
}

function revokeCardObjectUrls() {
  for (const url of cardObjectUrls) URL.revokeObjectURL(url);
  cardObjectUrls = [];
}

function makeCoverMarkup(character) {
  if (character.coverBlob instanceof Blob) {
    const url = URL.createObjectURL(character.coverBlob);
    cardObjectUrls.push(url);
    return `<img class="cover-image" src="${url}" alt="Imagem de ${escapeHtml(character.name)}" style="${coverCropStyle(character)}">`;
  }
  return portraitSvg(character);
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

function visibleCharacters() {
  const query = searchInput.value.trim().toLocaleLowerCase('pt-BR');
  const selectedKind = kindFilter.value;
  const selectedTag = tagFilter.value;
  let characters = state.characters.filter(character => {
    if (state.currentFolder === '__archived__') {
      if (!character.archived) return false;
    } else {
      if (character.archived) return false;
      if (state.currentFolder === '__none__' && character.folderId) return false;
      if (state.currentFolder !== '__all__' && state.currentFolder !== '__none__' && character.folderId !== state.currentFolder) return false;
    }
    if (selectedKind !== 'all' && character.kind !== selectedKind) return false;
    if (selectedTag !== 'all' && !(character.tags || []).includes(selectedTag)) return false;
    if (query) {
      const searchable = [character.name, character.role, character.organization, character.occupation, ...(character.tags || [])]
        .join(' ').toLocaleLowerCase('pt-BR');
      if (!searchable.includes(query)) return false;
    }
    return true;
  });

  switch (sortSelect.value) {
    case 'created': characters.sort((a, b) => b.createdAt - a.createdAt); break;
    case 'az': characters.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); break;
    case 'za': characters.sort((a, b) => b.name.localeCompare(a.name, 'pt-BR')); break;
    case 'manual': characters.sort((a, b) => (b.sortOrder || 0) - (a.sortOrder || 0)); break;
    default: characters.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return characters;
}

function stableTilt(id) {
  let hash = 0; for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return ((Math.abs(hash) % 7) - 3) * 0.65;
}

function renderFolderStrip() {
  const heading = state.currentFolder === '__all__' ? 'Biblioteca'
    : state.currentFolder === '__none__' ? 'Sem pasta'
      : state.currentFolder === '__archived__' ? 'Arquivados'
        : folderName(state.currentFolder);
  $('#folder-heading').textContent = heading;
  const folderButtonLabel = state.currentFolder === '__all__' ? 'Pastas'
    : state.currentFolder === '__none__' ? 'Sem pasta'
      : state.currentFolder === '__archived__' ? 'Arquivadas'
        : folderName(state.currentFolder);
  $('#folders-trigger span').textContent = folderButtonLabel;
  $('#folders-trigger').setAttribute('aria-label', state.currentFolder === '__all__' ? 'Abrir pastas' : `Pasta selecionada: ${folderButtonLabel}. Abrir pastas`);
  $('#bulk-move-folder').innerHTML = '<option value="">Sem pasta</option>' + state.folders.map(folder => `<option value="${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</option>`).join('');
  renderFolderManager();
}

function renderTagFilter() {
  const oldValue = tagFilter.value;
  const tags = [...new Set(state.characters.flatMap(character => character.tags || []))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  $('#existing-tags').innerHTML = tags.map(tag => `<option value="${escapeHtml(tag)}"></option>`).join('');
  const bulkRemove = $('#bulk-remove-tag');
  const previousBulkTag = bulkRemove.value;
  bulkRemove.innerHTML = '<option value="">Remover etiqueta…</option>' + tags.map(tag => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('');
  if (tags.includes(previousBulkTag)) bulkRemove.value = previousBulkTag;
  tagFilter.value = tags.includes(oldValue) ? oldValue : 'all';
  $('#tag-choice-options').innerHTML = [
    `<button type="button" data-filter-choice="tag" data-filter-choice-value="all">Todas Etiquetas</button>`,
    ...tags.map(tag => `<button type="button" data-filter-choice="tag" data-filter-choice-value="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`)
  ].join('');
  renderFilterChoiceUI();
}

function renderFilterChoiceUI() {
  const currentKind = kindFilter.value;
  const currentTag = tagFilter.value;
  const currentSort = sortSelect.value;
  const sortLabels = { updated: 'Mais recentes', created: 'Criados recentemente', az: 'Nome: A–Z', za: 'Nome: Z–A', manual: 'Ordem manual' };
  $('#kind-choice-label').textContent = currentKind === 'agent' ? 'Agentes' : currentKind === 'threat' ? 'Ameaças' : 'Todas as Categorias';
  $('#tag-choice-label').textContent = currentTag === 'all' ? 'Todas Etiquetas' : currentTag;
  $('#sort-choice-label').textContent = `Ordem de: ${sortLabels[currentSort] || 'Mais recentes'}`;
  $('#density-choice-label').textContent = `Densidade ${state.density === 'compact' ? 'Pequena' : 'Grande'}`;
  const selectedValues = { kind:currentKind, tag:currentTag, sort:currentSort, density:state.density };
  $$('#filter-popover [data-filter-choice]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.filterChoiceValue === selectedValues[button.dataset.filterChoice]));
  });
}

function renderActiveFilters() {
  const chips = [];
  if (kindFilter.value !== 'all') chips.push({ key: 'kind', label: kindFilter.value === 'agent' ? 'Agentes' : 'Ameaças' });
  if (tagFilter.value !== 'all') chips.push({ key: 'tag', label: tagFilter.value });
  if (searchInput.value.trim()) chips.push({ key: 'search', label: `Busca: ${searchInput.value.trim()}` });
  $('#active-filter-chips').innerHTML = chips.map(chip => `<button type="button" class="active-filter-chip" data-clear-filter="${chip.key}"><span>${escapeHtml(chip.label)}</span>${svgIcon('x')}</button>`).join('');
  $('#filter-active-count').textContent = chips.length ? String(chips.length) : '';
}

function renderCards() {
  revokeCardObjectUrls();
  const characters = visibleCharacters();
  grid.classList.toggle('is-compact', state.density === 'compact');
  grid.setAttribute('aria-label', 'Personagens da biblioteca');
  renderActiveFilters();
  renderFilterChoiceUI();
  $('#bulk-toolbar').hidden = state.selectedIds.size === 0;
  $('#bulk-count').textContent = `${state.selectedIds.size} selecionado${state.selectedIds.size === 1 ? '' : 's'}`;

  if (characters.length === 0) {
    const hasFilters = searchInput.value || kindFilter.value !== 'all' || tagFilter.value !== 'all';
    const isAllEmpty = state.characters.length === 0;
    grid.innerHTML = isAllEmpty
      ? `<div class="empty-state"><div class="empty-icon">${svgIcon('plus')}</div><strong>Sua biblioteca está vazia</strong><p>Crie sua primeira ficha para começar a organizar os personagens de Agentes &amp; Aparições.</p><button class="primary" type="button" data-empty-create>${svgIcon('plus')}Nova ficha</button></div>`
      : `<div class="empty-state"><div class="empty-icon">${svgIcon('search')}</div><strong>Nenhum personagem encontrado</strong><p>${hasFilters ? 'Altere a pesquisa ou os filtros para encontrar outras fichas.' : 'Esta área ainda não possui personagens.'}</p>${hasFilters ? '<button class="secondary" type="button" data-clear-filters>Limpar filtros</button>' : '<button class="primary" type="button" data-empty-create>Nova ficha</button>'}</div>`;
    return;
  }

  grid.innerHTML = characters.map(character => {
    const tilt = stableTilt(character.id);
    const tags = (character.tags || []).slice(0, 2).map(tag => `<span class="polaroid-tag">${escapeHtml(tag)}</span>`).join('');
    return `<article class="card ${state.selectedIds.has(character.id) ? 'is-selected' : ''}" data-id="${escapeHtml(character.id)}" data-kind="${character.kind === 'threat' ? 'threat' : 'agent'}" draggable="true" style="--card-tilt:${tilt}deg">
      <button class="card-select" type="button" data-select-card="${escapeHtml(character.id)}" aria-label="${state.selectedIds.has(character.id) ? 'Desmarcar' : 'Selecionar'} ${escapeHtml(character.name)}" aria-pressed="${state.selectedIds.has(character.id)}">${svgIcon('check')}</button>
      <button class="card-open" type="button" data-open="${escapeHtml(character.id)}" aria-label="Abrir ficha de ${escapeHtml(character.name)}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" title="Alt + ↑/↓ para reorganizar">
        <div class="polaroid-paper"><div class="portrait">${makeCoverMarkup(character)}</div><div class="polaroid-caption"><span class="card-name">${escapeHtml(character.name)}</span><span class="polaroid-category">${character.kind === 'threat' ? 'Ameaça' : 'Agente'}</span><span class="polaroid-tags">${tags}</span></div></div>
      </button>
      <img class="red-pin" src="./assets/pushpin.svg" alt="" aria-hidden="true" draggable="false">
      <button class="card-menu-button" type="button" data-menu="${escapeHtml(character.id)}" aria-label="Ações de ${escapeHtml(character.name)}" aria-expanded="false">${svgIcon('more')}</button>
      <div class="card-menu" data-menu-panel="${escapeHtml(character.id)}" hidden>
        <button type="button" data-action="edit">${svgIcon('edit')}Abrir ficha</button>
        <button type="button" data-action="details">${svgIcon('edit')}Dados básicos</button>
        <button type="button" data-action="duplicate">${svgIcon('copy')}Duplicar</button>
        <button type="button" data-action="move">${svgIcon('folder')}Mover para pasta</button>
        <button type="button" data-action="export">${svgIcon('download')}Exportar ficha</button>
        <button type="button" data-action="${character.archived ? 'restore' : 'archive'}">${svgIcon(character.archived ? 'restore' : 'archive')}${character.archived ? 'Restaurar' : 'Arquivar'}</button>
        <button type="button" class="danger" data-action="delete">${svgIcon('trash')}Excluir</button>
      </div>
    </article>`;
  }).join('');
}

function render() {
  renderFolderStrip();
  renderTagFilter();
  renderCards();
}

function closeCardMenus() {
  $$('.card-menu', grid).forEach(menu => { menu.hidden = true; });
  $$('[data-menu]', grid).forEach(button => button.setAttribute('aria-expanded', 'false'));
}

function populateFolderSelect(select, includeNoFolder = true) {
  const options = includeNoFolder ? '<option value="">Sem pasta</option>' : '';
  select.innerHTML = options + state.folders.map(folder => `<option value="${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</option>`).join('');
}

function applyPendingCoverTransform() {
  const image = $('.cover-crop-image', $('#cover-preview'));
  if (!image) return;
  const crop = getCoverCropTransform({
    coverPosition: state.pendingCoverPosition,
    coverZoom: state.pendingCoverZoom,
    coverRotation: state.pendingCoverRotation
  });
  image.style.objectPosition = '50% 50%';
  image.style.transform = `translate(${crop.offsetX}%, ${crop.offsetY}%) scale(${crop.zoom * crop.rotationScale}) rotate(${crop.rotation}deg)`;
  const rotateHandle = $('[data-crop-rotate]');
  if (rotateHandle) rotateHandle.setAttribute('aria-label', `Girar imagem. Rotação atual: ${Math.round(crop.rotation)} graus.`);
}

function updateCoverPreview() {
  const preview = $('#cover-preview');
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }
  const existing = state.editingId ? getCharacter(state.editingId) : null;
  const blob = state.pendingCoverBlob instanceof Blob
    ? state.pendingCoverBlob
    : (!state.coverRemoved ? existing?.coverBlob : null);
  const placeholder = $('.cover-placeholder', preview);
  const currentImage = $('img', preview);
  if (blob instanceof Blob) {
    previewUrl = URL.createObjectURL(blob);
    if (currentImage) currentImage.remove();
    const image = document.createElement('img');
    image.className = 'cover-crop-image';
    image.src = previewUrl;
    image.alt = 'Prévia da imagem de capa';
    preview.insertBefore(image, preview.querySelector('[data-crop-handle]'));
    if (placeholder) placeholder.hidden = true;
  } else {
    currentImage?.remove();
    if (placeholder) placeholder.hidden = false;
  }
  const hasImage = blob instanceof Blob;
  preview.classList.toggle('has-image', hasImage);
  $('#cover-crop-stage').classList.toggle('has-image', hasImage);
  $('#remove-cover').disabled = !hasImage;
  $('#reset-cover-crop').disabled = !hasImage;
  applyPendingCoverTransform();
}

function renderTagChips(tags = []) {
  const normalized = normalizeTags(tags);
  $('#tag-chips').innerHTML = normalized.map(tag => `<button type="button" class="tag-chip" data-tag="${escapeHtml(tag)}" aria-label="Remover etiqueta ${escapeHtml(tag)}"><span>${escapeHtml(tag)}</span>${svgIcon('x')}</button>`).join('');
}

function renderBasicTagDisplay(tags = []) {
  const normalized = normalizeTags(tags);
  $('#character-tags-display').innerHTML = normalized.length
    ? normalized.map(tag => `<span class="basic-tag-chip">${escapeHtml(tag)}</span>`).join('')
    : '<span class="basic-value-placeholder">Adicionar etiquetas</span>';
}

function addTagFromInput() {
  const input = $('#character-tags');
  const value = input.value.trim().replace(/,$/, '').trim();
  if (!value) return;
  const current = $$('.tag-chip', $('#tag-chips')).map(node => node.dataset.tag);
  renderTagChips([...current, ...value.split(',')]);
  input.value = '';
}

function refreshBasicValueDisplays() {
  $('#character-name-display').textContent = $('#character-name').value.trim() || 'Adicionar identificação';
  $('#character-kind-display').textContent = $('#character-kind').selectedOptions[0]?.textContent || 'Agente';
  $('#character-folder-display').textContent = $('#character-folder').selectedOptions[0]?.textContent || 'Sem pasta';
  renderBasicTagDisplay($$('.tag-chip', $('#tag-chips')).map(node => node.dataset.tag));
}

function setBasicViewMode(enabled) {
  const form = $('#character-form');
  form.classList.toggle('is-view-mode', enabled);
  for (const [key, control, display] of [
    ['identification', $('#character-name'), $('#character-name-display')],
    ['category', $('#character-kind'), $('#character-kind-display')],
    ['folder', $('#character-folder'), $('#character-folder-display')]
  ]) {
    control.hidden = enabled;
    display.hidden = !enabled;
  }
  $('#tag-editor').hidden = enabled;
  $('#character-tags-display').hidden = !enabled;
  if (enabled) refreshBasicValueDisplays();
}

function beginBasicFieldEdit(key) {
  const config = {
    identification: ['#character-name-display', '#character-name'],
    category: ['#character-kind-display', '#character-kind'],
    folder: ['#character-folder-display', '#character-folder']
  }[key];
  if (!config) return;
  const [displaySelector, controlSelector] = config;
  $(displaySelector).hidden = true;
  const control = $(controlSelector);
  control.hidden = false;
  control.focus();
  if (control instanceof HTMLInputElement && control.type === 'text') control.select();
}

function finishBasicFieldEdit(key, cancel = false) {
  const config = {
    identification: ['#character-name-display', '#character-name'],
    category: ['#character-kind-display', '#character-kind'],
    folder: ['#character-folder-display', '#character-folder']
  }[key];
  if (!config) return;
  const [displaySelector, controlSelector] = config;
  const display = $(displaySelector);
  const control = $(controlSelector);
  if (cancel && key === 'identification') control.value = display.dataset.previousValue || control.value;
  display.hidden = false;
  control.hidden = true;
  if (!cancel) {
    display.dataset.previousValue = control.value;
    refreshBasicValueDisplays();
  }
}

function resetCharacterForm() {
  $('#character-form').reset();
  renderTagChips([]);
  $('#character-folder').value = '';
  $('#cover-file').value = '';
  state.pendingCoverBlob = null;
  state.pendingCoverPosition = { x: 50, y: 50 };
  state.pendingCoverZoom = 1;
  state.pendingCoverRotation = 0;
  state.coverRemoved = false;
  setBasicViewMode(false);
  updateCoverPreview();
}

function openCharacterForm(character = null) {
  state.editingId = character?.id || null;
  state.returnToSheetAfterMetadata = Boolean(state.activeSheetId && !$('#sheet-workspace').hidden && character?.id === state.activeSheetId);
  resetCharacterForm();
  populateFolderSelect($('#character-folder'));
  $('#character-modal-title').textContent = character ? 'Dados básicos' : 'Nova ficha';
  $('#save-character').textContent = character ? 'Salvar alterações' : 'Criar personagem';
  if (!character && state.currentFolder !== '__all__' && state.currentFolder !== '__none__' && state.currentFolder !== '__archived__' && state.folders.some(folder => folder.id === state.currentFolder)) {
    $('#character-folder').value = state.currentFolder;
  }
  if (!character && state.currentFolder === '__archived__') state.currentFolder = '__all__';
  if (character) {
    $('#character-name').value = character.name || '';
    $('#character-kind').value = character.kind || 'agent';
    $('#character-folder').value = character.folderId || '';
    $('#character-tags').value = '';
    renderTagChips(character.tags || []);
    state.pendingCoverBlob = character.coverBlob instanceof Blob ? character.coverBlob : null;
    state.pendingCoverPosition = {
      x: clamp(character.coverPosition?.x, 0, 100, 50),
      y: clamp(character.coverPosition?.y, 0, 100, 50)
    };
    state.pendingCoverZoom = clamp(character.coverZoom, 1, 3, 1);
    state.pendingCoverRotation = clamp(character.coverRotation, -180, 180, 0);
    state.coverRemoved = false;
    updateCoverPreview();
  }
  setBasicViewMode(Boolean(character));
  $('#character-name-display').dataset.previousValue = $('#character-name').value;
  showModal('character-modal');
  (character ? $('#character-name-display') : $('#character-name')).focus();
}

async function saveCharacterFromForm(event) {
  event.preventDefault();
  const name = $('#character-name').value.trim();
  if (!name) {
    $('#character-name').focus();
    return;
  }

  const existing = state.editingId ? getCharacter(state.editingId) : null;
  const now = Date.now();
  const sheetData = existing?.sheetData && Object.keys(existing.sheetData).length
    ? { ...existing.sheetData }
    : createDefaultSheet(name);
  sheetData.characterName = name.slice(0, 100);
  const character = {
    ...(existing || {}),
    id: existing?.id || uid(),
    name: name.slice(0, 70),
    kind: $('#character-kind').value === 'threat' ? 'threat' : 'agent',
    role: sheetData.characterClass || existing?.role || '',
    organization: sheetData.organization || existing?.organization || '',
    occupation: sheetData.occupation || existing?.occupation || '',
    folderId: $('#character-folder').value,
    tags: normalizeTags([...$$('.tag-chip', $('#tag-chips')).map(node => node.dataset.tag), $('#character-tags').value]),
    archived: existing?.archived || false,
    coverBlob: state.pendingCoverBlob instanceof Blob ? state.pendingCoverBlob : (state.coverRemoved ? null : existing?.coverBlob || null),
    coverPosition: { ...state.pendingCoverPosition },
    coverZoom: clamp(state.pendingCoverZoom, 1, 3, 1),
    coverRotation: clamp(state.pendingCoverRotation, -180, 180, 0),
    coverShape: 'square',
    portraitKey: existing?.portraitKey || '',
    sheetData,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    sortOrder: existing?.sortOrder ?? now,
    isDemo: false
  };

  try {
    await repository.saveCharacter(character);
    hideModal('character-modal');
    state.editingId = null;
    const shouldReturnToSheet = state.returnToSheetAfterMetadata;
    state.returnToSheetAfterMetadata = false;
    await reloadData();
    if (!existing || shouldReturnToSheet) {
      await openCharacterSheet(getCharacter(character.id) || character, 'character-tab');
    } else if (state.activeSheetId === character.id && !$('#sheet-workspace').hidden) {
      await openCharacterSheet(getCharacter(character.id) || character, state.activeSheetTab);
    } else {
      notify('Dados básicos atualizados.');
    }
  } catch (error) {
    handleError(error);
  }
}


function currentOpenCharacter() {
  return state.activeSheetId ? getCharacter(state.activeSheetId) : null;
}

function collectOpenSheet() {
  const character = currentOpenCharacter();
  if (!character) return null;
  const container = $('#sheet-workspace');
  character.sheetData = readSheetEditor(container, character.sheetData || createDefaultSheet(character.name));
  character.name = String(character.sheetData.characterName || character.name).trim().slice(0, 70) || character.name;
  character.role = character.sheetData.characterClass || '';
  character.organization = character.sheetData.organization || '';
  character.occupation = character.sheetData.occupation || '';
  character.updatedAt = Date.now();
  const title = $('#sheet-title-name', container);
  if (title) title.textContent = character.name;
  updateSheetEditorDerived(container, character.sheetData);
  return character;
}

function setSheetSaveStatus(message, stateName = 'saved') {
  const status = $('#sheet-save-status');
  if (!status) return;
  status.textContent = message;
  status.dataset.state = stateName;
}

function snapshotCharacter(character) {
  return {
    ...character,
    sheetData: typeof structuredClone === 'function'
      ? structuredClone(character.sheetData)
      : JSON.parse(JSON.stringify(character.sheetData))
  };
}

function enqueueCharacterSave(character, { immediate = false, quiet = true } = {}) {
  if (!character) return Promise.resolve();
  // Captura uma versão imutável no momento da chamada. Assim, edições feitas
  // durante uma gravação não alteram o objeto que já está sendo persistido.
  const snapshot = snapshotCharacter(character);
  const requestId = ++state.sheetSaveRequest;
  const saveTask = enqueueSheetWrite(async () => {
    const isOpenSheet = state.activeSheetId === snapshot.id && !$('#sheet-workspace').hidden;
    if (isOpenSheet) setSheetSaveStatus('Salvando…', 'saving');
    try {
      await repository.saveCharacter(snapshot);
      if (isOpenSheet && state.activeSheetId === snapshot.id && requestId === state.sheetSaveRequest && !state.sheetSaveTimer) {
        setSheetSaveStatus('Salvo neste dispositivo', 'saved');
      }
      if (!quiet && immediate) notify('Ficha salva.');
    } catch (error) {
      if (isOpenSheet && state.activeSheetId === snapshot.id && requestId === state.sheetSaveRequest) setSheetSaveStatus('Erro ao salvar', 'error');
      throw error;
    }
  });
  return saveTask;
}

async function persistOpenSheet(options = {}) {
  if (state.sheetSaveTimer) {
    clearTimeout(state.sheetSaveTimer);
    state.sheetSaveTimer = null;
  }
  if (!state.activeSheetId || $('#sheet-workspace').hidden) return;
  const character = collectOpenSheet();
  return enqueueCharacterSave(character, options);
}

function queueSheetSave() {
  if (!state.activeSheetId || $('#sheet-workspace').hidden) return;
  setSheetSaveStatus('Alterações pendentes…', 'saving');
  if (state.sheetSaveTimer) clearTimeout(state.sheetSaveTimer);
  state.sheetSaveTimer = setTimeout(() => {
    state.sheetSaveTimer = null;
    persistOpenSheet({ quiet: true }).catch(handleError);
  }, 450);
}

function renderOpenSheet(activeTab = state.activeSheetTab) {
  const character = currentOpenCharacter();
  if (!character) return;
  state.activeSheetTab = activeTab;
  renderSheetEditor(character, $('#sheet-workspace'), activeTab);
  setSheetSaveStatus('Salvo neste dispositivo', 'saved');
}

async function openCharacterSheet(character, activeTab = 'character-tab') {
  if (!character) return;
  if (state.activeSheetId && state.activeSheetId !== character.id && !$('#sheet-workspace').hidden) {
    await persistOpenSheet({ quiet: true });
  }
  character.sheetData = character.sheetData && Object.keys(character.sheetData).length
    ? character.sheetData : createDefaultSheet(character.name);
  state.activeSheetId = character.id;
  state.activeSheetTab = activeTab;
  if (state.sheetSaveTimer) clearTimeout(state.sheetSaveTimer);
  state.sheetSaveTimer = null;
  closeAllModals();
  $('#app').hidden = true;
  $('#sheet-workspace').hidden = false;
  document.body.classList.add('sheet-open');
  renderOpenSheet(activeTab);
  await enqueueCharacterSave(character, { quiet: true });
}

async function closeCharacterSheet() {
  if (!state.activeSheetId) return;
  await persistOpenSheet({ immediate: true, quiet: true });
  if (state.sheetSaveTimer) clearTimeout(state.sheetSaveTimer);
  state.sheetSaveTimer = null;
  $('#sheet-workspace').hidden = true;
  $('#sheet-workspace').innerHTML = '';
  $('#app').hidden = false;
  document.body.classList.remove('sheet-open');
  state.activeSheetId = null;
  state.activeSheetTab = 'character-tab';
  await reloadData();
}

async function switchSheetTab(tab) {
  if (!currentOpenCharacter()) return;
  await persistOpenSheet({ quiet: true });
  const character = currentOpenCharacter();
  if (!character) return;
  state.activeSheetTab = tab;
  renderSheetEditor(character, $('#sheet-workspace'), tab);
  setSheetSaveStatus('Salvo neste dispositivo', 'saved');
  $(`[data-sheet-tab="${tab}"]`, $('#sheet-workspace'))?.focus({ preventScroll: true });
}

async function rerenderSheetAfterMutation() {
  // A ficha já foi coletada antes da mutação. Coletá-la novamente antes de
  // renderizar descartaria o item recém-adicionado, pois ele ainda não existe no DOM.
  const character = currentOpenCharacter();
  if (!character) return;
  character.updatedAt = Date.now();
  if (state.sheetSaveTimer) {
    clearTimeout(state.sheetSaveTimer);
    state.sheetSaveTimer = null;
  }
  const savePromise = enqueueCharacterSave(character, { quiet: true });
  renderOpenSheet(state.activeSheetTab);
  setSheetSaveStatus('Salvando…', 'saving');
  try {
    await savePromise;
  } catch (error) { handleError(error); }
}

async function exportOpenSheet() {
  const character = collectOpenSheet();
  if (!character) return;
  await persistOpenSheet({ quiet: true });
  await exportSingleCharacter(character);
}

function beginIdentityEdit(trigger) {
  const wrapper = trigger.closest('[data-identity-item]');
  if (!wrapper) return;
  const editor = wrapper.querySelector('[data-identity-editor]');
  const source = wrapper.querySelector('[data-sheet-field]');
  if (!editor || !source) return;
  trigger.hidden = true;
  editor.hidden = false;
  editor.value = source.value;
  editor.dataset.originalValue = source.value;
  editor.focus();
  if (editor.tagName === 'INPUT') editor.select?.();
}

function finishIdentityEdit(editor, commit = true, restoreFocus = false) {
  if (!editor || editor.hidden) return;
  const wrapper = editor.closest('[data-identity-item]');
  const trigger = wrapper?.querySelector('[data-identity-edit]');
  const display = wrapper?.querySelector('[data-identity-display]');
  const source = wrapper?.querySelector('[data-sheet-field]');
  const key = editor.dataset.identityEditor;
  if (!wrapper || !trigger || !display || !source) return;
  source.value = commit ? editor.value : (editor.dataset.originalValue || '');
  editor.value = source.value;
  const emptyLabel = trigger.dataset.placeholder || 'Adicionar informação';
  display.textContent = key === 'evolution' ? `${Math.max(0, Math.min(100, Number.parseInt(source.value, 10) || 0))}%` : (source.value || emptyLabel);
  if (key === 'evolution') updateIdentityEvolution(wrapper, source.value);
  editor.hidden = true;
  trigger.hidden = false;
  collectOpenSheet();
  queueSheetSave();
  if (!commit || restoreFocus) trigger.focus?.({ preventScroll: true });
}

function beginHistoryEdit(trigger) {
  const panel = trigger.closest('[data-history-panel]');
  const editor = panel?.querySelector('[data-history-editor]');
  if (!panel || !editor) return;
  editor.dataset.originalValue = editor.value;
  trigger.hidden = true;
  editor.hidden = false;
  editor.focus();
  editor.setSelectionRange?.(editor.value.length, editor.value.length);
}

function finishHistoryEdit(editor, commit = true, restoreFocus = false) {
  if (!editor || editor.hidden) return;
  const panel = editor.closest('[data-history-panel]');
  const trigger = panel?.querySelector('[data-history-trigger]');
  if (!panel || !trigger) return;
  if (!commit) editor.value = editor.dataset.originalValue ?? editor.value;
  editor.hidden = true;
  trigger.hidden = false;
  updateHistoryPreview(panel, editor.value);
  queueSheetSave();
  if (!commit || restoreFocus) trigger.focus?.({ preventScroll: true });
}

function beginAbilityInlineEdit(trigger) {
  const card = trigger.closest('[data-entry-card]');
  const field = trigger.dataset.entryInlineTrigger;
  const wrapper = trigger.closest('.ability-inline-field');
  const editor = wrapper?.querySelector(`[data-inline-entry-editor="${field}"]`);
  const source = wrapper?.querySelector(`[data-entry-field="${field}"]`);
  if (!card || !editor || !source) return;
  trigger.hidden = true;
  editor.hidden = false;
  editor.value = source.value;
  editor.dataset.originalValue = source.value;
  editor.focus();
  if (editor.tagName === 'INPUT') editor.select?.();
}

function finishAbilityInlineEdit(editor, commit = true, restoreFocus = false) {
  if (!editor || editor.hidden) return;
  const wrapper = editor.closest('.ability-inline-field');
  const card = editor.closest('[data-entry-card]');
  const field = editor.dataset.inlineEntryEditor;
  const trigger = wrapper?.querySelector(`[data-entry-inline-trigger="${field}"]`);
  const source = wrapper?.querySelector(`[data-entry-field="${field}"]`);
  if (!wrapper || !card || !trigger || !source) return;
  source.value = commit ? editor.value : (editor.dataset.originalValue || '');
  editor.value = source.value;
  editor.hidden = true;
  trigger.hidden = false;
  updateAbilityCardPreview(card);
  queueSheetSave();
  if (!commit || restoreFocus) trigger.focus?.({ preventScroll: true });
}

function beginEquipmentInlineEdit(trigger) {
  const card = trigger.closest('[data-equipment-card]');
  const key = trigger.dataset.equipmentEdit;
  const item = trigger.closest('.equipment-data-item');
  const editor = card?.querySelector(`[data-equipment-field="${key}"]`);
  const editRow = item?.querySelector('.equipment-edit-row');
  if (!card || !editor || editor.type === 'checkbox' || !editRow) return;
  trigger.classList.add('is-editing');
  trigger.setAttribute('aria-hidden', 'true');
  editRow.hidden = false;
  editor.hidden = false;
  item.classList.add('is-editing');
  editor.dataset.originalValue = editor.value;
  editor.focus();
  if (editor.tagName === 'INPUT' && editor.type !== 'number') editor.select?.();
}

function updateEquipmentDisplay(editor) {
  const card = editor.closest('[data-equipment-card]');
  const key = editor.dataset.equipmentField;
  const trigger = card?.querySelector(`[data-equipment-edit="${key}"]`);
  const display = trigger?.querySelector('[data-equipment-display-text]');
  if (!trigger || !display) return;
  const value = editor.tagName === 'SELECT'
    ? (editor.selectedOptions[0]?.textContent || '')
    : editor.value;
  if (trigger.dataset.equipmentFormat === 'spaces' || trigger.dataset.equipmentFormat === 'uses') {
    const count = Math.max(0, Number.parseInt(value, 10) || 0);
    const unit = trigger.dataset.equipmentFormat === 'spaces'
      ? (count === 1 ? 'Espaço' : 'Espaços')
      : (count === 1 ? 'uso' : 'usos');
    display.textContent = `${count} ${unit}`;
  } else {
    display.textContent = value.trim() || (key === 'description' ? 'Adicionar descrição' : 'Não definido');
  }
}

function finishEquipmentInlineEdit(editor, commit = true, restoreFocus = false) {
  if (!editor || editor.hidden || editor.type === 'checkbox') return;
  const card = editor.closest('[data-equipment-card]');
  const key = editor.dataset.equipmentField;
  const trigger = card?.querySelector(`[data-equipment-edit="${key}"]`);
  const item = editor.closest('.equipment-data-item');
  const editRow = item?.querySelector('.equipment-edit-row');
  if (!card || !trigger || !item || !editRow) return;
  if (!commit) editor.value = editor.dataset.originalValue ?? editor.value;
  updateEquipmentDisplay(editor);
  editor.hidden = true;
  editRow.hidden = true;
  item.classList.remove('is-editing');
  trigger.classList.remove('is-editing');
  trigger.removeAttribute('aria-hidden');
  trigger.hidden = false;
  queueSheetSave();
  if (!commit || restoreFocus) trigger.focus?.({ preventScroll: true });
}
function onSheetFocusOut(event) {
  const target = event.target;
  if (target.matches?.('[data-history-editor]')) {
    finishHistoryEdit(target, true);
    return;
  }
  if (target.matches?.('[data-identity-editor]')) {
    finishIdentityEdit(target, true);
    return;
  }
  if (target.matches?.('[data-inline-entry-editor]')) {
    finishAbilityInlineEdit(target, true);
    return;
  }
  if (target.matches?.('[data-equipment-field]') && target.type !== 'checkbox') finishEquipmentInlineEdit(target, true);
}

function markSheetSortTarget(card, active) {
  if (!card) return;
  card.classList.toggle('sheet-sort-drop-target', active);
}

function finishSheetSortDrag() {
  if (!sheetDragSource) return;
  const dragged = sheetDragSource;
  sheetDragSource = null;
  dragged.classList.remove('sheet-sort-dragging');
  $$('.sheet-sort-drop-target', $('#sheet-workspace')).forEach(card => markSheetSortTarget(card, false));
  collectOpenSheet();
  queueSheetSave();
}

function onSheetSortDragStart(event) {
  const handle = event.target.closest?.('[data-sheet-drag-handle]');
  const card = handle?.closest('[data-sheet-sort-item]');
  if (!handle || !card) {
    event.preventDefault();
    return;
  }
  sheetDragSource = card;
  card.classList.add('sheet-sort-dragging');
  event.dataTransfer?.setData('text/plain', card.dataset.sheetSortScope || 'sheet-item');
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
}

function onSheetSortDragOver(event) {
  if (!sheetDragSource) return;
  const target = event.target.closest?.('[data-sheet-sort-item]');
  if (!target || target === sheetDragSource || target.parentElement !== sheetDragSource.parentElement || target.dataset.sheetSortScope !== sheetDragSource.dataset.sheetSortScope) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  const rect = target.getBoundingClientRect();
  const insertBefore = event.clientY < rect.top + rect.height / 2;
  const parent = target.parentElement;
  $$('.sheet-sort-drop-target', parent).forEach(card => markSheetSortTarget(card, false));
  markSheetSortTarget(target, true);
  if (insertBefore) parent.insertBefore(sheetDragSource, target);
  else parent.insertBefore(sheetDragSource, target.nextSibling);
}

function onSheetSortDrop(event) {
  if (!sheetDragSource) return;
  const target = event.target.closest?.('[data-sheet-sort-item]');
  if (target && target.parentElement === sheetDragSource.parentElement && target.dataset.sheetSortScope === sheetDragSource.dataset.sheetSortScope) {
    event.preventDefault();
  }
  finishSheetSortDrag();
}

function moveSheetSortItemWithKeyboard(handle, direction) {
  const card = handle.closest('[data-sheet-sort-item]');
  const parent = card?.parentElement;
  if (!card || !parent) return false;
  const siblings = [...parent.children].filter(child => child.matches?.('[data-sheet-sort-item]') && child.dataset.sheetSortScope === card.dataset.sheetSortScope);
  const index = siblings.indexOf(card);
  const target = siblings[index + direction];
  if (!target) return false;
  if (direction < 0) parent.insertBefore(card, target);
  else parent.insertBefore(target, card);
  handle.focus({ preventScroll: true });
  collectOpenSheet();
  queueSheetSave();
  return true;
}

function onSheetKeyDown(event) {
  const target = event.target;
  const sortHandle = target.closest?.('[data-sheet-drag-handle]');
  if (sortHandle && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault();
    moveSheetSortItemWithKeyboard(sortHandle, event.key === 'ArrowUp' ? -1 : 1);
    return;
  }
  const tab = target.closest?.('[data-sheet-tab]');
  if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    const tabs = $$('[data-sheet-tab]', $('#sheet-workspace'));
    const currentIndex = tabs.indexOf(tab);
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const nextTab = tabs[nextIndex];
    if (nextTab) {
      event.preventDefault();
      const nextId = nextTab.dataset.sheetTab;
      switchSheetTab(nextId).then(() => $(`[data-sheet-tab="${nextId}"]`, $('#sheet-workspace'))?.focus()).catch(handleError);
    }
    return;
  }
  if (target.closest?.('[data-history-trigger] a')) return;
  const historyTrigger = target.closest?.('[data-history-trigger]');
  if (historyTrigger && ['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    beginHistoryEdit(historyTrigger);
    return;
  }
  if (target.matches?.('[data-history-editor]')) {
    if (event.key === 'Escape') {
      event.preventDefault();
      finishHistoryEdit(target, false);
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      finishHistoryEdit(target, true, true);
    }
    return;
  }
  const abilityTrigger = target.closest?.('[data-entry-inline-trigger][role="button"]');
  if (abilityTrigger && ['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    beginAbilityInlineEdit(abilityTrigger);
    return;
  }
  const identity = target.closest?.('[data-identity-editor]');
  const ability = target.closest?.('[data-inline-entry-editor]');
  const equipment = target.closest?.('[data-equipment-field]');
  if (!identity && !ability && !equipment) return;
  const finish = commit => {
    if (identity) finishIdentityEdit(identity, commit, true);
    else if (ability) finishAbilityInlineEdit(ability, commit, true);
    else finishEquipmentInlineEdit(equipment, commit, true);
  };
  if (event.key === 'Escape') {
    event.preventDefault();
    finish(false);
    return;
  }
  if (event.key === 'Enter' && !event.isComposing) {
    const multiline = target.tagName === 'TEXTAREA';
    if (!multiline || event.ctrlKey || event.metaKey) {
      event.preventDefault();
      finish(true);
    }
  }
}

function onSheetClick(event) {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const entryGridToggle = target.closest('[data-entry-grid-toggle]');
  if (entryGridToggle) {
    const kind = entryGridToggle.dataset.entryGridToggle;
    const nextColumns = Number(entryGridToggle.dataset.columns) === 3 ? 2 : 3;
    try { localStorage.setItem(`aa-fichas:entry-grid:${kind}`, String(nextColumns)); } catch (error) {
      console.info('Não foi possível salvar a preferência de visualização:', error);
    }
    const list = $(`[data-entry-list="${kind}"]`, $('#sheet-workspace'));
    if (list) {
      list.dataset.entryColumns = String(nextColumns);
      list.style.setProperty('--entry-columns', String(nextColumns));
    }
    entryGridToggle.dataset.columns = String(nextColumns);
    entryGridToggle.setAttribute('aria-label', `Alternar visualização: ${nextColumns} colunas`);
    entryGridToggle.setAttribute('aria-pressed', String(nextColumns === 3));
    entryGridToggle.title = `Visualização em ${nextColumns} colunas`;
    entryGridToggle.innerHTML = `<span class="entry-grid-toggle-icon" style="--entry-grid-columns:${nextColumns}" aria-hidden="true">${Array.from({ length: nextColumns }, () => '<span></span>').join('')}</span>`;
    return;
  }
  if (target.closest('[data-history-trigger] a')) return;
  const historyTrigger = target.closest('[data-history-trigger]');
  if (historyTrigger) { beginHistoryEdit(historyTrigger); return; }
  const identityTrigger = target.closest('[data-identity-edit]');
  if (identityTrigger) { beginIdentityEdit(identityTrigger); return; }
  const abilityInlineTrigger = target.closest('[data-entry-inline-trigger]');
  if (abilityInlineTrigger) { beginAbilityInlineEdit(abilityInlineTrigger); return; }
  const equipmentCollapse = target.closest('[data-equipment-collapse]');
  if (equipmentCollapse) {
    const card = equipmentCollapse.closest('[data-equipment-card]');
    const body = card?.querySelector('.equipment-card-body');
    if (!card || !body) return;
    const collapsed = card.dataset.detailsCollapsed !== 'true';
    card.dataset.detailsCollapsed = String(collapsed);
    card.classList.toggle('is-collapsed', collapsed);
    body.hidden = collapsed;
    const expanded = !collapsed;
    equipmentCollapse.setAttribute('aria-expanded', String(expanded));
    equipmentCollapse.setAttribute('aria-label', collapsed ? 'Mostrar informações' : 'Ocultar informações');
    equipmentCollapse.title = collapsed ? 'Mostrar informações' : 'Ocultar informações';
    const nameTrigger = card.querySelector('[data-equipment-edit="name"]');
    if (nameTrigger) {
      nameTrigger.disabled = collapsed;
      nameTrigger.setAttribute('aria-disabled', String(collapsed));
    }
    queueSheetSave();
    return;
  }
  const equipmentEdit = target.closest('[data-equipment-edit]');
  if (equipmentEdit) {
    if (equipmentEdit.disabled || equipmentEdit.closest('[data-equipment-card]')?.dataset.detailsCollapsed === 'true') return;
    beginEquipmentInlineEdit(equipmentEdit);
    return;
  }
  const equipmentQuickToggle = target.closest('[data-equipment-quick-toggle]');
  if (equipmentQuickToggle) {
    const card = equipmentQuickToggle.closest('[data-equipment-card]');
    const key = equipmentQuickToggle.dataset.equipmentQuickToggle;
    const input = card?.querySelector(`[data-equipment-field="${key}"]`);
    if (!input || input.type !== 'checkbox') return;
    input.checked = !input.checked;
    equipmentQuickToggle.setAttribute('aria-pressed', String(input.checked));
    equipmentQuickToggle.classList.toggle('is-active', input.checked);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const resourceSettings = target.closest('[data-resource-settings]');
  if (resourceSettings) {
    const dialog = $(`[data-resource-dialog=\"${resourceSettings.dataset.resourceSettings}\"]`, $('#sheet-workspace'));
    if (dialog && !dialog.open) dialog.showModal();
    return;
  }
  const closeResourceSettings = target.closest('[data-close-resource-dialog]');
  if (closeResourceSettings) {
    const dialog = $(`[data-resource-dialog=\"${closeResourceSettings.dataset.closeResourceDialog}\"]`, $('#sheet-workspace'));
    if (dialog?.open) dialog.close();
    return;
  }
  const defenseToggle = target.closest('[data-sheet-toggle]');
  if (defenseToggle) {
    const character = collectOpenSheet();
    if (!character) return;
    const key = defenseToggle.dataset.sheetToggle;
    character.sheetData[key] = !Boolean(character.sheetData[key]);
    updateSheetEditorDerived($('#sheet-workspace'), character.sheetData);
    queueSheetSave();
    return;
  }
  const abilityExpand = target.closest('[data-entry-expand]');
  if (abilityExpand) {
    const card = abilityExpand.closest('[data-entry-card]');
    const content = card?.querySelector('[data-entry-content]');
    if (!card || !content) return;
    const expanded = card.dataset.entryExpanded !== 'true';
    card.dataset.entryExpanded = String(expanded);
    content.hidden = !expanded;
    abilityExpand.setAttribute('aria-expanded', String(expanded));
    const entryLabel = ({ powers: 'poder', rituals: 'ritual', parameters: 'parâmetro', traumas: 'trauma' })[card.dataset.entryKind] || 'item';
    const actionLabel = expanded ? 'Recolher' : 'Expandir';
    abilityExpand.setAttribute('aria-label', `${actionLabel} ${entryLabel}`);
    abilityExpand.title = `${actionLabel} ${entryLabel}`;
    return;
  }
  const back = target.closest('[data-sheet-back]');
  if (back) { closeCharacterSheet().catch(handleError); return; }
  const tab = event.target.closest('[data-sheet-tab]');
  if (tab) { switchSheetTab(tab.dataset.sheetTab).catch(handleError); return; }
  if (event.target.closest('[data-sheet-basic]')) {
    const character = currentOpenCharacter();
    if (character) {
      persistOpenSheet({ immediate: true, quiet: true })
        .then(() => openCharacterForm(currentOpenCharacter() || character))
        .catch(handleError);
    }
    return;
  }
  if (event.target.closest('[data-sheet-export]')) { exportOpenSheet().catch(handleError); return; }
  const step = event.target.closest('[data-resource-step]');
  if (step) {
    const character = collectOpenSheet();
    if (!character) return;
    const prefix = step.dataset.resourceStep;
    const key = `${prefix}Normal`;
    const chronic = Number(character.sheetData[`${prefix}Chronic`] || 0);
    const terminalKey = prefix === 'resourceOne' ? 'resourceOneDeadAt' : 'resourceTwoInsaneAt';
    const terminalLimit = Number(character.sheetData[terminalKey] || 9999);
    const next = Number(character.sheetData[key] || 0) + Number(step.dataset.delta || 0);
    character.sheetData[key] = Math.max(0, Math.min(Math.max(0, terminalLimit - chronic), next));
    updateSheetEditorDerived($('#sheet-workspace'), character.sheetData);
    queueSheetSave();
    return;
  }
  const addEquipment = event.target.closest('[data-add-equipment]');
  if (addEquipment) {
    if (!currentOpenCharacter()) return;
    openContentPicker('equipment', addEquipment.dataset.addEquipment);
    return;
  }
  const removeEquipment = event.target.closest('[data-remove-equipment]');
  if (removeEquipment) {
    const character = collectOpenSheet();
    if (!character) return;
    character.sheetData.inventory = character.sheetData.inventory.filter(item => item.id !== removeEquipment.dataset.removeEquipment);
    rerenderSheetAfterMutation().catch(handleError);
    return;
  }
  const addEntry = event.target.closest('[data-add-entry]');
  if (addEntry) {
    if (!currentOpenCharacter()) return;
    const kind = addEntry.dataset.addEntry;
    if (kind === 'parameters' || kind === 'traumas') {
      addBlankSheetEntry(kind);
    } else {
      openContentPicker(kind);
    }
    return;
  }
  const removeEntry = event.target.closest('[data-remove-entry]');
  if (removeEntry) {
    const character = collectOpenSheet();
    if (!character) return;
    const key = removeEntry.dataset.entryKind;
    character.sheetData[key] = character.sheetData[key].filter(item => item.id !== removeEntry.dataset.removeEntry);
    rerenderSheetAfterMutation().catch(handleError);
  }
}

function onSheetInput(event) {
  const target = event.target;
  const identityEditor = target.matches('[data-identity-editor]');
  const abilityEditor = target.matches('[data-inline-entry-editor]');
  if (!target.matches('[data-sheet-field], [data-skill-rank], [data-equipment-field], [data-entry-field], [data-identity-editor], [data-inline-entry-editor]')) return;
  if (identityEditor) {
    const wrapper = target.closest('[data-identity-item]');
    const source = wrapper?.querySelector('[data-sheet-field]');
    if (source) source.value = target.value;
    if (target.dataset.identityEditor === 'evolution') updateIdentityEvolution(wrapper, target.value);
  }
  if (abilityEditor) {
    const source = target.closest('.ability-inline-field')?.querySelector('[data-entry-field]');
    if (source) source.value = target.value;
  }
  if (target.matches('[data-equipment-field]') && target.type !== 'checkbox') updateEquipmentDisplay(target);
  const character = collectOpenSheet();
  if (!character) return;
  if (target.dataset.identityEditor === 'characterName') {
    const title = $('#sheet-title-name');
    if (title) title.textContent = target.value.trim() || 'Identificação';
  }
  queueSheetSave();
}

function onSheetChange(event) {
  const target = event.target;
  if (target.matches('[data-sheet-field], [data-skill-rank], [data-equipment-field], [data-entry-field], [data-identity-editor], [data-inline-entry-editor]')) {
    if (target.matches('[data-identity-editor]')) {
      const source = target.closest('[data-identity-item]')?.querySelector('[data-sheet-field]');
      if (source) source.value = target.value;
    }
    if (target.matches('[data-inline-entry-editor]')) {
      const source = target.closest('.ability-inline-field')?.querySelector('[data-entry-field]');
      if (source) source.value = target.value;
    }
    const character = collectOpenSheet();
    if (!character) return;
    for (const key of ['resourceOneHurtAt','resourceOneUnconscious','resourceOneDeadAt','resourceTwoStressedAt','resourceTwoUnconscious','resourceTwoInsaneAt']) {
      const normalizedField = $(`[data-sheet-field="${key}"]`, $('#sheet-workspace'));
      if (normalizedField && target.dataset.sheetField === key) normalizedField.value = String(character.sheetData[key]);
    }
    updateSheetEditorDerived($('#sheet-workspace'), character.sheetData);
    queueSheetSave();
    const equipmentCard = target.closest('[data-equipment-card]');
    if (equipmentCard?.dataset.equipmentCategory === 'supply' && target.matches('[data-equipment-field="usesEnabled"]')) {
      rerenderSheetAfterMutation().catch(handleError);
      return;
    }
    const isArmorSelection = target.matches('[data-equipment-field="equipped"], [data-equipment-field="armorKind"]');
    if (equipmentCard?.dataset.equipmentCategory === 'armor' && isArmorSelection) {
      const equipped = $('[data-equipment-field="equipped"]', equipmentCard);
      const armorKind = $('[data-equipment-field="armorKind"]', equipmentCard)?.value;
      if (equipped?.checked && armorKind !== 'escudo') {
        for (const other of $$('[data-equipment-card][data-equipment-category="armor"]', $('#sheet-workspace'))) {
          if (other === equipmentCard || $('[data-equipment-field="armorKind"]', other)?.value === 'escudo') continue;
          const checkbox = $('[data-equipment-field="equipped"]', other);
          if (checkbox) {
            checkbox.checked = false;
            const statusButton = $('[data-equipment-quick-toggle="equipped"]', other);
            if (statusButton) {
              statusButton.setAttribute('aria-pressed', 'false');
              statusButton.classList.remove('is-active');
            }
          }
        }
      }
      const updated = collectOpenSheet();
      if (updated) updateSheetEditorDerived($('#sheet-workspace'), updated.sheetData);
      if (target.matches('[data-equipment-field="armorKind"]')) rerenderSheetAfterMutation().catch(handleError);
    }
  }
}

function beginCropInteraction(event) {
  if (!state.pendingCoverBlob) return;
  const stage = $('#cover-crop-stage');
  const preview = $('#cover-preview');
  const rotateHandle = event.target.closest('[data-crop-rotate]');
  const handle = event.target.closest('[data-crop-handle]');
  const rect = preview.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const pointerAngle = Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI;
  const startDistance = Math.max(1, Math.hypot(event.clientX - centerX, event.clientY - centerY));
  state.cropInteraction = {
    mode: rotateHandle ? 'rotate' : handle ? 'zoom' : 'move',
    startX: event.clientX,
    startY: event.clientY,
    centerX, centerY,
    startDistance,
    startAngle: pointerAngle,
    startRotation: state.pendingCoverRotation,
    startZoom: state.pendingCoverZoom,
    startPosition: { ...state.pendingCoverPosition },
    width: rect.width,
    height: rect.height
  };
  try { stage.setPointerCapture?.(event.pointerId); } catch { /* Document-level pointer listeners remain active. */ }
  event.preventDefault();
}

function moveCropInteraction(event) {
  const drag = state.cropInteraction;
  if (!drag) return;
  if (drag.mode === 'rotate') {
    const angle = Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX) * 180 / Math.PI;
    let difference = angle - drag.startAngle;
    if (difference > 180) difference -= 360;
    if (difference < -180) difference += 360;
    state.pendingCoverRotation = clamp(drag.startRotation + difference, -180, 180, 0);
  } else if (drag.mode === 'zoom') {
    const distance = Math.max(1, Math.hypot(event.clientX - drag.centerX, event.clientY - drag.centerY));
    state.pendingCoverZoom = clamp(drag.startZoom * distance / drag.startDistance, 1, 3, 1);
  } else {
    if (drag.startZoom <= 1.01) return;
    const panZoom = drag.startZoom - 1;
    state.pendingCoverPosition.x = clamp(drag.startPosition.x - (event.clientX - drag.startX) / Math.max(1, drag.width) * 100 / panZoom, 0, 100, 50);
    state.pendingCoverPosition.y = clamp(drag.startPosition.y - (event.clientY - drag.startY) / Math.max(1, drag.height) * 100 / panZoom, 0, 100, 50);
  }
  applyPendingCoverTransform();
}

function endCropInteraction() { state.cropInteraction = null; }

function openFolderModal() {
  $('#folder-form').reset();
  showModal('folder-modal');
  $('#folder-name').focus();
}

function renderFolderManager() {
  const systems = $('#folder-system-choices');
  if (systems) {
    const items = [
      ['__all__', 'Todas as fichas', 'folder'],
      ['__none__', 'Sem pasta', 'folder'],
      ['__archived__', 'Arquivadas', 'archive']
    ];
    systems.innerHTML = items.map(([id, label, icon]) => `<button type="button" class="folder-system-choice" data-select-folder="${id}" aria-pressed="${state.currentFolder === id}">${svgIcon(icon)}<span>${label}</span></button>`).join('');
  }
  const list = $('#folder-manager-list');
  if (!list) return;
  if (state.folders.length === 0) {
    list.innerHTML = '<div class="folder-manager-empty">Nenhuma pasta criada.</div>';
    return;
  }
  list.innerHTML = state.folders.map(folder => `
    <div class="folder-manager-row" data-folder-row="${escapeHtml(folder.id)}" draggable="true">
      <button type="button" class="folder-manager-select" data-select-folder="${escapeHtml(folder.id)}" aria-pressed="${state.currentFolder === folder.id}">
        ${svgIcon('folder')}<span>${escapeHtml(folder.name)}</span>
      </button>
      <div class="folder-manager-actions">
        <button type="button" class="folder-drag-handle" draggable="true" title="Arrastar para reordenar" aria-label="Arrastar para reordenar ${escapeHtml(folder.name)}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown">${svgIcon('grip')}</button>
        <button type="button" data-edit-folder="${escapeHtml(folder.id)}" title="Editar pasta" aria-label="Editar ${escapeHtml(folder.name)}">${svgIcon('edit')}</button>
      </div>
    </div>`).join('');
}

function openFolderEditor(id) {
  const folder = state.folders.find(item => item.id === id);
  if (!folder) return;
  state.editingFolderId = id;
  const nameDisplay = $('#folder-edit-name-display');
  const nameInput = $('#folder-edit-name');
  nameDisplay.textContent = folder.name;
  nameDisplay.hidden = false;
  nameInput.value = folder.name;
  nameInput.hidden = true;
  const characters = [...state.characters].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  $('#folder-character-list').innerHTML = characters.length ? characters.map(character => {
    const assigned = character.folderId === id;
    return `<button type="button" class="folder-character-assignment${assigned ? ' is-assigned' : ''}" data-folder-character="${escapeHtml(character.id)}" aria-pressed="${assigned}">
      <span class="folder-character-name">${escapeHtml(character.name)}</span>
      <span class="folder-character-state">${assigned ? 'Nesta pasta' : 'Adicionar à pasta'}</span>
    </button>`;
  }).join('') : '<div class="folder-manager-empty">Nenhuma ficha disponível.</div>';
  showModal('folder-edit-modal', '#folder-edit-name-display');
}

function openFolderManager() {
  renderFolderManager();
  showModal('folders-modal');
}

function openMoveModal(character) {
  state.selectedId = character.id;
  $('#move-modal-title').textContent = `Mover: ${character.name}`;
  const choices = [{ id: '', name: 'Sem pasta' }, ...state.folders.map(folder => ({ id: folder.id, name: folder.name }))];
  const current = character.folderId || '';
  $('#move-folder').value = current;
  $('#move-folder-display').textContent = choices.find(item => item.id === current)?.name || 'Sem pasta';
  $('#move-folder-options').innerHTML = choices.map(item => `<button type="button" data-move-folder-choice="${escapeHtml(item.id)}" aria-pressed="${item.id === current}">${escapeHtml(item.name)}</button>`).join('');
  $('#move-folder-options').hidden = true;
  $('#move-folder-display').setAttribute('aria-expanded', 'false');
  showModal('move-modal', '#move-folder-display');
}

function askConfirmation(title, message, action, confirmText = 'Confirmar', mergeAction = null) {
  state.confirmAction = action;
  state.confirmMergeAction = mergeAction;
  $('#confirm-merge').hidden = typeof mergeAction !== 'function';
  $('#confirm-title').textContent = title;
  $('#confirm-message').textContent = message;
  $('#confirm-accept').textContent = confirmText;
  showModal('confirm-modal');
}

async function duplicateCharacter(character) {
  const copy = {
    ...character,
    id: uid(),
    name: `${character.name} (cópia)`.slice(0, 70),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    sortOrder: Date.now(),
    isDemo: false,
    coverPosition: { ...character.coverPosition },
    coverRotation: clamp(character.coverRotation, -180, 180, 0),
    sheetData: JSON.parse(JSON.stringify(character.sheetData || {}))
  };
  await repository.saveCharacter(copy);
  await reloadData();
  notify('Cópia adicionada à biblioteca.');
}

async function exportSingleCharacter(character) {
  const backup = await createBackup([character], []);
  downloadJson({
    format: 'aa-fichas-character',
    version: 1,
    exportedAt: backup.exportedAt,
    character: backup.characters[0]
  }, `${safeFilename(character.name)}.aaficha.json`);
  notify('Ficha exportada.');
}

function contentKindLabel(kind) {
  return ({ powers: 'Poderes', rituals: 'Rituais', equipment: 'Equipamentos' })[kind] || 'Conteúdo';
}

function contentItemSubtitle(kind, item) {
  if (kind === 'powers') return item.className || 'Poder universal';
  if (kind === 'rituals') return `${item.circles ?? 0} ${Number(item.circles) === 1 ? 'Círculo' : 'Círculos'}${item.duration ? ` · ${item.duration}` : ''}`;
  return [item.group, item.type === 'weapon' ? item.data?.skill === 'armas-de-fogo' ? 'Armas de Fogo' : 'Armas Simples' : '', item.type === 'accessory' ? 'Acessório' : ''].filter(Boolean).join(' · ');
}

function contentItemBadges(kind, item) {
  if (kind === 'powers') return [item.className || 'Universal'];
  if (kind === 'rituals') return [
    `${item.circles ?? 0} ${Number(item.circles) === 1 ? 'Círculo' : 'Círculos'}`,
    item.duration
  ].filter(Boolean);
  const typeLabels = { weapon: 'Arma', armor: 'Armadura', shield: 'Escudo', supply: 'Suprimento', accessory: 'Acessório' };
  return [item.group, typeLabels[item.type]].filter(Boolean).filter((value, index, values) => values.indexOf(value) === index);
}

function contentBadgesMarkup(kind, item) {
  return contentItemBadges(kind, item).map(label => `<span class="content-meta-badge">${escapeHtml(label)}</span>`).join('');
}

function contentSearchText(kind, item) {
  const data = item.data || {};
  return [
    item.name, item.className, item.group, item.description, item.traits,
    data.skill, data.damage, data.critical, data.hands, data.spaces, data.engates,
    data.range, data.evasionBase, data.protectionBase, data.evasionBonus,
    data.protectionBonus, data.activeEvasion, data.activeProtection,
    data.compatibleWith, data.uses,
    ...(Array.isArray(data.traits) ? data.traits : []),
    ...(Array.isArray(data.other) ? data.other : [])
  ].join(' ').toLocaleLowerCase('pt-BR');
}

function contentPickerPreview(kind, item) {
  if (kind !== 'equipment') return String(item.description || '').replace(/[#*_`>]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const data = item.data || {};
  const parts = [];
  if (item.type === 'weapon') {
    if (data.damage) parts.push(`Dano: ${data.damage}`);
    if (data.critical != null) parts.push(`Crítico: +${data.critical}`);
    if (data.hands != null) parts.push(`Empunhadura: ${data.hands}`);
    if (data.spaces != null) parts.push(`Espaços: ${data.spaces}`);
    if (data.engates != null) parts.push(`Engates: ${data.engates}`);
    if (data.range) parts.push(data.range);
    if (data.traits?.length) parts.push(data.traits.join(', '));
    if (data.other?.length) parts.push(data.other.join(', '));
  } else if (item.type === 'armor' || item.type === 'shield') {
    if (data.evasionBase) parts.push(`Evasão: ${data.evasionBase}`);
    if (data.protectionBase) parts.push(`Proteção: ${data.protectionBase}`);
    if (data.activeEvasion || data.activeProtection) parts.push(`Defesa ativa: Evasão +${data.activeEvasion || 0}, Proteção +${data.activeProtection || 0}`);
    if (data.spaces != null) parts.push(`Espaços: ${data.spaces}`);
    if (data.engates != null) parts.push(`Engates: ${data.engates}`);
    if (data.traits?.length) parts.push(data.traits.join(', '));
  } else if (item.type === 'supply') {
    parts.push(`Espaços: ${data.spaces ?? 0}`, `Usos: ${data.uses ?? 'não controlados'}`);
  } else if (item.type === 'accessory') {
    if (data.compatibleWith) parts.push(`Compatibilidade: ${data.compatibleWith}`);
    parts.push(`Espaços: ${data.spaces ?? 1}`);
  }
  if (item.description) parts.push(item.description);
  return parts.join('\n').replace(/[ \t]+/g, ' ').trim();
}

function currentContentItems(kind = state.contentManagerKind) {
  return Array.isArray(contentLibrary[kind]) ? contentLibrary[kind] : [];
}

function renderContentManager() {
  const kind = state.contentManagerKind;
  const query = ($('#content-search')?.value || '').trim().toLocaleLowerCase('pt-BR');
  $$('[data-content-kind]').forEach(button => {
    const active = button.dataset.contentKind === kind;
    button.setAttribute('aria-selected', String(active));
    button.classList.toggle('is-active', active);
  });
  const list = $('#content-manager-list');
  if (!list) return;
  const entries = currentContentItems(kind).filter(item => !query || contentSearchText(kind, item).includes(query));
  $('#content-source-meta').textContent = `${contentLibrary.metadata?.game || 'Agentes & Aparições'} · ${contentLibrary.metadata?.bookVersion || 'Conteúdo personalizado'}`;
  if (!entries.length) {
    list.innerHTML = `<div class="content-empty">${query ? 'Nenhum item encontrado.' : 'Nenhum conteúdo cadastrado nesta categoria.'}</div>`;
    return;
  }
  list.innerHTML = entries.map(item => `
    <div class="content-manager-row">
      <button type="button" class="content-manager-item" data-content-edit="${escapeHtml(item.id)}">
        <span class="content-manager-item-name">${escapeHtml(item.name)}</span>
        <span class="content-manager-item-meta">${contentBadgesMarkup(kind, item)}</span>
      </button>
      <button type="button" class="content-row-edit" data-content-edit="${escapeHtml(item.id)}" aria-label="Editar ${escapeHtml(item.name)}" title="Editar">${svgIcon('edit')}</button>
    </div>`).join('');
}

function openContentManager(kind = 'powers') {
  state.contentManagerKind = kind;
  $('#content-search').value = '';
  renderContentManager();
  showModal('content-modal', '#content-search');
}

function renderContentPicker() {
  const kind = state.contentPickerKind;
  const query = ($('#content-picker-search')?.value || '').trim().toLocaleLowerCase('pt-BR');
  let entries = currentContentItems(kind);
  if (kind === 'equipment' && state.contentPickerCategory) {
    const typeMap = {
      weapon: ['weapon'], armor: ['armor', 'shield'], supply: ['supply'], accessory: ['accessory']
    };
    const allowed = typeMap[state.contentPickerCategory] || ['weapon', 'armor', 'shield', 'supply', 'accessory'];
    entries = entries.filter(item => allowed.includes(item.type));
  }
  if (query) entries = entries.filter(item => contentSearchText(kind, item).includes(query));
  const list = $('#content-picker-list');
  const descriptionsVisible = state.contentPickerDescriptionsVisible;
  const toggle = $('#content-picker-descriptions-toggle');
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(descriptionsVisible));
    toggle.setAttribute('aria-label', descriptionsVisible ? 'Ocultar descrições' : 'Exibir descrições');
    toggle.title = descriptionsVisible ? 'Ocultar descrições' : 'Exibir descrições';
    toggle.innerHTML = `${svgIcon(descriptionsVisible ? 'eye-off' : 'eye')}<span>${descriptionsVisible ? 'Ocultar descrições' : 'Exibir descrições'}</span>`;
  }
  if (!entries.length) {
    list.innerHTML = '<div class="content-empty">Nenhum item encontrado. Você pode adicionar um item em branco.</div>';
    return;
  }
  list.innerHTML = entries.map(item => {
    const preview = descriptionsVisible ? contentPickerPreview(kind, item) : '';
    return `<button type="button" class="content-picker-item" data-content-pick="${escapeHtml(item.id)}">
      <span class="content-picker-item-top"><strong>${escapeHtml(item.name)}</strong><span class="content-picker-badges">${contentBadgesMarkup(kind, item)}</span></span>
      ${preview ? `<span class="content-picker-preview">${escapeHtml(preview)}</span>` : ''}
      <span class="content-picker-add">Adicionar ${svgIcon('plus')}</span>
    </button>`;
  }).join('');
}

function openContentPicker(kind, category = null) {
  state.contentPickerKind = kind;
  state.contentPickerCategory = category;
  $('#content-picker-search').value = '';
  $('#content-picker-title').textContent = `Adicionar ${kind === 'powers' ? 'Poder' : kind === 'rituals' ? 'Ritual' : 'Equipamento'}`;
  $('#content-add-blank').textContent = `Adicionar ${kind === 'powers' ? 'poder' : kind === 'rituals' ? 'ritual' : 'equipamento'} em branco`;
  renderContentPicker();
  showModal('content-picker-modal', '#content-picker-search');
}

function renderContentField(label, name, value, options = {}) {
  const type = options.type || 'text';
  const placeholder = options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : '';
  const attrs = options.attrs || '';
  if (options.multiline) return `<label class="field content-edit-field"><span>${escapeHtml(label)}</span><textarea name="${escapeHtml(name)}" rows="${options.rows || 6}"${placeholder} ${attrs}>${escapeHtml(value ?? '')}</textarea></label>`;
  return `<label class="field content-edit-field"><span>${escapeHtml(label)}</span><input name="${escapeHtml(name)}" type="${type}" value="${escapeHtml(value ?? '')}"${placeholder} ${attrs}></label>`;
}

function contentTextList(values) {
  return Array.isArray(values) ? values.join('\n') : '';
}

function renderContentEditor(kind, item, isNew) {
  const data = item.data || {};
  let fields = renderContentField('Nome', 'name', item.name, { attrs: 'required maxlength="160"' });
  if (kind === 'powers') {
    fields += `<label class="field content-edit-field"><span>Classe</span><select name="className"><option value="">Universal</option>${['Combatente','Especialista','Exorcista','Monstruoso','Ocultista'].map(value => `<option value="${value}" ${item.className === value ? 'selected' : ''}>${value}</option>`).join('')}</select></label>`;
    fields += renderContentField('Traços', 'traits', item.traits || '', { placeholder: 'Ação · Movimento · Vocal' });
    fields += renderContentField('Descrição', 'description', item.description, { multiline: true, rows: 10 });
  } else if (kind === 'rituals') {
    fields += `<div class="content-edit-grid">${renderContentField('Círculos','circles',item.circles ?? 1,{type:'number',attrs:'min="0" max="99"'})}${renderContentField('Duração','duration',item.duration)}${renderContentField('Alcance','range',item.range)}${renderContentField('Alvo','target',item.target)}</div>`;
    fields += renderContentField('Descrição e efeito', 'description', item.description, { multiline: true, rows: 8 });
    fields += `<details class="content-advanced"><summary>Modificações do ritual (${item.modifications?.length || 0})</summary>${renderContentField('Modificações em JSON','modifications',JSON.stringify(item.modifications || [],null,2),{multiline:true,rows:8,placeholder:'[]'})}</details>`;
  } else {
    const typeOptions = [['weapon','Arma'],['armor','Armadura'],['shield','Escudo'],['supply','Suprimento'],['accessory','Acessório']];
    fields += `<div class="content-edit-grid"><label class="field content-edit-field"><span>Tipo</span><select name="type">${typeOptions.map(([value,label])=>`<option value="${value}" ${item.type===value?'selected':''}>${label}</option>`).join('')}</select></label>${renderContentField('Grupo','group',item.group || '')}</div>`;
    fields += `<div class="content-edit-subheading">Dados técnicos</div>`;
    if (item.type === 'weapon') {
      fields += `<div class="content-edit-grid">${renderContentField('Perícia','skill',data.skill || 'armas-simples')}${renderContentField('Dano','damage',data.damage)}${renderContentField('Crítico','critical',data.critical ?? 0,{type:'number'})}${renderContentField('Empunhadura','hands',data.hands ?? 0,{type:'number'})}${renderContentField('Espaços','spaces',data.spaces ?? 0,{type:'number'})}${renderContentField('Engates','engates',data.engates ?? 0,{type:'number'})}</div>`;
      fields += renderContentField('Alcance','range',data.range || '');
      fields += renderContentField('Traços','traits',contentTextList(data.traits),{multiline:true,rows:3,placeholder:'Um traço por linha'});
      fields += renderContentField('Outras informações','other',contentTextList(data.other),{multiline:true,rows:2,placeholder:'Uma informação por linha'});
    } else if (item.type === 'armor' || item.type === 'shield') {
      fields += `<div class="content-edit-grid">${renderContentField('Evasão base','evasionBase',data.evasionBase ?? '')}${renderContentField('Proteção base','protectionBase',data.protectionBase ?? '')}${renderContentField('Bônus de Evasão','evasionBonus',data.evasionBonus ?? 0,{type:'number'})}${renderContentField('Bônus de Proteção','protectionBonus',data.protectionBonus ?? 0,{type:'number'})}${renderContentField('Evasão ativa','activeEvasion',data.activeEvasion ?? 0,{type:'number'})}${renderContentField('Proteção ativa','activeProtection',data.activeProtection ?? 0,{type:'number'})}${renderContentField('Empunhadura','hands',data.hands ?? 0,{type:'number'})}${renderContentField('Espaços','spaces',data.spaces ?? 0,{type:'number'})}${renderContentField('Engates','engates',data.engates ?? 0,{type:'number'})}</div>`;
      fields += renderContentField('Traços','traits',contentTextList(data.traits),{multiline:true,rows:3,placeholder:'Um traço por linha'});
    } else if (item.type === 'supply') {
      fields += `<div class="content-edit-grid">${renderContentField('Espaços','spaces',data.spaces ?? 1,{type:'number'})}${renderContentField('Usos','uses',data.uses ?? 1,{type:'number'})}</div>`;
    } else {
      fields += `<div class="content-edit-grid">${renderContentField('Espaços','spaces',data.spaces ?? 1,{type:'number'})}${renderContentField('Compatibilidade','compatibleWith',data.compatibleWith || '')}</div>`;
    }
    fields += renderContentField('Descrição', 'description', item.description, { multiline: true, rows: 5 });
  }
  $('#content-edit-title').textContent = `${isNew ? 'Novo' : 'Editar'} ${kind === 'powers' ? 'poder' : kind === 'rituals' ? 'ritual' : 'equipamento'}`;
  $('#content-edit-fields').innerHTML = fields;
  $('#content-delete').hidden = isNew;
  $('#content-delete').textContent = 'Excluir';
}

function openContentEditor(kind, item = null) {
  state.contentEditKind = kind;
  state.contentEditId = item?.id || null;
  state.contentEditDraft = item ? JSON.parse(JSON.stringify(item)) : createContentItem(kind);
  renderContentEditor(kind, state.contentEditDraft, !item);
  showModal('content-edit-modal');
}

function parseLines(value) {
  return String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

async function saveContentLibrary(next) {
  contentLibrary = normalizeContentLibrary(next);
  await repository.saveSetting(CONTENT_STORAGE_KEY, contentLibrary);
  renderContentManager();
}

function readContentEditorForm() {
  const form = $('#content-edit-form');
  const values = new FormData(form);
  const kind = state.contentEditKind;
  const item = { ...(state.contentEditDraft || {}), id: state.contentEditId || state.contentEditDraft.id, name: String(values.get('name') || '').trim(), description: String(values.get('description') || '') };
  if (kind === 'powers') {
    item.className = String(values.get('className') || '');
    item.traits = String(values.get('traits') || '');
  } else if (kind === 'rituals') {
    item.circles = Math.max(0, Number(values.get('circles') || 0));
    item.duration = String(values.get('duration') || '');
    item.range = String(values.get('range') || '');
    item.target = String(values.get('target') || '');
    try { item.modifications = JSON.parse(String(values.get('modifications') || '[]')); }
    catch { throw new Error('O campo de modificações precisa conter um JSON válido.'); }
  } else {
    const type = String(values.get('type') || 'supply');
    const data = { ...(item.data || {}) };
    const numberFields = ['critical','hands','spaces','engates','evasionBonus','protectionBonus','activeEvasion','activeProtection','uses'];
    for (const field of numberFields) if (values.has(field)) data[field] = Number(values.get(field) || 0);
    for (const field of ['skill','damage','range','evasionBase','protectionBase','compatibleWith']) if (values.has(field)) data[field] = String(values.get(field) || '');
    for (const field of ['traits','other']) if (values.has(field)) data[field] = parseLines(values.get(field));
    if (type === 'accessory') { data.spaces = Number(values.get('spaces') || 1); delete data.spacesUnspecified; }
    item.type = type;
    item.group = String(values.get('group') || '');
    item.data = data;
  }
  if (!item.name) throw new Error('Informe um nome para o item.');
  return item;
}

async function commitContentEditor(event) {
  event.preventDefault();
  try {
    const kind = state.contentEditKind;
    const item = readContentEditorForm();
    const list = [...contentLibrary[kind]];
    const index = list.findIndex(entry => entry.id === item.id);
    if (index >= 0) list[index] = item;
    else list.push(item);
    await saveContentLibrary({ ...contentLibrary, [kind]: list, metadata: { ...contentLibrary.metadata, updatedAt: new Date().toISOString() } });
    hideModal('content-edit-modal');
    notify('Conteúdo salvo.');
  } catch (error) { handleError(error); }
}

async function deleteContentEntry() {
  const kind = state.contentEditKind;
  const id = state.contentEditId;
  const item = currentContentItems(kind).find(entry => entry.id === id);
  if (!item) return;
  askConfirmation('Excluir conteúdo?', `“${item.name}” será removido da biblioteca de conteúdo. Itens que já foram adicionados às fichas não serão alterados.`, async () => {
    await saveContentLibrary({ ...contentLibrary, [kind]: contentLibrary[kind].filter(entry => entry.id !== id) });
    hideModal('content-edit-modal');
    notify('Item removido da biblioteca de conteúdo.');
  }, 'Excluir');
}

async function importContentFile(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { notify('O arquivo de conteúdo ultrapassa o limite de 20 MB.'); return; }
  try {
    const parsed = JSON.parse(await file.text());
    const { mode } = validateContentBundle(parsed);
    const apply = async () => {
      const updated = mergeContentLibrary(contentLibrary, parsed);
      await saveContentLibrary(updated);
      notify(mode === 'replace' ? 'Biblioteca de conteúdo substituída.' : 'Atualizações de conteúdo aplicadas.');
    };
    if (mode === 'replace') {
      askConfirmation('Substituir biblioteca de conteúdo?', 'O arquivo substituirá os Poderes, Rituais e Equipamentos atuais da biblioteca. As fichas já criadas não serão alteradas.', apply, 'Substituir');
    } else {
      await apply();
    }
  } catch (error) { handleError(error); }
  finally { $('#content-import-file').value = ''; }
}

async function loadContentLibrary() {
  const stored = await repository.getSetting(CONTENT_STORAGE_KEY);
  if (stored?.value) {
    const normalized = normalizeContentLibrary(stored.value);
    const accessoryMigration = migrateAlpha08AccessorySpaces(normalized);
    const weaponMigration = migrateAlpha08WeaponDefenseTraits(accessoryMigration.library);
    contentLibrary = weaponMigration.library;
    if (accessoryMigration.changed || weaponMigration.changed || JSON.stringify(contentLibrary) !== JSON.stringify(stored.value)) {
      await repository.saveSetting(CONTENT_STORAGE_KEY, contentLibrary);
    }
    return;
  }
  const response = await fetch('./assets/content-library.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível carregar o conteúdo inicial do livro.');
  const initial = await response.json();
  validateContentBundle(initial);
  contentLibrary = mergeContentLibrary(EMPTY_CONTENT_LIBRARY, initial);
  await repository.saveSetting(CONTENT_STORAGE_KEY, contentLibrary);
}

function addSelectedContentToSheet(item) {
  const character = collectOpenSheet();
  if (!character) return;
  const kind = state.contentPickerKind;
  if (kind === 'equipment') character.sheetData.inventory.push(contentEquipmentToSheetItem(item));
  else character.sheetData[kind].push(contentItemToSheetEntry(item, kind));
  hideModal('content-picker-modal');
  rerenderSheetAfterMutation().catch(handleError);
}

function addBlankSheetEntry(kind) {
  const character = collectOpenSheet();
  if (!character || !['parameters', 'traumas'].includes(kind)) return;
  const entry = createSheetEntry(kind);
  character.sheetData[kind].push(entry);
  rerenderSheetAfterMutation().then(() => {
    const card = $$('[data-entry-card]', $('#sheet-workspace')).find(element => element.dataset.entryCard === entry.id);
    card?.querySelector('[data-entry-inline-trigger="name"]')?.click();
  }).catch(handleError);
}

function addBlankContentToSheet() {
  const character = collectOpenSheet();
  if (!character) return;
  const kind = state.contentPickerKind;
  if (kind === 'equipment') character.sheetData.inventory.push(createEquipmentEntry(state.contentPickerCategory || 'supply'));
  else character.sheetData[kind].push(createSheetEntry(kind));
  const blankId = kind === 'equipment'
    ? character.sheetData.inventory.at(-1).id
    : character.sheetData[kind].at(-1).id;
  hideModal('content-picker-modal');
  rerenderSheetAfterMutation().then(() => {
    if (kind === 'equipment') {
      const card = $$('[data-equipment-card]', $('#sheet-workspace')).find(element => element.dataset.equipmentCard === blankId);
      card?.querySelector('[data-equipment-edit="name"]')?.click();
    } else {
      const card = $$('[data-entry-card]', $('#sheet-workspace')).find(element => element.dataset.entryCard === blankId);
      card?.querySelector('[data-entry-inline-trigger="name"]')?.click();
    }
  }).catch(handleError);
}

function safeFilename(value) {
  return String(value || 'personagem').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'personagem';
}

async function handleCardAction(action, character) {
  if (!character) return;
  closeCardMenus();
  try {
    switch (action) {
      case 'edit': await openCharacterSheet(character); break;
      case 'details': openCharacterForm(character); break;
      case 'duplicate': await duplicateCharacter(character); break;
      case 'move': openMoveModal(character); break;
      case 'export': await exportSingleCharacter(character); break;
      case 'archive':
        askConfirmation('Arquivar personagem?', `“${character.name}” sairá da biblioteca principal. Você poderá restaurá-lo depois.`, async () => {
          character.archived = true;
          character.updatedAt = Date.now();
          await repository.saveCharacter(character);
          await reloadData();
          notify('Personagem arquivado.');
        }, 'Arquivar');
        break;
      case 'restore':
        character.archived = false;
        character.updatedAt = Date.now();
        await repository.saveCharacter(character);
        await reloadData();
        notify('Personagem restaurado.');
        break;
      case 'delete':
        askConfirmation('Excluir personagem?', `“${character.name}” será removido permanentemente deste dispositivo. Exporte a ficha antes, caso queira guardar uma cópia.`, async () => {
          await repository.deleteCharacter(character.id);
          await reloadData();
          notify('Personagem excluído.');
        }, 'Excluir');
        break;
    }
  } catch (error) {
    handleError(error);
  }
}

async function exportLibrary() {
  try {
    const backup = await createBackup(state.characters, state.folders);
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(backup, `aa-fichas-backup-${date}.json`);
    try { localStorage.setItem('aa-fichas:last-backup', String(Date.now())); } catch {}
    notify('Backup da biblioteca exportado.');
  } catch (error) {
    handleError(error);
  }
}

async function importLibraryFile(file) {
  if (!file) return;
  if (file.size > MAX_BACKUP_FILE_BYTES) {
    notify('O arquivo ultrapassa o limite de 80 MB.');
    return;
  }
  try {
    const fileText = await file.text();
    const owlPayload = parseOwlbearStandaloneHtml(fileText, file.name || '');
    if (owlPayload) {
      const sourceCharacter = owlBearPayloadToLibraryCharacter(owlPayload, uid(), Date.now());
      const { characters } = await restoreBackup({ format: 'aa-fichas-backup', version: 1, characters: [sourceCharacter], folders: [] });
      const character = characters[0];
      if (getCharacter(character.id)) character.id = uid();
      character.isDemo = false;
      await repository.saveCharacter(character);
      await reloadData();
      notify('Ficha do Owlbear importada para a biblioteca.');
      return;
    }

    const data = JSON.parse(fileText);
    if (isOwlbearSheetJson(data)) {
      const sourceCharacter = owlBearPayloadToLibraryCharacter(data, uid(), Date.now());
      const { characters } = await restoreBackup({ format: 'aa-fichas-backup', version: 1, characters: [sourceCharacter], folders: [] });
      const character = characters[0];
      if (getCharacter(character.id)) character.id = uid();
      character.isDemo = false;
      await repository.saveCharacter(character);
      await reloadData();
      notify('Ficha do Owlbear importada para a biblioteca.');
      return;
    }

    if (data?.format === 'aa-fichas-character' && data.version === 1 && data.character) {
      const { characters } = await restoreBackup({ format: 'aa-fichas-backup', version: 1, characters: [data.character], folders: [] });
      const character = characters[0];
      if (getCharacter(character.id)) character.id = uid();
      character.isDemo = false;
      await repository.saveCharacter(character);
      await reloadData();
      notify('Personagem importado para a biblioteca.');
      return;
    }

    const restored = await restoreBackup(data);
    const exportedAt = data.exportedAt ? new Date(data.exportedAt).toLocaleString('pt-BR') : 'data não informada';
    const summary = `O arquivo contém ${restored.characters.length} personagens e ${restored.folders.length} pastas. Exportado em ${exportedAt}. Escolha substituir a biblioteca atual ou mesclar os dados. A mesclagem preserva os dados atuais e cria novos identificadores quando houver conflitos.`;
    askConfirmation('Importar biblioteca?', summary, async () => {
      await repository.replaceLibrary(restored);
      state.selectedIds.clear(); state.currentFolder = '__all__';
      await reloadData(); notify('Biblioteca substituída pelo backup.');
    }, 'Substituir', async () => {
      const existingFolders = await repository.getFolders();
      const existingCharacters = await repository.getCharacters();
      const folderIdMap = new Map();
      const usedFolderNames = new Set(existingFolders.map(folder => folder.name.toLocaleLowerCase('pt-BR')));
      for (const folder of restored.folders) {
        const nameKey = folder.name.toLocaleLowerCase('pt-BR');
        const existing = existingFolders.find(item => item.name.toLocaleLowerCase('pt-BR') === nameKey);
        if (existing) folderIdMap.set(folder.id, existing.id);
        else {
          const id = existingFolders.some(item => item.id === folder.id) ? uid() : folder.id;
          folderIdMap.set(folder.id, id);
          await repository.saveFolder({ ...folder, id });
          existingFolders.push({ ...folder, id });
          usedFolderNames.add(nameKey);
        }
      }
      const usedIds = new Set(existingCharacters.map(character => character.id));
      for (const character of restored.characters) {
        const id = usedIds.has(character.id) ? uid() : character.id;
        usedIds.add(id);
        await repository.saveCharacter({ ...character, id, folderId: folderIdMap.get(character.folderId) || '' });
      }
      state.selectedIds.clear(); await reloadData(); notify('Backup mesclado à biblioteca.');
    });
  } catch (error) {
    handleError(error instanceof SyntaxError ? new Error('O arquivo não contém um JSON válido.') : error);
  } finally {
    $('#backup-file').value = '';
  }
}

async function reloadData() {
  const [characters, folders] = await Promise.all([repository.getCharacters(), repository.getFolders()]);
  state.characters = characters;
  state.folders = folders.sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || a.name.localeCompare(b.name, 'pt-BR'));
  if (state.currentFolder !== '__all__' && state.currentFolder !== '__none__' && state.currentFolder !== '__archived__' && !state.folders.some(folder => folder.id === state.currentFolder)) {
    state.currentFolder = '__all__';
  }
  render();
}

function handleError(error) {
  console.error(error);
  notify(error?.message || 'Ocorreu um erro. Tente novamente.');
}

function syncSearchClear() {
  $('#search-wrap').classList.toggle('has-value', Boolean(searchInput.value));
}

function onGridClick(event) {
  const selectButton = event.target.closest('[data-select-card]');
  if (selectButton) {
    const id = selectButton.dataset.selectCard;
    if (state.selectedIds.has(id)) state.selectedIds.delete(id); else state.selectedIds.add(id);
    renderCards();
    grid.querySelector(`[data-select-card="${CSS.escape(id)}"]`)?.focus();
    return;
  }
  const menuButton = event.target.closest('[data-menu]');
  if (menuButton) {
    const id = menuButton.dataset.menu;
    const panel = $(`[data-menu-panel="${CSS.escape(id)}"]`, grid);
    const willOpen = panel?.hidden;
    closeCardMenus();
    if (panel) {
      panel.hidden = !willOpen;
      menuButton.setAttribute('aria-expanded', String(Boolean(willOpen)));
    }
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (actionButton) {
    const character = getCharacter(actionButton.closest('.card')?.dataset.id);
    handleCardAction(actionButton.dataset.action, character);
    return;
  }

  const openButton = event.target.closest('[data-open]');
  if (openButton) {
    const character = getCharacter(openButton.dataset.open);
    if (character) openCharacterSheet(character).catch(handleError);
    return;
  }

  if (event.target.closest('[data-empty-create]')) openCharacterForm();
  if (event.target.closest('[data-clear-filters]')) {
    searchInput.value = '';
    kindFilter.value = 'all';
    tagFilter.value = 'all';
    syncSearchClear();
    renderCards();
  }
}

function reorderFolders(fromId, toId) {
  const from = state.folders.findIndex(folder => folder.id === fromId);
  const to = state.folders.findIndex(folder => folder.id === toId);
  if (from < 0 || to < 0 || from === to) return Promise.resolve();
  const reordered = [...state.folders];
  const [moved] = reordered.splice(from, 1);
  reordered.splice(to, 0, moved);
  reordered.forEach((folder, order) => { folder.sortOrder = order; });
  return Promise.all(reordered.map(folder => repository.saveFolder(folder))).then(async () => {
    await reloadData();
    renderFolderManager();
  });
}

function onFolderManagerClick(event) {
  const selectButton = event.target.closest('[data-select-folder]');
  if (selectButton) {
    state.currentFolder = selectButton.dataset.selectFolder;
    state.selectedIds.clear();
    hideModal('folders-modal');
    render();
    return;
  }
  const editButton = event.target.closest('[data-edit-folder]');
  if (editButton) {
    openFolderEditor(editButton.dataset.editFolder);
    return;
  }
}

function onFolderManagerDragStart(event) {
  const row = event.target.closest('[data-folder-row]');
  if (!row || !event.target.closest('.folder-drag-handle')) { event.preventDefault(); return; }
  state.draggedFolderId = row.dataset.folderRow;
  row.classList.add('is-dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', state.draggedFolderId);
}

function onFolderManagerDragOver(event) {
  const row = event.target.closest('[data-folder-row]');
  if (!row || !state.draggedFolderId || row.dataset.folderRow === state.draggedFolderId) return;
  event.preventDefault();
  row.classList.add('is-drop-target');
  event.dataTransfer.dropEffect = 'move';
}

function onFolderManagerDrop(event) {
  const row = event.target.closest('[data-folder-row]');
  if (!row || !state.draggedFolderId || row.dataset.folderRow === state.draggedFolderId) return;
  event.preventDefault();
  const draggedId = state.draggedFolderId;
  state.draggedFolderId = null;
  reorderFolders(draggedId, row.dataset.folderRow).catch(handleError);
}

function onFolderManagerDragEnd() {
  state.draggedFolderId = null;
  $$('#folder-manager-list [data-folder-row]').forEach(row => row.classList.remove('is-dragging', 'is-drop-target'));
}

async function saveFolderEditor(event) {
  event.preventDefault();
  const folder = state.folders.find(item => item.id === state.editingFolderId);
  if (!folder) return;
  const name = $('#folder-edit-name').value.trim();
  if (!name) { $('#folder-edit-name').focus(); notify('Informe um nome para a pasta.'); return; }
  if (state.folders.some(item => item.id !== folder.id && item.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
    $('#folder-edit-name').focus(); notify('Já existe uma pasta com esse nome.'); return;
  }
  const selected = new Set($$('#folder-character-list [data-folder-character][aria-pressed="true"]').map(button => button.dataset.folderCharacter));
  try {
    folder.name = name.slice(0, 40);
    await repository.saveFolder(folder);
    for (const character of state.characters) {
      const checked = selected.has(character.id);
      if (checked && character.folderId !== folder.id) {
        character.folderId = folder.id;
        character.updatedAt = Date.now();
        await repository.saveCharacter(character);
      } else if (!checked && character.folderId === folder.id) {
        character.folderId = '';
        character.updatedAt = Date.now();
        await repository.saveCharacter(character);
      }
    }
    hideModal('folder-edit-modal');
    state.editingFolderId = null;
    await reloadData();
    renderFolderManager();
    notify('Pasta atualizada.');
  } catch (error) { handleError(error); }
}

function onDragStart(event) {
  const card = event.target.closest('.card');
  if (!card || event.target.closest('.card-menu-button, .card-menu')) {
    event.preventDefault();
    return;
  }
  state.draggedId = card.dataset.id;
  card.classList.add('dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', state.draggedId);
}

function onDragEnd(event) {
  event.target.closest('.card')?.classList.remove('dragging');
  $$('.drag-over', grid).forEach(card => card.classList.remove('drag-over'));
  state.draggedId = null;
}

async function onCardDrop(event) {
  const target = event.target.closest('.card');
  if (!target || !state.draggedId || target.dataset.id === state.draggedId) return;
  if (searchInput.value || kindFilter.value !== 'all' || tagFilter.value !== 'all') { notify('Limpe os filtros antes de reorganizar os personagens.'); return; }
  event.preventDefault();
  const dragged = getCharacter(state.draggedId);
  const destination = getCharacter(target.dataset.id);
  if (!dragged || !destination) return;
  const currentList = visibleCharacters();
  const from = currentList.findIndex(character => character.id === dragged.id);
  const to = currentList.findIndex(character => character.id === destination.id);
  if (from < 0 || to < 0) return;
  currentList.splice(from, 1);
  currentList.splice(to, 0, dragged);
  const base = Date.now();
  currentList.forEach((character, index) => {
    character.sortOrder = base - index;
  });
  sortSelect.value = 'manual';
  try {
    await Promise.all(currentList.map(character => repository.saveCharacter(character)));
    await reloadData();
    notify('Ordem dos personagens atualizada.');
  } catch (error) { handleError(error); }
}


function bindEvents() {
  const sheetWorkspace = $('#sheet-workspace');
  sheetWorkspace.addEventListener('click', onSheetClick);
  sheetWorkspace.addEventListener('input', onSheetInput);
  sheetWorkspace.addEventListener('change', onSheetChange);
  sheetWorkspace.addEventListener('focusout', onSheetFocusOut);
  sheetWorkspace.addEventListener('keydown', onSheetKeyDown);
  sheetWorkspace.addEventListener('dragstart', onSheetSortDragStart);
  sheetWorkspace.addEventListener('dragover', onSheetSortDragOver);
  sheetWorkspace.addEventListener('drop', onSheetSortDrop);
  sheetWorkspace.addEventListener('dragend', finishSheetSortDrag);
  $('#new-character').addEventListener('click', () => openCharacterForm());
  $('#character-form').addEventListener('submit', saveCharacterFromForm);
  $('#folder-form').addEventListener('submit', async event => {
    event.preventDefault();
    const name = $('#folder-name').value.trim();
    if (!name) return;
    if (state.folders.some(folder => folder.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
      notify('Já existe uma pasta com esse nome.');
      $('#folder-name').focus();
      return;
    }
    const folder = { id: uid(), name: name.slice(0, 40), createdAt: Date.now(), sortOrder: state.folders.length };
    try {
      await repository.saveFolder(folder);
      state.currentFolder = folder.id;
      hideModal('folder-modal');
      await reloadData();
      renderFolderManager();
      notify('Pasta criada.');
    } catch (error) { handleError(error); }
  });

  $('#move-form').addEventListener('submit', async event => {
    event.preventDefault();
    const character = getCharacter(state.selectedId);
    if (!character) return;
    character.folderId = $('#move-folder').value;
    character.updatedAt = Date.now();
    try {
      await repository.saveCharacter(character);
      hideModal('move-modal');
      await reloadData();
      notify(`Personagem movido para ${folderName(character.folderId)}.`);
    } catch (error) { handleError(error); }
  });

  $('#confirm-accept').addEventListener('click', async () => {
    const action = state.confirmAction;
    state.confirmAction = null; state.confirmMergeAction = null;
    hideModal('confirm-modal');
    if (typeof action === 'function') {
      try { await action(); } catch (error) { handleError(error); }
    }
  });
  $('#confirm-merge').addEventListener('click', async () => {
    const action = state.confirmMergeAction;
    state.confirmAction = null; state.confirmMergeAction = null;
    hideModal('confirm-modal');
    if (typeof action === 'function') { try { await action(); } catch (error) { handleError(error); } }
  });

  $('#cover-file').addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(?:png|jpeg|webp|gif|avif|bmp|svg\+xml)$/i.test(file.type)) {
      notify('Use uma imagem PNG, JPEG, WebP, GIF, AVIF, BMP ou SVG.');
      event.target.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify('A imagem deve ter até 8 MB.');
      event.target.value = '';
      return;
    }
    state.pendingCoverBlob = file;
    state.coverRemoved = false;
    updateCoverPreview();
  });

  $('#reset-cover-crop').addEventListener('click', () => {
    state.pendingCoverPosition = { x: 50, y: 50 }; state.pendingCoverZoom = 1; state.pendingCoverRotation = 0; updateCoverPreview();
  });

  $('#remove-cover').addEventListener('click', () => {
    state.pendingCoverBlob = null;
    state.coverRemoved = true;
    $('#cover-file').value = '';
    updateCoverPreview();
  });

  $('#cover-crop-stage').addEventListener('pointerdown', beginCropInteraction);
  document.addEventListener('pointermove', moveCropInteraction);
  document.addEventListener('pointerup', endCropInteraction);
  document.addEventListener('pointercancel', endCropInteraction);
  $('#cover-crop-stage').addEventListener('keydown', event => {
    if (event.target.matches('[data-crop-rotate]') && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      state.pendingCoverRotation = clamp(state.pendingCoverRotation + (event.key === 'ArrowRight' ? 5 : -5), -180, 180, 0);
      applyPendingCoverTransform();
      return;
    }
    if (!event.target.matches('[data-crop-handle]') || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    state.pendingCoverZoom = clamp(state.pendingCoverZoom + (event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 0.1 : -0.1), 1, 3, 1);
    applyPendingCoverTransform();
  });
  $('#character-name').addEventListener('input', () => {
    if (!state.pendingCoverBlob && !state.editingId) updateCoverPreview();
  });

  grid.addEventListener('click', onGridClick);
  grid.addEventListener('keydown', async event => {
    if (!event.altKey || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    const card = event.target.closest('.card'); if (!card) return;
    if (searchInput.value || kindFilter.value !== 'all' || tagFilter.value !== 'all') { notify('Limpe os filtros antes de reorganizar os personagens.'); return; }
    event.preventDefault(); const list = visibleCharacters(); const index = list.findIndex(item => item.id === card.dataset.id); const next = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (index < 0 || next < 0 || next >= list.length) return;
    [list[index],list[next]] = [list[next],list[index]]; const base = Date.now();
    list.forEach((item,i) => { item.sortOrder = base - i; });
    sortSelect.value = 'manual'; await Promise.all(list.map(item => repository.saveCharacter(item))); await reloadData();
    grid.querySelector(`[data-id="${CSS.escape(card.dataset.id)}"] [data-open]`)?.focus(); notify('Ordem atualizada. Use Alt + ↑ ou Alt + ↓ para reorganizar.');
  });
  $('#bulk-toolbar').addEventListener('click', async event => {
    const action = event.target.closest('[data-bulk]')?.dataset.bulk; if (!action) return;
    const selected = [...state.selectedIds].map(getCharacter).filter(Boolean); if (!selected.length) return;
    try {
      if (action === 'cancel') state.selectedIds.clear();
      else if (action === 'add-tag') { const tag = $('#bulk-add-tag').value.trim(); if (!tag) { $('#bulk-add-tag').focus(); return; } for (const character of selected) { character.tags = normalizeTags([...(character.tags || []), tag]); await repository.saveCharacter(character); } $('#bulk-add-tag').value = ''; state.selectedIds.clear(); await reloadData(); notify(`Etiqueta adicionada a ${selected.length} personagens.`); }
      else if (action === 'remove-tag') { const tag = $('#bulk-remove-tag').value; if (!tag) { $('#bulk-remove-tag').focus(); return; } for (const character of selected) { character.tags = (character.tags || []).filter(item => item !== tag); await repository.saveCharacter(character); } state.selectedIds.clear(); await reloadData(); notify(`Etiqueta removida de ${selected.length} personagens.`); }
      else if (action === 'move') { const folderId = $('#bulk-move-folder').value; for (const character of selected) { character.folderId = folderId; character.updatedAt = Date.now(); await repository.saveCharacter(character); } state.selectedIds.clear(); await reloadData(); notify(`${selected.length} personagens movidos para ${folderName(folderId)}.`); }
      else if (action === 'archive') { for (const character of selected) { character.archived = true; character.updatedAt = Date.now(); await repository.saveCharacter(character); } state.selectedIds.clear(); await reloadData(); notify(`${selected.length} personagens arquivados.`); }
      else if (action === 'export') { const backup = await createBackup(selected, []); downloadJson(backup, 'aa-fichas-selecao.json'); notify('Seleção exportada.'); }
      else if (action === 'delete') askConfirmation('Excluir personagens selecionados?', `${selected.length} fichas serão excluídas permanentemente.`, async () => { for (const character of selected) await repository.deleteCharacter(character.id); state.selectedIds.clear(); await reloadData(); notify('Personagens excluídos.'); }, 'Excluir');
      renderCards();
    } catch (error) { handleError(error); }
  });
  $('#folders-trigger').addEventListener('click', openFolderManager);
  $('#folder-create-button').addEventListener('click', openFolderModal);
  $('#folder-edit-form').addEventListener('submit', saveFolderEditor);
  $('#folder-edit-delete').addEventListener('click', () => {
    const folder = state.folders.find(item => item.id === state.editingFolderId);
    if (!folder) return;
    askConfirmation('Excluir pasta?', `A pasta “${folder.name}” será removida. As fichas serão mantidas sem pasta.`, async () => {
      await repository.deleteFolderAndUnassign(folder.id);
      if (state.currentFolder === folder.id) state.currentFolder = '__all__';
      hideModal('folder-edit-modal');
      state.editingFolderId = null;
      await reloadData();
      renderFolderManager();
      notify('Pasta removida.');
    }, 'Excluir pasta');
  });
  $('#folder-manager-list').addEventListener('click', onFolderManagerClick);
  $('#folder-manager-list').addEventListener('keydown', event => {
    const handle = event.target.closest('.folder-drag-handle');
    if (!handle || !event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const id = handle.closest('[data-folder-row]')?.dataset.folderRow;
    const index = state.folders.findIndex(folder => folder.id === id);
    const next = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (index < 0 || next < 0 || next >= state.folders.length) return;
    reorderFolders(id, state.folders[next].id).then(() => {
      $('#folder-manager-list').querySelector(`[data-folder-row="${CSS.escape(id)}"] .folder-drag-handle`)?.focus();
    }).catch(handleError);
  });
  $('#folder-character-list').addEventListener('click', event => {
    const button = event.target.closest('[data-folder-character]');
    if (!button) return;
    const assigned = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(assigned));
    button.classList.toggle('is-assigned', assigned);
    $('.folder-character-state', button).textContent = assigned ? 'Nesta pasta' : 'Adicionar à pasta';
  });
  $('#folder-edit-name-display').addEventListener('click', () => {
    const display = $('#folder-edit-name-display');
    const input = $('#folder-edit-name');
    display.hidden = true;
    input.hidden = false;
    input.focus();
    input.select();
  });
  $('#folder-edit-name').addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      const folder = state.folders.find(item => item.id === state.editingFolderId);
      $('#folder-edit-name').value = folder?.name || '';
      $('#folder-edit-name').hidden = true;
      $('#folder-edit-name-display').textContent = folder?.name || '';
      $('#folder-edit-name-display').hidden = false;
      $('#folder-edit-name-display').focus();
    }
  });
  $('#folder-edit-name').addEventListener('blur', () => {
    const input = $('#folder-edit-name');
    if (input.hidden) return;
    const folder = state.folders.find(item => item.id === state.editingFolderId);
    const value = input.value.trim() || folder?.name || '';
    $('#folder-edit-name-display').textContent = value;
    input.value = value;
    input.hidden = true;
    $('#folder-edit-name-display').hidden = false;
  });
  $('#move-folder-display').addEventListener('click', () => {
    const button = $('#move-folder-display');
    const options = $('#move-folder-options');
    options.hidden = !options.hidden;
    button.setAttribute('aria-expanded', String(!options.hidden));
  });
  $('#move-folder-options').addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    $('#move-folder-options').hidden = true;
    $('#move-folder-display').setAttribute('aria-expanded', 'false');
    $('#move-folder-display').focus();
  });
  $('#move-folder-options').addEventListener('click', event => {
    const choice = event.target.closest('[data-move-folder-choice]');
    if (!choice) return;
    $('#move-folder').value = choice.dataset.moveFolderChoice;
    $('#move-folder-display').textContent = choice.textContent;
    $('#move-folder-display').setAttribute('aria-expanded', 'false');
    $('#move-folder-options').hidden = true;
    $$('[data-move-folder-choice]', $('#move-folder-options')).forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
  });
  $('#folder-system-choices').addEventListener('click', onFolderManagerClick);
  $('#folder-manager-list').addEventListener('dragstart', onFolderManagerDragStart);
  $('#folder-manager-list').addEventListener('dragover', onFolderManagerDragOver);
  $('#folder-manager-list').addEventListener('dragleave', event => { const row = event.target.closest('[data-folder-row]'); if (row && !row.contains(event.relatedTarget)) row.classList.remove('is-drop-target'); });
  $('#folder-manager-list').addEventListener('drop', onFolderManagerDrop);
  $('#folder-manager-list').addEventListener('dragend', onFolderManagerDragEnd);
  $('#filter-trigger').addEventListener('click', () => {
    const popover = $('#filter-popover'); const open = popover.hidden; popover.hidden = !open;
    $('#filter-trigger').setAttribute('aria-expanded', String(open));
  });
  $('#filter-popover').addEventListener('click', event => {
    const openChoice = event.target.closest('[data-open-filter-choice]');
    if (openChoice) {
      const key = openChoice.dataset.openFilterChoice;
      const options = $(`#${key}-choice-options`);
      const open = options.hidden;
      $$('.filter-choice-options', $('#filter-popover')).forEach(menu => { menu.hidden = true; });
      $$('[data-open-filter-choice]', $('#filter-popover')).forEach(button => button.setAttribute('aria-expanded', 'false'));
      options.hidden = !open;
      openChoice.setAttribute('aria-expanded', String(open));
      return;
    }
    const choice = event.target.closest('[data-filter-choice-value]');
    if (choice) {
      const key = choice.dataset.filterChoice;
      const value = choice.dataset.filterChoiceValue;
      if (key === 'density') {
        state.density = value;
        try { localStorage.setItem('aa-fichas:density', state.density); } catch {}
        renderCards();
      } else {
        const target = ({kind:kindFilter, tag:tagFilter, sort:sortSelect})[key];
        if (target) { target.value = value; target.dispatchEvent(new Event('change', { bubbles:true })); }
      }
      $$('.filter-choice-options', $('#filter-popover')).forEach(menu => { menu.hidden = true; });
      $$('[data-open-filter-choice]', $('#filter-popover')).forEach(button => button.setAttribute('aria-expanded', 'false'));
      return;
    }
  });
  $('#clear-all-filters').addEventListener('click', () => { searchInput.value = ''; kindFilter.value = 'all'; tagFilter.value = 'all'; sortSelect.value = 'updated'; syncSearchClear(); renderCards(); });
  $('#active-filter-chips').addEventListener('click', event => { const button = event.target.closest('[data-clear-filter]'); if (!button) return; if (button.dataset.clearFilter === 'kind') kindFilter.value = 'all'; if (button.dataset.clearFilter === 'tag') tagFilter.value = 'all'; if (button.dataset.clearFilter === 'search') searchInput.value = ''; syncSearchClear(); renderCards(); });
  $('#tag-chips').addEventListener('click', event => { const chip = event.target.closest('[data-tag]'); if (!chip) return; chip.remove(); });
  $('#character-tags').addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addTagFromInput(); } });
  $('#tag-editor').addEventListener('click', event => { if (event.target.id !== 'character-tags') $('#character-tags').focus(); });
  $$('#character-form [data-basic-view]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.basicView;
    if (key === 'tags') {
      button.hidden = true;
      $('#tag-editor').hidden = false;
      $('#character-tags').focus();
      return;
    }
    beginBasicFieldEdit(key);
  }));
  $('#character-name').addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); finishBasicFieldEdit('identification'); }
    if (event.key === 'Escape') { event.preventDefault(); finishBasicFieldEdit('identification', true); }
  });
  $('#character-name').addEventListener('blur', () => {
    if ($('#character-form').classList.contains('is-view-mode') && !$('#character-name').hidden) finishBasicFieldEdit('identification');
  });
  $('#character-kind').addEventListener('change', () => {
    if ($('#character-form').classList.contains('is-view-mode')) finishBasicFieldEdit('category');
  });
  $('#character-kind').addEventListener('blur', () => {
    if ($('#character-form').classList.contains('is-view-mode') && !$('#character-kind').hidden) finishBasicFieldEdit('category');
  });
  $('#character-folder').addEventListener('change', () => {
    if ($('#character-form').classList.contains('is-view-mode')) finishBasicFieldEdit('folder');
  });
  $('#character-folder').addEventListener('blur', () => {
    if ($('#character-form').classList.contains('is-view-mode') && !$('#character-folder').hidden) finishBasicFieldEdit('folder');
  });
  $('#tag-editor').addEventListener('focusout', event => {
    if (!$('#character-form').classList.contains('is-view-mode')) return;
    if (event.relatedTarget && $('#tag-editor').contains(event.relatedTarget)) return;
    window.setTimeout(() => {
      if ($('#tag-editor').contains(document.activeElement) || $('#character-modal').hidden) return;
      addTagFromInput();
      refreshBasicValueDisplays();
      $('#tag-editor').hidden = true;
      $('#character-tags-display').hidden = false;
    }, 0);
  });
  $('#search-toggle').addEventListener('click', () => {
    const expanded = !$('#search-wrap').hidden;
    if (expanded && searchInput.value.trim()) { searchInput.focus(); return; }
    $('#search-wrap').hidden = expanded;
    $('#search-toggle').setAttribute('aria-expanded', String(!expanded));
    if (!expanded) searchInput.focus();
  });
  searchInput.addEventListener('input', () => { syncSearchClear(); renderCards(); });
  kindFilter.addEventListener('change', renderCards);
  tagFilter.addEventListener('change', renderCards);
  sortSelect.addEventListener('change', renderCards);
  $('#clear-search').addEventListener('click', () => { searchInput.value = ''; syncSearchClear(); renderCards(); searchInput.focus(); });

  $('#library-menu-button').addEventListener('click', () => {
    const menu = $('#library-menu');
    const open = menu.hidden;
    menu.hidden = !open;
    $('#library-menu-button').setAttribute('aria-expanded', String(open));
  });
  $('#library-menu').addEventListener('click', async event => {
    const button = event.target.closest('[data-library-action]');
    if (!button) return;
    $('#library-menu').hidden = true;
    $('#library-menu-button').setAttribute('aria-expanded', 'false');
    switch (button.dataset.libraryAction) {
      case 'backup': await exportLibrary(); break;
      case 'restore': $('#backup-file').click(); break;
      case 'content': openContentManager(); break;
      case 'remove-demos': {
        const demos = state.characters.filter(character => character.isDemo).length;
        if (!demos) { notify('Não há fichas de exemplo nesta biblioteca.'); break; }
        askConfirmation('Remover fichas de exemplo?', `${demos} personagens demonstrativos serão removidos. Suas fichas próprias serão preservadas.`, async () => {
          const removed = await repository.removeDemoCharacters();
          await reloadData();
          notify(`${removed} fichas de exemplo removidas.`);
        }, 'Remover exemplos');
        break;
      }
    }
  });

  $('#content-modal').addEventListener('click', event => {
    const kindButton = event.target.closest('[data-content-kind]');
    if (kindButton) {
      state.contentManagerKind = kindButton.dataset.contentKind;
      renderContentManager();
      return;
    }
    const editButton = event.target.closest('[data-content-edit]');
    if (editButton) {
      const item = currentContentItems().find(entry => entry.id === editButton.dataset.contentEdit);
      if (item) openContentEditor(state.contentManagerKind, item);
    }
  });
  $('#content-search').addEventListener('input', renderContentManager);
  $('#content-new').addEventListener('click', () => openContentEditor(state.contentManagerKind));
  $('#content-import').addEventListener('click', () => $('#content-import-file').click());
  $('#content-export').addEventListener('click', () => {
    downloadJson(makeContentExport(contentLibrary), `aa-conteudo-${safeFilename(contentLibrary.metadata?.bookVersion || 'personalizado')}.json`);
    notify('Biblioteca de conteúdo exportada.');
  });
  $('#content-import-file').addEventListener('change', event => importContentFile(event.target.files?.[0]));
  $('#content-edit-form').addEventListener('submit', commitContentEditor);
  $('#content-edit-form').addEventListener('change', event => {
    if (event.target.name !== 'type' || state.contentEditKind !== 'equipment') return;
    try { state.contentEditDraft = readContentEditorForm(); } catch { /* The user can correct unfinished fields before saving. */ }
    state.contentEditDraft.type = event.target.value;
    renderContentEditor('equipment', state.contentEditDraft, !state.contentEditId);
  });
  $('#content-delete').addEventListener('click', deleteContentEntry);
  $('#content-picker-search').addEventListener('input', renderContentPicker);
  $('#content-picker-descriptions-toggle').addEventListener('click', () => {
    state.contentPickerDescriptionsVisible = !state.contentPickerDescriptionsVisible;
    renderContentPicker();
  });
  $('#content-picker-list').addEventListener('click', event => {
    const button = event.target.closest('[data-content-pick]');
    if (!button) return;
    const item = currentContentItems(state.contentPickerKind).find(entry => entry.id === button.dataset.contentPick);
    if (item) addSelectedContentToSheet(item);
  });
  $('#content-add-blank').addEventListener('click', addBlankContentToSheet);

  $('#backup-file').addEventListener('change', event => importLibraryFile(event.target.files?.[0]));
  document.addEventListener('click', event => {
    if (!event.target.closest('.filter-popover-wrap')) { $('#filter-popover').hidden = true; $('#filter-trigger').setAttribute('aria-expanded', 'false'); $$('.filter-choice-options', $('#filter-popover')).forEach(menu => { menu.hidden = true; }); $$('[data-open-filter-choice]', $('#filter-popover')).forEach(button => button.setAttribute('aria-expanded', 'false')); }
    if (!event.target.closest('.library-menu-wrap')) {
      $('#library-menu').hidden = true;
      $('#library-menu-button').setAttribute('aria-expanded', 'false');
    }
    if (!event.target.closest('.card-menu, .card-menu-button')) closeCardMenus();
  });

  grid.addEventListener('dragstart', onDragStart);
  grid.addEventListener('dragend', onDragEnd);
  grid.addEventListener('dragover', event => {
    const card = event.target.closest('.card');
    if (card && card.dataset.id !== state.draggedId) {
      event.preventDefault();
      card.classList.add('drag-over');
      event.dataTransfer.dropEffect = 'move';
    }
  });
  grid.addEventListener('dragleave', event => {
    const card = event.target.closest('.card');
    if (card && !card.contains(event.relatedTarget)) card.classList.remove('drag-over');
  });
  grid.addEventListener('drop', onCardDrop);

  for (const id of modalIds) {
    const modal = $(`#${id}`);
    modal.addEventListener('click', event => {
      if (event.target === modal && id !== 'confirm-modal') hideModal(id);
    });
    $$('[data-close-modal]', modal).forEach(button => button.addEventListener('click', () => {
      if (id === 'confirm-modal') state.confirmAction = null;
      hideModal(id);
    }));
  }
  document.addEventListener('keydown', event => {
    const openBackdrop = modalIds.map(id => $(`#${id}`)).reverse().find(element => element && !element.hidden);
    const dialog = openBackdrop && $('.modal', openBackdrop);
    if (dialog && event.key === 'Tab') {
      const focusable = getModalFocusable(dialog);
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus?.();
      } else if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? focusable.at(-1) : focusable[0]).focus();
      } else if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === focusable.at(-1)) {
        event.preventDefault();
        focusable[0].focus();
      }
    }
    if (event.key === 'Escape') {
      if (dialog) {
        state.confirmAction = null;
        closeAllModals();
      }
      closeCardMenus();
      $('#filter-popover').hidden = true;
      $('#filter-trigger').setAttribute('aria-expanded', 'false');
      $$('.filter-choice-options', $('#filter-popover')).forEach(menu => { menu.hidden = true; });
      $$('[data-open-filter-choice]', $('#filter-popover')).forEach(button => button.setAttribute('aria-expanded', 'false'));
      if (!searchInput.value.trim()) { $('#search-wrap').hidden = true; $('#search-toggle').setAttribute('aria-expanded', 'false'); }
      $('#library-menu').hidden = true;
      $('#library-menu-button').setAttribute('aria-expanded', 'false');
    }
  });
}

async function initialize() {
  try {
    await repository.initialize();
    await loadContentLibrary();
    try { localStorage.removeItem('aa-fichas:view'); state.density = localStorage.getItem('aa-fichas:density') === 'compact' ? 'compact' : 'comfortable'; } catch {}
    await reloadData();
    bindEvents();
    syncSearchClear();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./service-worker.js').catch(error => console.info('Service worker não registrado:', error));
    }
  } catch (error) {
    console.error(error);
    grid.innerHTML = `<div class="empty-state"><strong>Não foi possível abrir a biblioteca</strong><p>${escapeHtml(error.message || 'Verifique se o navegador permite armazenamento local.')}</p><button type="button" class="primary" id="retry-initialize">Tentar novamente</button></div>`;
    $('#retry-initialize')?.addEventListener('click', event => {
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = 'Tentando…';
      initialize();
    });
  }
}

function flushPendingSheetSave() {
  if (state.activeSheetId && !$('#sheet-workspace').hidden) {
    // O evento de saída não aguarda Promises de forma confiável. Iniciar a
    // transação aqui reduz a janela em que uma edição recente poderia se perder.
    persistOpenSheet({ quiet: true }).catch(error => console.error('Falha ao finalizar o salvamento da ficha:', error));
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushPendingSheetSave();
});
window.addEventListener('pagehide', flushPendingSheetSave);
window.addEventListener('beforeunload', () => {
  flushPendingSheetSave();
  revokeCardObjectUrls();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
});

initialize();
