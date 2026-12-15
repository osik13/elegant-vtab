import {
  DEFAULT_OPACITY, DEFAULT_THEME, DEFAULT_SEARCH_ENGINE, DEFAULT_SHOW_SEARCH_BAR, SEARCH_ENGINES,
  SEARCH_BAR_HEIGHT, MIN_SEARCH_BAR_WIDTH, MIN_SEARCH_BAR_HEIGHT, STORAGE_KEYS
} from './constants.js';
import { getWidgets } from './widgets.js';
import { getBackgroundSettings } from './backgrounds.js';
import { groups, notes, todoGroup, searchBar, settings, getNextGroupId, getNextBookmarkId, getNextNoteId, getNextTaskId } from './state.js';

export const BACKUP_VERSION = '2.2';
const widgetTypes = { clock: 'Часы', weather: 'Погода', timer: 'Таймер' };
const defaultSettings = {
  theme: DEFAULT_THEME,
  globalOpacity: DEFAULT_OPACITY,
  searchEngine: DEFAULT_SEARCH_ENGINE,
  showSearchBar: DEFAULT_SHOW_SEARCH_BAR
};

export function captureWorkspace() {
  return {
    groups,
    notes,
    todoGroup,
    widgets: getWidgets(),
    searchBar,
    settings,
    background: getBackgroundSettings(),
    nextGroupId: getNextGroupId(),
    nextBookmarkId: getNextBookmarkId(),
    nextNoteId: getNextNoteId(),
    nextTaskId: getNextTaskId()
  };
}

function record(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Раздел «${label}» должен быть объектом.`);
  }
  return value;
}

function list(value, label) {
  if (!Array.isArray(value)) throw new Error(`Раздел «${label}» должен быть списком.`);
  return value;
}

function text(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function number(value, fallback) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return fallback;
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function geometry(value, width, height) {
  return {
    left: number(value.left, 80),
    top: number(value.top, 100),
    width: Math.max(1, number(value.width, width)),
    height: Math.max(1, number(value.height, height)),
    color: /^#[0-9a-f]{6}$/i.test(text(value.color)) ? value.color : '',
    hidden: value.hidden === true
  };
}

function readGroup(entry) {
  const group = record(entry, 'группа');
  const bookmarks = list(group.bookmarks ?? [], 'ярлыки группы').map(entry => {
    const bookmark = record(entry, 'ярлык');
    const url = text(bookmark.url).trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('В одном из ярлыков указан неподдерживаемый адрес.');
    return { id: bookmark.id, name: text(bookmark.name, url), url, favicon: text(bookmark.favicon) };
  });
  return {
    ...geometry(group, 260, 140), id: group.id, title: text(group.title, 'Группа'),
    blur: Math.max(0, Math.min(32, number(group.blur, 16))), bookmarks
  };
}

function readNote(entry) {
  const note = record(entry, 'заметка');
  return { ...geometry(note, 260, 200), id: note.id, title: text(note.title, 'Заметка'),
    text: text(note.text), manualHeight: note.manualHeight === true };
}

function readTodo(value) {
  const todo = record(value, 'список задач');
  const tasks = list(todo.tasks ?? [], 'задачи').map(entry => {
    const task = record(entry, 'задача');
    return { id: task.id, text: text(task.text), done: task.done === true };
  });
  return { ...geometry(todo, 280, 300), id: 'todo', title: text(todo.title, 'Список задач'), tasks };
}

function readWidget(entry) {
  const widget = record(entry, 'виджет');
  const { type } = widget;
  if (type === 'calendar') return null;
  if (typeof type !== 'string' || !Object.hasOwn(widgetTypes, type)) {
    throw new Error('В копии найден неподдерживаемый виджет.');
  }
  const seconds = Math.max(1, number(widget.seconds, 300));
  return {
    ...geometry(widget, 220, 148), id: text(widget.id), type, title: text(widget.title, widgetTypes[type]),
    city: text(widget.city, 'Stockholm'), mode: widget.mode === 'stopwatch' ? 'stopwatch' : 'timer',
    seconds, remaining: Math.max(0, number(widget.remaining, seconds)), running: widget.running === true
  };
}

function readSettings(value, defaults) {
  const saved = record(value, 'настройки');
  return {
    theme: saved.theme === 'warm-light' || saved.theme === 'midnight' ? 'midnight'
      : saved.theme === 'glass' ? 'glass' : defaults.theme,
    globalOpacity: Math.max(0, Math.min(1, number(saved.globalOpacity, defaults.globalOpacity))),
    searchEngine: typeof saved.searchEngine === 'string' && Object.hasOwn(SEARCH_ENGINES, saved.searchEngine) ? saved.searchEngine : defaults.searchEngine,
    showSearchBar: typeof saved.showSearchBar === 'boolean' ? saved.showSearchBar : defaults.showSearchBar
  };
}

export function parseBackup(json) {
  let value;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('Файл не является корректной копией JSON.');
  }
  const data = record(value, 'резервная копия');
  const full = String(data.version) === BACKUP_VERSION;
  if (!full && number(data.version, 0) > Number(BACKUP_VERSION)) {
    throw new Error('Эта версия резервной копии требует обновления расширения.');
  }
  const fields = full
    ? ['groups', 'notes', 'todoGroup', 'widgets', 'searchBar', 'settings', 'background']
    : ['groups', 'notes', 'todoGroup', 'settings'];
  if (full ? !fields.every(key => Object.hasOwn(data, key)) : !fields.some(key => Object.hasOwn(data, key))) {
    throw new Error('В файле отсутствуют разделы резервной копии Elegant VTab.');
  }
  const backup = {
    full,
    groups: list(data.groups ?? (full ? null : []), 'группы').map(readGroup),
    notes: list(data.notes ?? (full ? null : []), 'заметки').map(readNote),
    todoGroup: full || data.todoGroup != null ? readTodo(data.todoGroup) : undefined,
    settings: full || data.settings != null ? readSettings(data.settings, full ? defaultSettings : settings) : undefined,
    nextGroupId: data.nextGroupId,
    nextBookmarkId: data.nextBookmarkId,
    nextNoteId: data.nextNoteId,
    nextTaskId: data.nextTaskId
  };
  if (full) {
    const search = record(data.searchBar, 'строка поиска');
    const background = record(data.background, 'фон');
    backup.widgets = list(data.widgets, 'виджеты').map(readWidget).filter(Boolean);
    backup.searchBar = {
      ...geometry(search, 330, SEARCH_BAR_HEIGHT), id: 'searchBar',
      width: Math.max(MIN_SEARCH_BAR_WIDTH, number(search.width, 330)),
      height: Math.max(MIN_SEARCH_BAR_HEIGHT, number(search.height, SEARCH_BAR_HEIGHT)),
      docked: search.docked === true
    };
    backup.background = { type: 'gradient', intensity: number(background.intensity, 50) };
  }
  return backup;
}

function usableId(id) {
  return Number.isSafeInteger(id) && id > 0 && id < Number.MAX_SAFE_INTEGER;
}

function appendWithIds(existing, imported, nextId, requestedNextId, keepIds) {
  const used = new Set(existing.map(item => item.id));
  let next = usableId(nextId) ? nextId : 1;
  for (const id of used) if (usableId(id)) next = Math.max(next, id + 1);
  if (keepIds) {
    for (const item of imported) if (usableId(item.id)) next = Math.max(next, item.id + 1);
  }
  const records = imported.map(item => {
    const id = keepIds && usableId(item.id) && !used.has(item.id) ? item.id : next++;
    used.add(id);
    return { ...item, id };
  });
  return { records, next: Math.max(next, usableId(requestedNextId) ? requestedNextId : 1) };
}

export function saveImportedBackup(backup) {
  const current = captureWorkspace();
  const { full } = backup;
  const oldGroups = full ? [] : current.groups;
  const oldNotes = full ? [] : current.notes;
  const oldTasks = full ? [] : (current.todoGroup.tasks ?? []);
  const groupIds = appendWithIds(oldGroups, backup.groups, full ? 1 : current.nextGroupId, backup.nextGroupId, full);
  const bookmarkIds = appendWithIds(oldGroups.flatMap(group => group.bookmarks), backup.groups.flatMap(group => group.bookmarks),
    full ? 1 : current.nextBookmarkId, backup.nextBookmarkId, full);
  const noteIds = appendWithIds(oldNotes, backup.notes, full ? 1 : current.nextNoteId, backup.nextNoteId, full);
  const taskIds = appendWithIds(oldTasks, backup.todoGroup?.tasks ?? [], full ? 1 : current.nextTaskId, backup.nextTaskId, full);
  let index = 0;
  for (const group of groupIds.records) {
    const end = index + group.bookmarks.length;
    group.bookmarks = bookmarkIds.records.slice(index, end);
    index = end;
  }
  const writes = {
    [STORAGE_KEYS.NEWTAB_DATA]: {
      groups: [...oldGroups, ...groupIds.records],
      nextGroupId: groupIds.next, nextBookmarkId: bookmarkIds.next, nextNoteId: noteIds.next, nextTaskId: taskIds.next
    },
    [STORAGE_KEYS.NOTES_DATA]: [...oldNotes, ...noteIds.records],
    [STORAGE_KEYS.TODO_GROUP]: { ...(full ? backup.todoGroup : current.todoGroup), tasks: [...oldTasks, ...taskIds.records] },
    [STORAGE_KEYS.APP_SETTINGS]: backup.settings ?? current.settings,
    [STORAGE_KEYS.BACKUP_IMPORT]: crypto.randomUUID()
  };
  if (full) {
    const ids = new Set();
    writes[STORAGE_KEYS.WIDGETS] = backup.widgets.map(widget => {
      const id = /^[\w-]+$/.test(widget.id) && !ids.has(widget.id) ? widget.id : `w-${crypto.randomUUID()}`;
      ids.add(id);
      return { ...widget, id };
    });
    writes[STORAGE_KEYS.SEARCH_BAR] = backup.searchBar;
    writes[STORAGE_KEYS.BACKGROUND] = backup.background;
  }
  return chrome.storage.local.set(writes);
}
