import { searchBar, notifyStateChanged } from './state.js';
import { saveSearchBar } from './storage.js';

export function updateSearchBarPosition(left, top) {
  searchBar.left = left;
  searchBar.top = top;
  saveSearchBar();
  notifyStateChanged();
}

export function updateSearchBarSize(width, height, left, top) {
  Object.assign(searchBar, { width, height, left, top });
  saveSearchBar();
  notifyStateChanged();
}