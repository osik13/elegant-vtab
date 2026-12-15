import {
  groups, todoGroup, settings, notes, searchBar,
  updateGroups, updateTodoGroup, updateSettings, updateNextIds, updateNotes, updateSearchBar,
  getNextGroupId, getNextBookmarkId, getNextTaskId, getNextNoteId
} from './state.js';
import { STORAGE_KEYS } from './constants.js';

export async function loadAllData() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.NEWTAB_DATA, STORAGE_KEYS.APP_SETTINGS, STORAGE_KEYS.TODO_GROUP, STORAGE_KEYS.NOTES_DATA, STORAGE_KEYS.SEARCH_BAR], (result) => {
      if (result[STORAGE_KEYS.NEWTAB_DATA]) {
        const data = result[STORAGE_KEYS.NEWTAB_DATA];
        updateGroups(data.groups || []);
        updateNextIds(data.nextGroupId || 1, data.nextBookmarkId || 1, getNextTaskId(), data.nextNoteId);
      } else {
        updateGroups([]);
      }
      if (result[STORAGE_KEYS.APP_SETTINGS]) {
        updateSettings(result[STORAGE_KEYS.APP_SETTINGS]);
      }
      if (result[STORAGE_KEYS.TODO_GROUP]) {
        updateTodoGroup(result[STORAGE_KEYS.TODO_GROUP]);
      }
      if (result[STORAGE_KEYS.NOTES_DATA]) {
        updateNotes(result[STORAGE_KEYS.NOTES_DATA]);
        const maxId = result[STORAGE_KEYS.NOTES_DATA].reduce((max, n) => Math.max(max, n.id), 0);
        if (maxId >= getNextNoteId()) {
          import('./state.js').then(s => s.setNextNoteId(maxId + 1));
        }
      } else {
        updateNotes([]);
      }
      if (result[STORAGE_KEYS.SEARCH_BAR]) {
        updateSearchBar(result[STORAGE_KEYS.SEARCH_BAR]);
      }
      resolve();
    });
  });
}

export function saveGroups() {
  const data = {
    groups: groups,
    nextGroupId: getNextGroupId(),
    nextBookmarkId: getNextBookmarkId(),
    nextNoteId: getNextNoteId()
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