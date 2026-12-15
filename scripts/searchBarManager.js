import { searchBar, notifyStateChanged } from './state.js';
import { saveSearchBar } from './storage.js';

export function updateSearchBarPosition(left, top) {
  searchBar.left = left;
  searchBar.top = top;
  saveSearchBar();
  notifyStateChanged();
}

export function updateSearchBarSize(width, left) {
  searchBar.width = width;
  searchBar.left = left;
  saveSearchBar();
  notifyStateChanged();
}