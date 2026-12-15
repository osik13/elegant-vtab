import {
  groups, todoGroup, settings, notes, searchBar,
  updateGroups, updateTodoGroup, updateSettings, updateNextIds, updateNotes, updateSearchBar,
  getNextGroupId, getNextBookmarkId, getNextTaskId, getNextNoteId
} from './state.js';
import { STORAGE_KEYS } from './constants.js';

export async function loadAllData() {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.NEWTAB_DATA, STORAGE_KEYS.APP_SETTINGS, STORAGE_KEYS.TODO_GROUP,
    STORAGE_KEYS.NOTES_DATA, STORAGE_KEYS.SEARCH_BAR
  ]);
  const data = result[STORAGE_KEYS.NEWTAB_DATA];
  const savedNotes = result[STORAGE_KEYS.NOTES_DATA] ?? [];
  const savedTodo = result[STORAGE_KEYS.TODO_GROUP];
  updateGroups(data?.groups ?? []);
  updateNotes(savedNotes);
  if (savedTodo) updateTodoGroup(savedTodo);
  if (result[STORAGE_KEYS.APP_SETTINGS]) updateSettings(result[STORAGE_KEYS.APP_SETTINGS]);
  if (result[STORAGE_KEYS.SEARCH_BAR]) updateSearchBar(result[STORAGE_KEYS.SEARCH_BAR]);
  const nextId = (items, saved) => items.reduce((next, item) => Math.max(next, Number(item.id) + 1 || 1), saved || 1);
  updateNextIds(data?.nextGroupId || 1, data?.nextBookmarkId || 1,
    nextId(savedTodo?.tasks ?? [], data?.nextTaskId), nextId(savedNotes, data?.nextNoteId));
  return Boolean(data);
}

export function saveGroups() {
  const data = {
    groups: groups,
    nextGroupId: getNextGroupId(),
    nextBookmarkId: getNextBookmarkId(),
    nextNoteId: getNextNoteId(),
    nextTaskId: getNextTaskId()
  };
  chrome.storage.local.set({ [STORAGE_KEYS.NEWTAB_DATA]: data });
}

export function saveNotes() {
  chrome.storage.local.set({ [STORAGE_KEYS.NOTES_DATA]: notes });
}

export function saveSettings() {
  chrome.storage.local.set({ [STORAGE_KEYS.APP_SETTINGS]: settings });
}

export function saveTodo() {
  chrome.storage.local.set({ [STORAGE_KEYS.TODO_GROUP]: todoGroup });
}

export function saveSearchBar() {
  chrome.storage.local.set({ [STORAGE_KEYS.SEARCH_BAR]: searchBar });
}