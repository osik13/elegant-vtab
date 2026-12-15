import { searchBar, notifyStateChanged } from './state.js';
import { saveSearchBar } from './storage.js';

export function updateSearchBarPosition(left, top) {
  searchBar.left = left;
  searchBar.top = top;
  saveSearchBar();
  notifyStateChanged();
}

export function updateSearchBarPositionSilent(left, top) {
  searchBar.left = left;
  searchBar.top = top;
  saveSearchBar();
}

export function updateSearchBarSize(width, height, left, top) {
  searchBar.width = Math.max(320, width);
  searchBar.height = 40;
  searchBar.left = left;
  searchBar.top = top;
  saveSearchBar();
  notifyStateChanged();
}