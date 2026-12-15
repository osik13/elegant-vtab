import { DEFAULT_OPACITY, DEFAULT_THEME } from './constants.js';
import { settings } from './state.js';
import { saveNotes, saveSettings } from './storage.js';
import { cancelPendingNoteSave } from './noteManager.js';
import { cancelPendingWidgetSave, saveWidgets } from './widgets.js';
import { BACKUP_VERSION, captureWorkspace, parseBackup, saveImportedBackup } from './backup.js';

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
  importFileInput.addEventListener('change', async () => {
    const file = importFileInput.files[0];
    importFileInput.value = '';
    if (!file || importBtn.disabled) return;
    importBtn.disabled = true;
    try {
      const backup = parseBackup(await file.text());
      if (backup.full && !confirm('Восстановить рабочее пространство из копии? Текущие группы, заметки, виджеты и настройки будут заменены.')) return;
      const hadNoteSave = cancelPendingNoteSave();
      const hadWidgetSave = cancelPendingWidgetSave();
      try {
        await saveImportedBackup(backup);
      } catch (error) {
        if (hadNoteSave) saveNotes();
        if (hadWidgetSave) saveWidgets();
        throw error;
      }
    } catch (error) {
      alert(`Ошибка импорта. ${error.message}`);
    } finally {
      importBtn.disabled = false;
    }
  });
}

function exportData() {
  const exportedAt = new Date().toISOString();
  const backup = { version: BACKUP_VERSION, exportedAt, ...captureWorkspace() };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `newtab_backup_${exportedAt.slice(0, 19).replaceAll(':', '-')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
