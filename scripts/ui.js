import { getSearchBarBounds } from './searchBarManager.js';
import { saveSettings } from './storage.js';
import { createObjectDeleteButton, createObjectDragHandle } from './objectControls.js';
import { scheduleContentFit } from './contentFit.js';
import { groups, settings, updateSettings, getSelectedGroupId, setSelectedGroup, notes, getSelectedNoteId, setSelectedNote, searchBar } from './state.js';
import { updateGroupTitle, deleteGroup } from './groupManager.js';
import { deleteBookmark } from './bookmarkManager.js';
import { getFaviconUrl } from './utils.js';
import { startDragGroup, startDragBookmark, startDragNote, startDragSearchBar } from './dragDrop.js';
import { startResizeGroup, startResizeNote, startResizeSearchBar } from './resize.js';
import { openBookmarkModal, openEditBookmarkModal, openEditGroupModal } from './modals.js';
import { addNote, deleteNote, updateNoteText, updateNoteTitle } from './noteManager.js';
import { SEARCH_ENGINES } from './constants.js';

const groupElements = new Map();
const noteElements = new Map();
let searchBarElement = null;

export function renderAllGroups() {
  const workspace = document.getElementById('workspace');
  const todoEl = document.getElementById('todoGroup');
  
  for (let [id, el] of groupElements) {
    if (!groups.find(g => g.id === id)) {
      el.remove();
      groupElements.delete(id);
    }
  }
  
  groups.forEach(group => {
    let groupEl = groupElements.get(group.id);
    if (!groupEl) {
      groupEl = createGroupElement(group);
      workspace.appendChild(groupEl);
      groupElements.set(group.id, groupEl);
    } else {
      updateGroupElement(groupEl, group);
    }
  });
  
  if (todoEl && !todoEl.parentNode) workspace.appendChild(todoEl);
}

function updateGroupElement(groupEl, group) {
  groupEl.style.left = group.left + 'px';
  groupEl.style.top = group.top + 'px';
  groupEl.style.width = group.width + 'px';
  groupEl.style.height = group.height + 'px';
  groupEl.hidden = !!group.hidden;
  if (group.color) groupEl.style.setProperty('--widget-accent', group.color);
  groupEl.style.setProperty('--group-blur', `${group.blur ?? 16}px`);
  
  const titleInput = groupEl.querySelector('.group-title');
  if (titleInput && titleInput.value !== group.title) {
    titleInput.value = group.title;
  }
  
  const bookmarksContainer = groupEl.querySelector('.bookmarks-list');
  const currentBookmarks = bookmarksContainer.querySelectorAll('.bookmark-item');
  const newBookmarks = group.bookmarks;
  
  if (currentBookmarks.length !== newBookmarks.length) {
    bookmarksContainer.innerHTML = '';
    newBookmarks.forEach(bookmark => {
      bookmarksContainer.appendChild(createBookmarkElement(bookmark, group.id));
    });
  } else {
    newBookmarks.forEach((bookmark, idx) => {
      const el = currentBookmarks[idx];
      if (el && el.dataset.bookmarkId != bookmark.id) {
        bookmarksContainer.innerHTML = '';
        newBookmarks.forEach(b => {
          bookmarksContainer.appendChild(createBookmarkElement(b, group.id));
        });
        return;
      }
      const nameSpan = el.querySelector('.bookmark-name');
      const faviconImg = el.querySelector('.bookmark-favicon');
      if (nameSpan.textContent !== bookmark.name) nameSpan.textContent = bookmark.name;
      const newFavicon = bookmark.favicon || getFaviconUrl(bookmark.url);
      if (faviconImg.src !== newFavicon) faviconImg.src = newFavicon;
    });
  }
}

function createBookmarkElement(bookmark, groupId) {
  const div = document.createElement('div');
  div.className = 'bookmark-item';
  div.setAttribute('data-bookmark-id', bookmark.id);
  div.setAttribute('data-group-id', groupId);
  
  const info = document.createElement('div');
  info.className = 'bookmark-info';
  
  const favicon = document.createElement('img');
  favicon.className = 'bookmark-favicon';
  favicon.src = bookmark.favicon || getFaviconUrl(bookmark.url);
  favicon.onerror = () => {
    favicon.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='white'%3E%3Cpath d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z'/%3E%3C/svg%3E";
  };
  
  const nameSpan = document.createElement('span');
  nameSpan.className = 'bookmark-name';
  nameSpan.textContent = bookmark.name;
  
  info.append(favicon, nameSpan);
  
  const editBtn = document.createElement('button');
  editBtn.textContent = '✎';
  editBtn.className = 'bookmark-edit';
  editBtn.title = 'Редактировать';
  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openEditBookmarkModal(groupId, bookmark.id);
  });
  
  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = '✖';
  deleteBtn.className = 'bookmark-delete';
  deleteBtn.title = 'Удалить ярлык';
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteBookmark(groupId, bookmark.id);
  });
  
  const dragHandle = document.createElement('span');
  dragHandle.textContent = '⋮⋮';
  dragHandle.className = 'bookmark-drag-handle';
  dragHandle.title = 'Переместить ярлык';
  dragHandle.setAttribute('aria-hidden', 'true');
  div.append(info, editBtn, deleteBtn, dragHandle);

  div.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    const onMouseMove = moveEvent => {
      const dx = moveEvent.clientX - e.clientX;
      const dy = moveEvent.clientY - e.clientY;
      if (Math.hypot(dx, dy) <= 5) return;
      clearListeners();
      startDragBookmark(moveEvent, div, groupId, bookmark.id);
    };
    const onMouseUp = upEvent => {
      if (upEvent.button !== 0) return;
      clearListeners();
      if (e.target !== dragHandle && div.contains(upEvent.target)) {
        window.location.href = bookmark.url;
        window.addParticleBurst?.(upEvent.clientX, upEvent.clientY, 5);
      }
    };
    const clearListeners = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', clearListeners);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', clearListeners);
  });

  return div;
}

function createGroupElement(group) {
  const div = document.createElement('div');
  div.className = 'group';
  div.dataset.objectType = 'group';
  div.hidden = !!group.hidden;
  if (group.color) div.style.setProperty('--widget-accent', group.color);
  div.style.setProperty('--group-blur', `${group.blur ?? 16}px`);
  div.style.setProperty('--group-blur', `${group.blur ?? 16}px`);
  div.setAttribute('data-group-id', group.id);
  div.style.left = group.left + 'px';
  div.style.top = group.top + 'px';
  div.style.width = group.width + 'px';
  div.style.height = group.height + 'px';

  const header = document.createElement('div');
  header.className = 'group-header';
  
  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.className = 'group-title';
  titleInput.value = group.title;
  titleInput.addEventListener('change', (e) => {
    updateGroupTitle(group.id, e.target.value);
  });
  titleInput.addEventListener('click', (e) => e.stopPropagation());

  const actions = document.createElement('div');
  actions.className = 'group-actions';
  
  const addBookmarkBtn = document.createElement('button');
  addBookmarkBtn.textContent = '+';
  addBookmarkBtn.title = 'Добавить закладки';
  addBookmarkBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openBookmarkModal(group.id);
  });
  
  const deleteGroupBtn = createObjectDeleteButton('delete-group-btn', 'Удалить группу', () => deleteGroup(group.id));
  actions.append(addBookmarkBtn, deleteGroupBtn);
  header.append(createObjectDragHandle('group', 'Переместить группу'), titleInput, actions);
  
  const bookmarksList = document.createElement('div');
  bookmarksList.className = 'bookmarks-list';
  group.bookmarks.forEach(bookmark => {
    bookmarksList.appendChild(createBookmarkElement(bookmark, group.id));
  });
  
  div.append(header, bookmarksList);
  
  addResizeZones(div, (event, edge) => startResizeGroup(event, group.id, div, edge));
  
  header.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('input, button')) return;
    e.preventDefault();
    startDragGroup(e, group.id, div);
  });
  
  header.addEventListener('click', (e) => {
    if (e.target.classList.contains('group-title') || e.target.tagName === 'BUTTON') return;
    e.stopPropagation();
    if (getSelectedNoteId() !== null) setSelectedNote(null);
    if (getSelectedGroupId() === group.id) {
      setSelectedGroup(null);
    } else {
      setSelectedGroup(group.id);
    }
  });
  
  header.addEventListener('dblclick', (e) => {
    if (e.target.classList.contains('group-title') || e.target.tagName === 'BUTTON') return;
    e.stopPropagation();
    openEditGroupModal(group.id);
  });
  
  return div;
}

export function renderAllNotes() {
  const workspace = document.getElementById('workspace');
  
  for (let [id, el] of noteElements) {
    if (!notes.find(n => n.id === id)) {
      el.remove();
      noteElements.delete(id);
    }
  }
  
  notes.forEach(note => {
    let noteEl = noteElements.get(note.id);
    if (!noteEl) {
      noteEl = createNoteElement(note);
      workspace.appendChild(noteEl);
      noteElements.set(note.id, noteEl);
    } else {
      updateNoteElement(noteEl, note);
    }
  });
}

function createNoteElement(note) {
  const div = document.createElement('div');
  div.className = 'note';
  div.classList.toggle('note-manual-height', note.manualHeight === true);
  div.dataset.objectType = 'note';
  div.hidden = !!note.hidden;
  if (note.color) div.style.setProperty('--widget-accent', note.color);
  div.setAttribute('data-note-id', note.id);
  div.style.left = note.left + 'px';
  div.style.top = note.top + 'px';
  div.style.width = note.width + 'px';
  div.style.height = note.height + 'px';
  
  const header = document.createElement('div');
  header.className = 'note-header';
  
  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.className = 'note-title';
  titleInput.value = note.title;
  titleInput.addEventListener('change', (e) => {
    updateNoteTitle(note.id, e.target.value);
  });
  titleInput.addEventListener('click', (e) => e.stopPropagation());
  
  const deleteBtn = createObjectDeleteButton('note-delete', 'Удалить заметку', () => deleteNote(note.id));
  header.append(createObjectDragHandle('note', 'Переместить заметку'), titleInput, deleteBtn);
  
  const textarea = document.createElement('textarea');
  textarea.className = 'note-textarea';
  textarea.spellcheck = true;
  textarea.value = note.text;
  textarea.addEventListener('input', (e) => {
    updateNoteText(note.id, e.target.value);
    scheduleContentFit();
  });
  textarea.addEventListener('click', (e) => e.stopPropagation());
  textarea.addEventListener('mousedown', (e) => e.stopPropagation());
  
  div.append(header, textarea);
  
  addResizeZones(div, (event, edge) => startResizeNote(event, note.id, div, edge));
  
  header.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('input, button')) return;
    e.preventDefault();
    startDragNote(e, note.id, div);
  });
  
  div.addEventListener('click', (e) => {
    if (e.target === deleteBtn || e.target === titleInput || e.target === textarea) return;
    e.stopPropagation();
    if (getSelectedGroupId() !== null) setSelectedGroup(null);
    if (getSelectedNoteId() === note.id) {
      setSelectedNote(null);
    } else {
      setSelectedNote(note.id);
    }
  });
  
  return div;
}

function updateNoteElement(noteEl, note) {
  noteEl.style.left = note.left + 'px';
  noteEl.style.top = note.top + 'px';
  noteEl.style.width = note.width + 'px';
  noteEl.style.height = note.height + 'px';
  noteEl.hidden = !!note.hidden;
  noteEl.classList.toggle('note-manual-height', note.manualHeight === true);
  if (note.color) noteEl.style.setProperty('--widget-accent', note.color);
  
  const titleInput = noteEl.querySelector('.note-title');
  if (titleInput && titleInput.value !== note.title) {
    titleInput.value = note.title;
  }
  const textarea = noteEl.querySelector('.note-textarea');
  if (textarea && textarea.value !== note.text) {
    textarea.value = note.text;
  }

}

function addResizeZones(element, resize) {
  for (const edge of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
    const zone = document.createElement('div');
    zone.className = `resize-zone zone-${edge}`;
    if (edge === 'se') zone.title = 'Изменить размер';
    zone.addEventListener('mousedown', event => resize(event, edge));
    element.append(zone);
  }
}

function selectedEngineKey() {
  return Object.hasOwn(SEARCH_ENGINES, settings.searchEngine) ? settings.searchEngine : 'google';
}

function createSearchBarElement() {
  const element = document.createElement('div');
  element.className = 'search-bar-widget';
  element.dataset.objectType = 'search';
  const container = document.createElement('div');
  container.className = 'search-bar-container';
  const dragHandle = createObjectDragHandle('search-bar', 'Переместить строку поиска');
  dragHandle.addEventListener('mousedown', event => startDragSearchBar(event, element));

  const enginePicker = document.createElement('div');
  enginePicker.className = 'search-engine-picker';
  const select = document.createElement('select');
  select.className = 'search-engine-select';
  select.setAttribute('aria-label', 'Поисковая система');
  for (const [key, engine] of Object.entries(SEARCH_ENGINES)) {
    select.append(new Option(engine.name, key));
  }
  select.addEventListener('change', () => {
    updateSettings({ searchEngine: select.value });
    saveSettings();
  });
  const icon = document.createElement('img');
  icon.className = 'search-engine-icon';
  icon.alt = '';
  enginePicker.append(select, icon);

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'search-bar-input';
  input.placeholder = 'Поиск в интернете';
  input.setAttribute('aria-label', input.placeholder);
  const search = document.createElement('button');
  search.className = 'search-bar-btn';
  search.type = 'button';
  search.setAttribute('aria-label', 'Найти');
  search.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
  const performSearch = () => {
    const query = input.value.trim();
    if (query) window.location.href = SEARCH_ENGINES[selectedEngineKey()].url + encodeURIComponent(query);
  };
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) performSearch();
  });
  search.addEventListener('click', performSearch);

  const remove = createObjectDeleteButton('search-bar-delete', 'Убрать строку поиска', () => {
    updateSettings({ showSearchBar: false });
    saveSettings();
  });
  container.append(dragHandle, enginePicker, input, search, remove);
  element.append(container);
  addResizeZones(element, (event, edge) => startResizeSearchBar(event, element, edge));
  updateSearchBarElement(element);
  return element;
}

function updateSearchBarElement(element) {
  const { left, top, width, height } = getSearchBarBounds();
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
  element.classList.toggle('is-docked', searchBar.docked);
  if (searchBar.color) element.style.setProperty('--widget-accent', searchBar.color);
  const key = selectedEngineKey();
  const select = element.querySelector('.search-engine-select');
  if (select.value !== key) select.value = key;
  const icon = element.querySelector('.search-engine-icon');
  if (icon.getAttribute('src') !== SEARCH_ENGINES[key].icon) icon.src = SEARCH_ENGINES[key].icon;
}

export function renderSearchBar() {
  const workspace = document.getElementById('workspace');
  
  // Если строка поиска отключена в настройках
  if (!settings.showSearchBar) {
    if (searchBarElement) {
      searchBarElement.remove();
      searchBarElement = null;
    }
    return;
  }
  
  // Если включена — создаём или обновляем
  if (!searchBarElement) {
    searchBarElement = createSearchBarElement();
    workspace.appendChild(searchBarElement);
  } else {
    updateSearchBarElement(searchBarElement);
  }
}

export function attachGlobalEventHandlers() {
  const addGroupBtn = document.getElementById('addGroupBtn');
  if (addGroupBtn) {
    addGroupBtn.addEventListener('click', () => {
      import('./groupManager.js').then(m => m.addGroup());
    });
  }
  
  const addNoteBtn = document.getElementById('addNoteBtn');
  if (addNoteBtn) {
    addNoteBtn.addEventListener('click', () => {
      const id = addNote();
      requestAnimationFrame(() => {
        const note = document.querySelector(`.note[data-note-id="${id}"] .note-textarea`);
        note?.focus();
      });
    });
  }
  
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'n') {
      e.preventDefault();
      addGroupBtn?.click();
    }
    if (e.ctrlKey && e.shiftKey && e.key === 'N') {
      e.preventDefault();
      addNoteBtn?.click();
    }
  });
}