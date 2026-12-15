import { scheduleContentFit } from './contentFit.js';
import { groups, notes, notifyStateChanged, subscribe } from './state.js';
import { saveGroups, saveNotes } from './storage.js';
import { getWidgets, saveWidgets } from './widgets.js';

let menu;

function closeMenu() {
  if (menu) menu.hidden = true;
}

function showMenu(event, element, group) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Настроить размытие группы';
  button.addEventListener('click', () => {
    closeMenu();
    const value = prompt('Сила размытия фона группы в px (0–32):', String(group.blur ?? 16));
    if (value === null) return;
    const blur = Math.max(0, Math.min(32, Number(value)));
    if (!Number.isFinite(blur)) {
      alert('Введите число от 0 до 32');
      return;
    }
    group.blur = blur;
    element.style.setProperty('--group-blur', `${blur}px`);
    saveGroups();
  });
  menu.replaceChildren(button);
  menu.hidden = false;
  menu.style.left = `${Math.max(8, Math.min(event.clientX, innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(event.clientY, innerHeight - menu.offsetHeight - 8))}px`;
}

function initRestoreHidden() {
  const button = document.getElementById('restoreHiddenBtn');
  const refresh = () => {
    button.hidden = ![...groups, ...notes, ...getWidgets()].some(item => item.hidden);
  };
  button.addEventListener('click', () => {
    for (const [items, save] of [[groups, saveGroups], [notes, saveNotes], [getWidgets(), saveWidgets]]) {
      const hidden = items.filter(item => item.hidden);
      if (!hidden.length) continue;
      for (const item of hidden) item.hidden = false;
      save();
    }
    for (const widget of document.querySelectorAll('.widget[hidden]')) widget.hidden = false;
    notifyStateChanged();
    scheduleContentFit();
  });
  subscribe(refresh);
  refresh();
}

export function initContextMenu() {
  menu = document.createElement('div');
  menu.className = 'object-context-menu';
  menu.hidden = true;
  document.body.append(menu);
  document.addEventListener('click', event => { if (!menu.contains(event.target)) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  document.addEventListener('contextmenu', event => {
    const element = event.target.closest('.group-header')?.closest('.group[data-group-id]');
    const group = element && groups.find(item => item.id === Number(element.dataset.groupId));
    if (!group) {
      closeMenu();
      return;
    }
    event.preventDefault();
    showMenu(event, element, group);
  });
  initRestoreHidden();
}
