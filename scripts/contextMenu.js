import { scheduleContentFit } from './contentFit.js';
import { groups, notes, settings, notifyStateChanged, subscribe } from './state.js';
import { saveGroups, saveNotes, saveSettings } from './storage.js';
import { deleteGroup } from './groupManager.js';
import { deleteNote } from './noteManager.js';
import { deleteWidget, getWidgets, saveWidgets } from './widgets.js';

let menu;

function findContext(target) {
  const widget = target.closest('.widget');
  if (widget) {
    const id = widget.dataset.widgetId;
    return { element: widget, object: getWidgets().find(item => item.id === id), save: saveWidgets, remove: () => deleteWidget(id) };
  }
  const group = target.closest('.group-header')?.closest('.group[data-group-id]');
  if (group) {
    const id = Number(group.dataset.groupId);
    return { element: group, object: groups.find(item => item.id === id), save: saveGroups, remove: () => deleteGroup(id), canBlur: true };
  }
  const note = target.closest('.note-header')?.closest('.note');
  if (note) {
    const id = Number(note.dataset.noteId);
    return { element: note, object: notes.find(item => item.id === id), save: saveNotes, remove: () => deleteNote(id) };
  }
  const search = target.closest('.search-bar-drag-handle')?.closest('.search-bar-widget');
  if (search) {
    return { element: search, remove: () => {
      settings.showSearchBar = false;
      saveSettings();
      notifyStateChanged();
    } };
  }
  return null;
}

function closeMenu() {
  if (menu) menu.hidden = true;
}

function addAction(text, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', () => {
    closeMenu();
    action();
  });
  menu.append(button);
}

function showMenu(event, { element, object, save, remove, canBlur }) {
  menu.replaceChildren();
  if (canBlur && object) {
    addAction('Настроить размытие группы', () => {
      const value = prompt('Сила размытия фона группы в px (0–32):', String(object.blur ?? 16));
      if (value === null) return;
      const blur = Math.max(0, Math.min(32, Number(value)));
      if (!Number.isFinite(blur)) {
        alert('Введите число от 0 до 32');
        return;
      }
      object.blur = blur;
      element.style.setProperty('--group-blur', `${blur}px`);
      save();
    });
  }
  if (object) {
    addAction(object.locked ? 'Разблокировать перемещение' : 'Заблокировать перемещение', () => {
      object.locked = !object.locked;
      element.classList.toggle('is-locked', object.locked);
      element.dataset.locked = String(object.locked);
      save();
    });
  }
  addAction('Переместить на передний план', () => {
    element.style.zIndex = String(Date.now());
    element.parentElement.append(element);
  });
  addAction('Удалить', remove);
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
    const context = findContext(event.target);
    if (!context) {
      closeMenu();
      return;
    }
    event.preventDefault();
    showMenu(event, context);
  });
  initRestoreHidden();
}
