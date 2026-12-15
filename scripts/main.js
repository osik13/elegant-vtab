import { loadAllData } from './storage.js';
import { initParticles } from './particles.js';
import { applyObjectOpacity, applyTheme, initSettings } from './settings.js';
import { initSearch } from './search.js';
import { initUndo } from './undo.js';
import { subscribe } from './state.js';
import { renderAllGroups, renderAllNotes, attachGlobalEventHandlers, renderSearchBar } from './ui.js';
import { initModals } from './modals.js';
import { cancelPendingWidgetSave, initWidgets } from './widgets.js';
import { initContextMenu } from './contextMenu.js';
import { initBackgrounds } from './backgrounds.js';
import { scheduleContentFit } from './contentFit.js';
import { STORAGE_KEYS } from './constants.js';
import { cancelPendingNoteSave } from './noteManager.js';

function fullRender() {
  applyTheme();
  renderAllGroups();
  renderAllNotes();
  renderSearchBar();
  applyObjectOpacity();
  scheduleContentFit();
}

function initParallax() {
  const bg = document.getElementById('dynamicBg');
  document.addEventListener('mousemove', (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 20;
    const y = (e.clientY / window.innerHeight - 0.5) * 20;
    bg.style.transform = `translate(${x}px, ${y}px)`;
  });
}

async function init() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[STORAGE_KEYS.BACKUP_IMPORT]) return;
    cancelPendingNoteSave();
    cancelPendingWidgetSave();
    window.location.reload();
  });
  const hasSavedWorkspace = await loadAllData();
  initParticles();
  initSearch();
  initSettings();
  initUndo();
  initParallax();
  initModals();
  await initWidgets();
  initContextMenu();
  await initBackgrounds();
  fullRender();
  attachGlobalEventHandlers();
  window.addEventListener('resize', () => {
    renderSearchBar();
    scheduleContentFit();
  });
  subscribe(() => fullRender());

  if (!hasSavedWorkspace) {
    const { addGroup } = await import('./groupManager.js');
    const { addBookmarks } = await import('./bookmarkManager.js');
    const group1 = addGroup('Соцсети', 100, 100, 260, 200);
    addBookmarks(group1, ['VK | https://vk.com', 'Telegram | https://web.telegram.org', 'YouTube | https://youtube.com']);
    const group2 = addGroup('Работа', 420, 100, 260, 160);
    addBookmarks(group2, ['GitHub | https://github.com', 'Figma | https://figma.com']);
  }
  document.getElementById('exportDataBtn').disabled = false;
  document.getElementById('importDataBtn').disabled = false;
}

init();