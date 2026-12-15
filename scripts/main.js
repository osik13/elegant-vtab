import { loadAllData } from './storage.js';
import { initParticles } from './particles.js';
import { initSettings } from './settings.js';
import { initSearch } from './search.js';
import { initUndo } from './undo.js';
import { groups, settings, subscribe } from './state.js';
import { renderAllGroups, renderAllNotes, attachGlobalEventHandlers, renderSearchBar } from './ui.js';
import { initModals } from './modals.js';
import { initWidgets } from './widgets.js';
import { initContextMenu } from './contextMenu.js';
import { initBackgrounds } from './backgrounds.js';

function fullRender() {
  renderAllGroups();
  renderAllNotes();
  renderSearchBar();
  applyGlobalOpacity();
}

function applyGlobalOpacity() {
  // Применяем прозрачность ко всем объектам: группы, заметки, строка поиска (если есть)
  const elements = document.querySelectorAll('.group, .note, .search-bar-widget, .widget');
  elements.forEach(el => {
    el.style.setProperty('--object-opacity', String(settings.globalOpacity));
    if (!el.classList.contains('widget')) {
      el.style.backgroundColor = `rgba(28,28,30, ${settings.globalOpacity})`;
    }
  });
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
  await loadAllData();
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
  subscribe(() => fullRender());

  if (groups.length === 0) {
    const { addGroup } = await import('./groupManager.js');
    const { addBookmarks } = await import('./bookmarkManager.js');
    const group1 = addGroup('Соцсети', 100, 100, 260, 200);
    addBookmarks(group1, ['VK | https://vk.com', 'Telegram | https://web.telegram.org', 'YouTube | https://youtube.com']);
    const group2 = addGroup('Работа', 420, 100, 260, 160);
    addBookmarks(group2, ['GitHub | https://github.com', 'Figma | https://figma.com']);
  }
}

init();