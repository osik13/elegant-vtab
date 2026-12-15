import { DEFAULT_OPACITY, DEFAULT_THEME } from './constants.js';
import { 
  settings, updateSettings, notifyStateChanged, 
  groups, todoGroup, notes, searchBar,
  getNextGroupId, setNextGroupId,
  getNextBookmarkId, setNextBookmarkId,
  getNextTaskId, setNextTaskId,
  getNextNoteId, setNextNoteId
} from './state.js';
import { saveSettings, saveGroups, saveTodo, saveNotes } from './storage.js';
import { getWidgets } from './widgets.js';
import { getBackgroundSettings } from './backgrounds.js';

export function applyTheme() {
  if (settings.theme === 'warm-light') settings.theme = 'midnight';
  document.documentElement.dataset.theme = settings.theme === 'midnight' ? settings.theme : DEFAULT_THEME;
}

export function applyObjectOpacity() {
  const opacity = Number(settings.globalOpacity ?? DEFAULT_OPACITY);
  const value = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : DEFAULT_OPACITY;
  document.documentElement.style.setProperty('--object-opacity', String(value));
  const transparency = Math.round((1 - value) * 1000) / 10;
  document.getElementById('opacitySlider').value = String(transparency);
  document.getElementById('opacityValue').value = `${transparency}%`;
}

export function initSettings() {
  const settingsToggle = document.getElementById('settingsToggleBtn');
  const settingsPanel = document.getElementById('settingsPanel');
  const closeSettings = document.getElementById('closeSettingsBtn');
  const opacitySlider = document.getElementById('opacitySlider');
  const exportBtn = document.getElementById('exportDataBtn');
  const importBtn = document.getElementById('importDataBtn');
  const importFileInput = document.getElementById('importFileInput');

  const themeSelect = document.getElementById('themeSelect');
  const applyThemeBtn = document.getElementById('applyThemeBtn');
  applyTheme();
  applyThemeBtn.addEventListener('click', () => {
    settings.theme = themeSelect.value;
    saveSettings();
    applyTheme();
  });

  settingsToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (settingsPanel.classList.toggle('active')) {
      themeSelect.value = document.documentElement.dataset.theme;
    }
  });
  closeSettings.addEventListener('click', () => {
    settingsPanel.classList.remove('active');
  });

  document.addEventListener('click', (e) => {
    if (!settingsPanel.contains(e.target) && !settingsToggle.contains(e.target)) {
      settingsPanel.classList.remove('active');
    }
  });

  applyObjectOpacity();
  opacitySlider.addEventListener('input', () => {
    settings.globalOpacity = 1 - Number(opacitySlider.value) / 100;
    applyObjectOpacity();
    saveSettings();
  });

  exportBtn.addEventListener('click', exportData);
  importBtn.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => importData(evt.target.result);
    reader.readAsText(file);
    importFileInput.value = '';
  });
}

function exportData() {
  const exportedAt = new Date().toISOString();
  const backup = {
    version: '2.2',
    exportedAt,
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
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `newtab_backup_${exportedAt.slice(0, 19).replaceAll(':', '-')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importData(jsonStr) {
  try {
    const imported = JSON.parse(jsonStr);
    if (imported.groups && Array.isArray(imported.groups)) {
      imported.groups.forEach(g => {
        const newId = getNextGroupId();
        setNextGroupId(newId + 1);
        const newGroup = {
          ...g,
          id: newId,
          bookmarks: g.bookmarks.map(b => {
            const newBmId = getNextBookmarkId();
            setNextBookmarkId(newBmId + 1);
            return { ...b, id: newBmId };
          })
        };
        groups.push(newGroup);
      });
    }
    if (imported.notes && Array.isArray(imported.notes)) {
      imported.notes.forEach(n => {
        const newId = getNextNoteId();
        setNextNoteId(newId + 1);
        const newNote = {
          ...n,
          id: newId
        };
        notes.push(newNote);
      });
    }
    if (imported.todoGroup && imported.todoGroup.tasks) {
      imported.todoGroup.tasks.forEach(task => {
        const newTaskId = getNextTaskId();
        setNextTaskId(newTaskId + 1);
        todoGroup.tasks.push({
          id: newTaskId,
          text: task.text,
          done: task.done || false
        });
      });
    }
    // Импортируем настройки, если есть
    if (imported.settings) {
      updateSettings(imported.settings);
    }
    // Обновляем счётчики, если импортированные значения больше текущих
    if (imported.nextGroupId && imported.nextGroupId > getNextGroupId()) {
      setNextGroupId(imported.nextGroupId);
    }
    if (imported.nextBookmarkId && imported.nextBookmarkId > getNextBookmarkId()) {
      setNextBookmarkId(imported.nextBookmarkId);
    }
    if (imported.nextNoteId && imported.nextNoteId > getNextNoteId()) {
      setNextNoteId(imported.nextNoteId);
    }
    if (imported.nextTaskId && imported.nextTaskId > getNextTaskId()) {
      setNextTaskId(imported.nextTaskId);
    }
    saveGroups();
    saveNotes();
    saveTodo();
    notifyStateChanged();
    alert("Данные успешно добавлены!");
  } catch(err) {
    alert("Ошибка при импорте: " + err.message);
  }
}