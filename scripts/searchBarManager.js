import { MIN_SEARCH_BAR_WIDTH } from './constants.js';
import { searchBar, notifyStateChanged } from './state.js';
import { saveSearchBar } from './storage.js';

const dockExpansion = 72;
const snapDistance = 24;

function getDockMetrics() {
  const narrow = window.innerWidth < MIN_SEARCH_BAR_WIDTH + 144;
  const inset = narrow ? 12 : 72;
  return { top: narrow ? 72 : 12, maxWidth: Math.max(1, window.innerWidth - 2 * inset) };
}

export function getSearchBarBounds() {
  if (!searchBar.docked) return searchBar;
  const { top, maxWidth } = getDockMetrics();
  const width = Math.min(searchBar.width + dockExpansion, maxWidth);
  return { left: Math.round((window.innerWidth - width) / 2), top, width, height: searchBar.height };
}

export function getSearchBarMinWidth() {
  return searchBar.docked ? Math.min(MIN_SEARCH_BAR_WIDTH + dockExpansion, getDockMetrics().maxWidth) : MIN_SEARCH_BAR_WIDTH;
}

export function updateSearchBarPosition(left, top) {
  searchBar.docked = top <= getDockMetrics().top + snapDistance;
  if (!searchBar.docked) Object.assign(searchBar, { left, top });
  saveSearchBar();
  notifyStateChanged();
}

export function updateSearchBarSize(width, height, left, top) {
  if (searchBar.docked) {
    const fittedWidth = Math.min(width, getDockMetrics().maxWidth);
    if (fittedWidth !== getSearchBarBounds().width) {
      searchBar.width = Math.max(MIN_SEARCH_BAR_WIDTH, fittedWidth - dockExpansion);
    }
    searchBar.height = height;
  } else {
    Object.assign(searchBar, { width, height, left, top });
  }
  saveSearchBar();
  notifyStateChanged();
}
