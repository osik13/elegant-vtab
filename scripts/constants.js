export const DEFAULT_OPACITY = 0.85;
export const DEFAULT_THEME = 'glass';
export const MIN_GROUP_WIDTH = 200;
export const MIN_GROUP_HEIGHT = 120;
export const MIN_NOTE_WIDTH = 130;
export const MIN_NOTE_HEIGHT = 66;
export const MIN_TODO_WIDTH = 240;
export const MIN_TODO_HEIGHT = 200;
export const TODO_GROUP_ID = 'todo';

export const STORAGE_KEYS = {
  NEWTAB_DATA: 'newtabData',
  APP_SETTINGS: 'appSettings',
  TODO_GROUP: 'todoGroupData',
  NOTES_DATA: 'notesData',
  SEARCH_BAR: 'searchBarData',
  WIDGETS: 'elegantWidgets',
  BACKGROUND: 'elegantBackground',
  BACKUP_IMPORT: 'backupImport'
};

// Поисковые системы
export const SEARCH_ENGINES = {
  google: { name: 'Google', icon: 'icons/google.png', url: 'https://www.google.com/search?q=' },
  yandex: { name: 'Яндекс', icon: 'icons/yandex.ico', url: 'https://yandex.ru/search/?text=' },
  bing: { name: 'Bing', icon: 'icons/bing.png', url: 'https://www.bing.com/search?q=' },
  duckduckgo: { name: 'DuckDuckGo', icon: 'icons/duckduckgo.ico', url: 'https://duckduckgo.com/?q=' }
};

export const DEFAULT_SEARCH_ENGINE = 'google';
export const DEFAULT_SHOW_SEARCH_BAR = true;
export const SEARCH_BAR_HEIGHT = 36;
export const MIN_SEARCH_BAR_WIDTH = 220;
export const MIN_SEARCH_BAR_HEIGHT = 34;
