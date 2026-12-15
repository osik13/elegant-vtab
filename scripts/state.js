import { TODO_GROUP_ID, DEFAULT_OPACITY, DEFAULT_THEME, DEFAULT_SEARCH_ENGINE, DEFAULT_SHOW_SEARCH_BAR, SEARCH_BAR_HEIGHT, MIN_SEARCH_BAR_HEIGHT, MIN_SEARCH_BAR_WIDTH } from './constants.js';

// Группы закладок
export let groups = [];
let _nextGroupId = 1;
let _nextBookmarkId = 1;

// Заметки (notes)
export let notes = [];
let _nextNoteId = 1;

// Todo
export let todoGroup = {
  id: TODO_GROUP_ID,
  title: 'Список задач',
  left: 30,
  top: 400,
  width: 280,
  height: 300,
  tasks: []
};
let _nextTaskId = 1;

// Строка поиска (интернет)
export let searchBar = {
  id: 'searchBar',
  left: 300,
  top: 200,
  width: 330,
  height: SEARCH_BAR_HEIGHT,
  docked: false
};

// Настройки
export let settings = {
  globalOpacity: DEFAULT_OPACITY,
  theme: DEFAULT_THEME,
  searchEngine: DEFAULT_SEARCH_ENGINE,
  showSearchBar: DEFAULT_SHOW_SEARCH_BAR
};

// Выделенная группа
let _selectedGroupId = null;

// Функции для работы со счетчиками групп и закладок
export function getNextGroupId() { return _nextGroupId; }
export function incrementNextGroupId() { return _nextGroupId++; }
export function setNextGroupId(val) { _nextGroupId = val; }

export function getNextBookmarkId() { return _nextBookmarkId; }
export function incrementNextBookmarkId() { return _nextBookmarkId++; }
export function setNextBookmarkId(val) { _nextBookmarkId = val; }

// Функции для заметок
export function getNextNoteId() { return _nextNoteId; }
export function incrementNextNoteId() { return _nextNoteId++; }
export function setNextNoteId(val) { _nextNoteId = val; }

export function getNextTaskId() { return _nextTaskId; }
export function incrementNextTaskId() { return _nextTaskId++; }
export function setNextTaskId(val) { _nextTaskId = val; }

// Выделенная группа
export function getSelectedGroupId() { return _selectedGroupId; }
export function setSelectedGroup(groupId) {
  _selectedGroupId = groupId;
  notifyStateChanged();
}

// Обновление всех счетчиков разом (для загрузки/импорта)
export function updateNextIds(gId, bId, tId, nId) {
  _nextGroupId = gId;
  _nextBookmarkId = bId;
  _nextTaskId = tId;
  if (nId !== undefined) _nextNoteId = nId;
}

// Подписка на изменения
let listeners = [];
export function subscribe(listener) {
  listeners.push(listener);
}
export function notifyStateChanged() {
  listeners.forEach(l => l());
}

// Вспомогательные обновления
export function updateGroups(newGroups) {
  groups = newGroups;
  notifyStateChanged();
}
export function updateNotes(newNotes) {
  notes = newNotes;
  notifyStateChanged();
}
export function updateTodoGroup(newTodo) {
  todoGroup = newTodo;
  notifyStateChanged();
}
export function updateSettings(newSettings) {
  Object.assign(settings, newSettings);
  notifyStateChanged();
}
export function updateSearchBar(newSearchBar) {
  Object.assign(searchBar, newSearchBar);
  searchBar.docked = searchBar.docked === true;
  searchBar.height = Math.max(MIN_SEARCH_BAR_HEIGHT, Number(searchBar.height) || SEARCH_BAR_HEIGHT);
  searchBar.width = Math.max(MIN_SEARCH_BAR_WIDTH, Number(searchBar.width) || 330);
  notifyStateChanged();
}

let _selectedNoteId = null;

export function getSelectedNoteId() { return _selectedNoteId; }
export function setSelectedNote(noteId) {
  _selectedNoteId = noteId;
  notifyStateChanged();
}