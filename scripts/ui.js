import { groups, settings, getSelectedGroupId, setSelectedGroup, notes, getSelectedNoteId, setSelectedNote, searchBar } from './state.js';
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

function bringToFront(el) {
  const previous = el.parentElement.querySelector(':scope > .workspace-front');
  if (previous === el) return;
  previous?.classList.remove('workspace-front');
  el.classList.add('workspace-front');
}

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
  
  const selectedGroupId = getSelectedGroupId();
  if (selectedGroupId !== null) {
    const selectedEl = groupElements.get(selectedGroupId);
    if (selectedEl) bringToFront(selectedEl);
  }
}

function updateGroupElement(groupEl, group) {
  groupEl.style.left = group.left + 'px';
  groupEl.style.top = group.top + 'px';
  groupEl.style.width = group.width + 'px';
  groupEl.style.height = group.height + 'px';
  groupEl.hidden = !!group.hidden;
  groupEl.classList.toggle('is-locked', !!group.locked);
  groupEl.dataset.locked = String(!!group.locked);
  if (group.color) groupEl.style.setProperty('--widget-accent', group.color);
  groupEl.style.setProperty('--group-blur', `${group.blur ?? 16}px`);
  
  if (getSelectedGroupId() === group.id) groupEl.classList.add('selected');
  else groupEl.classList.remove('selected');
  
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
  div.dataset.locked = String(!!group.locked);
  div.hidden = !!group.hidden;
  if (group.locked) div.classList.add('is-locked');
  if (group.color) div.style.setProperty('--widget-accent', group.color);
  div.style.setProperty('--group-blur', `${group.blur ?? 16}px`);
  div.style.setProperty('--group-blur', `${group.blur ?? 16}px`);
  if (getSelectedGroupId() === group.id) div.classList.add('selected');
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
  
  const deleteGroupBtn = document.createElement('button');
  deleteGroupBtn.textContent = '✖';
  deleteGroupBtn.title = 'Удалить группу';
  deleteGroupBtn.classList.add('delete-group-btn');
  deleteGroupBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteGroup(group.id);
  });
  
  actions.append(addBookmarkBtn, deleteGroupBtn);
  const groupHandle = document.createElement('span');
  groupHandle.className = 'group-drag-handle';
  groupHandle.title = 'Переместить группу';
  groupHandle.setAttribute('aria-hidden', 'true');
  header.append(groupHandle, titleInput, actions);
  
  const bookmarksList = document.createElement('div');
  bookmarksList.className = 'bookmarks-list';
  group.bookmarks.forEach(bookmark => {
    bookmarksList.appendChild(createBookmarkElement(bookmark, group.id));
  });
  
  div.append(header, bookmarksList);
  
  const edges = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  edges.forEach(edge => {
    const zone = document.createElement('div');
    zone.className = `resize-zone zone-${edge}`;
    zone.addEventListener('mousedown', (e) => startResizeGroup(e, group.id, div, edge));
    div.appendChild(zone);
  });
  
  header.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('input, button') || div.classList.contains('is-locked')) return;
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
  
  const selectedNoteId = getSelectedNoteId();
  if (selectedNoteId !== null) {
    const selectedEl = noteElements.get(selectedNoteId);
    if (selectedEl) bringToFront(selectedEl);
  }
}

function createNoteElement(note) {
  const div = document.createElement('div');
  div.className = 'note';
  div.dataset.objectType = 'note';
  div.dataset.locked = String(!!note.locked);
  div.hidden = !!note.hidden;
  if (note.locked) div.classList.add('is-locked');
  if (note.color) div.style.setProperty('--widget-accent', note.color);
  if (getSelectedNoteId() === note.id) div.classList.add('selected');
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
  
  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = '✖';
  deleteBtn.className = 'note-delete';
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteNote(note.id);
  });
  
  header.append(titleInput, deleteBtn);
  
  const textarea = document.createElement('textarea');
  textarea.className = 'note-textarea';
  textarea.value = note.text;
  textarea.addEventListener('input', (e) => {
    updateNoteText(note.id, e.target.value);
  });
  textarea.addEventListener('click', (e) => e.stopPropagation());
  textarea.addEventListener('mousedown', (e) => e.stopPropagation());
  
  div.append(header, textarea);
  
  const edges = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  edges.forEach(edge => {
    const zone = document.createElement('div');
    zone.className = `resize-zone zone-${edge}`;
    zone.addEventListener('mousedown', (e) => startResizeNote(e, note.id, div, edge));
    div.appendChild(zone);
  });
  
  header.addEventListener('mousedown', (e) => {
    if (e.target === titleInput || e.target === deleteBtn) return;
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
  noteEl.classList.toggle('is-locked', !!note.locked);
  if (note.color) noteEl.style.setProperty('--widget-accent', note.color);
  
  const titleInput = noteEl.querySelector('.note-title');
  if (titleInput && titleInput.value !== note.title) {
    titleInput.value = note.title;
  }
  const textarea = noteEl.querySelector('.note-textarea');
  if (textarea && textarea.value !== note.text) {
    textarea.value = note.text;
  }
  
  if (getSelectedNoteId() === note.id) {
    noteEl.classList.add('selected');
  } else {
    noteEl.classList.remove('selected');
  }
}

// Создание поисковой строки (без рамок и границ)
function createSearchBarElement() {
  const div = document.createElement('div');
  div.className = 'search-bar-widget';
  div.dataset.objectType = 'search';
  div.style.left = searchBar.left + 'px';
  div.style.top = searchBar.top + 'px';
  div.style.width = searchBar.width + 'px';
  searchBar.height = Math.min(Number(searchBar.height) || 40, 42);
  div.style.height = searchBar.height + 'px';
  if (searchBar.color) div.style.setProperty('--widget-accent', searchBar.color);

  const container = document.createElement('div');
  container.className = 'search-bar-container';

  const dragHandle = document.createElement('span');
  dragHandle.type = 'button';
  dragHandle.className = 'search-bar-drag-handle';
  dragHandle.title = 'Перетащить строку поиска';
  dragHandle.setAttribute('aria-label', 'Перетащить строку поиска');
  dragHandle.textContent = '⠿';

  // Выпадающий список
  const select = document.createElement('select');
  select.className = 'search-engine-select';
  for (const [key, engine] of Object.entries(SEARCH_ENGINES)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = engine.name;
    if (settings.searchEngine === key) option.selected = true;
    select.appendChild(option);
  }
  select.addEventListener('change', () => {
    settings.searchEngine = select.value;
    import('./storage.js').then(m => m.saveSettings());
  });

  // Поле ввода
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'search-bar-input';
  input.placeholder = 'Поиск в интернете...';

  // Кнопка поиска (лупа)
  const searchBtn = document.createElement('button');
  searchBtn.className = 'search-bar-btn';
  searchBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;

  const performSearch = () => {
    const query = input.value.trim();
    if (!query) return;
    const engine = SEARCH_ENGINES[settings.searchEngine] || SEARCH_ENGINES.google;
    const url = engine.url + encodeURIComponent(query);
    window.location.href = url;
  };

  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') performSearch();
  });
  searchBtn.addEventListener('click', performSearch);

  container.append(dragHandle, select, input, searchBtn);
  div.appendChild(container);

  // Зоны изменения размера
  const edges = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  edges.forEach(edge => {
    const zone = document.createElement('div');
    zone.className = `resize-zone zone-${edge}`;
    zone.addEventListener('mousedown', (e) => startResizeSearchBar(e, div, edge));
    div.appendChild(zone);
  });

  // Перетаскивание
  dragHandle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    startDragSearchBar(e, div);
  });

  return div;
}

function updateSearchBarElement(element) {
  element.style.left = searchBar.left + 'px';
  element.style.top = searchBar.top + 'px';
  element.style.width = searchBar.width + 'px';
  searchBar.height = Math.min(Number(searchBar.height) || 40, 42);
  element.style.height = searchBar.height + 'px';
  if (searchBar.color) element.style.setProperty('--widget-accent', searchBar.color);
  
  const select = element.querySelector('.search-engine-select');
  if (select && select.value !== settings.searchEngine) {
    select.value = settings.searchEngine;
  }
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