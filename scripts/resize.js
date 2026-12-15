import { scheduleContentFit } from './contentFit.js';
import { groups, notes, searchBar } from './state.js';
import { todoGroup } from './state.js';
import { updateGroupSize } from './groupManager.js';
import { updateTodoSize } from './todoManager.js';
import { updateNoteSize } from './noteManager.js';
import { updateSearchBarSize } from './searchBarManager.js';

let resizeState = {
  active: false,
  type: null,
  groupId: null,
  startX: 0, startY: 0,
  startWidth: 0, startHeight: 0,
  startLeft: 0, startTop: 0,
  edge: null,
  element: null
};

export function startResizeGroup(e, groupId, groupElement, edge) {
  e.preventDefault();
  const group = groups.find(g => g.id === groupId);
  if (!group || group.locked) return;
  resizeState.active = true;
  resizeState.type = 'group';
  resizeState.groupId = groupId;
  resizeState.edge = edge;
  resizeState.startX = e.clientX;
  resizeState.startY = e.clientY;
  resizeState.startWidth = group.width;
  resizeState.startHeight = edge === 'e' || edge === 'w' ? group.height : groupElement.offsetHeight;
  groupElement.classList.add('content-resizing');
  resizeState.startLeft = group.left;
  resizeState.startTop = group.top;
  resizeState.element = groupElement;
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

export function startResizeTodo(e, edge) {
  e.preventDefault();
  resizeState.active = true;
  resizeState.type = 'todo';
  resizeState.edge = edge;
  resizeState.startX = e.clientX;
  resizeState.startY = e.clientY;
  resizeState.startWidth = todoGroup.width;
  resizeState.startHeight = todoGroup.height;
  resizeState.startLeft = todoGroup.left;
  resizeState.startTop = todoGroup.top;
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

export function startResizeNote(e, noteId, noteElement, edge) {
  e.preventDefault();
  const note = notes.find(n => n.id === noteId);
  if (!note || note.locked) return;
  resizeState.active = true;
  resizeState.type = 'note';
  resizeState.groupId = noteId;
  resizeState.edge = edge;
  resizeState.startX = e.clientX;
  resizeState.startY = e.clientY;
  resizeState.startWidth = note.width;
  resizeState.startHeight = edge === 'e' || edge === 'w' ? note.height : noteElement.offsetHeight;
  noteElement.classList.add('content-resizing');
  resizeState.startLeft = note.left;
  resizeState.startTop = note.top;
  resizeState.element = noteElement;
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

export function startResizeSearchBar(e, searchBarElement, edge) {
  e.preventDefault();
  resizeState.active = true;
  resizeState.type = 'searchBar';
  resizeState.edge = edge;
  resizeState.startX = e.clientX;
  resizeState.startY = e.clientY;
  resizeState.startWidth = searchBar.width;
  resizeState.startHeight = searchBar.height;
  resizeState.startLeft = searchBar.left;
  resizeState.startTop = searchBar.top;
  resizeState.element = searchBarElement;
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

function onResizeMove(e) {
  if (!resizeState.active) return;
  let dx = e.clientX - resizeState.startX;
  let dy = e.clientY - resizeState.startY;
  let newWidth = resizeState.startWidth;
  let newHeight = resizeState.startHeight;
  let newLeft = resizeState.startLeft;
  let newTop = resizeState.startTop;
  const edge = resizeState.edge;
  if (edge.includes('n') || edge.includes('s')) resizeState.element?.style.removeProperty('--fitted-height');
  if (resizeState.type === 'searchBar') { newHeight = 40; dy = 0; }
  if (edge.includes('e')) newWidth = Math.max(resizeState.type === 'searchBar' ? 320 : 200, resizeState.startWidth + dx);
  if (edge.includes('w')) { newWidth = Math.max(resizeState.type === 'searchBar' ? 320 : 200, resizeState.startWidth - dx); newLeft = resizeState.startLeft + dx; }
  if (resizeState.type !== 'searchBar' && edge.includes('s')) newHeight = Math.max(120, resizeState.startHeight + dy);
  if (resizeState.type !== 'searchBar' && edge.includes('n')) { newHeight = Math.max(120, resizeState.startHeight - dy); newTop = resizeState.startTop + dy; }
  
  if (resizeState.type === 'group') {
    updateGroupSize(resizeState.groupId, newWidth, newHeight, newLeft, newTop);
    if (resizeState.element) {
      resizeState.element.style.width = newWidth + 'px';
      resizeState.element.style.height = newHeight + 'px';
      resizeState.element.style.left = newLeft + 'px';
      resizeState.element.style.top = newTop + 'px';
    }
  } else if (resizeState.type === 'todo') {
    updateTodoSize(newWidth, newHeight, newLeft, newTop);
    const todoEl = document.getElementById('todoGroup');
    if (todoEl) {
      todoEl.style.width = newWidth + 'px';
      todoEl.style.height = newHeight + 'px';
      todoEl.style.left = newLeft + 'px';
      todoEl.style.top = newTop + 'px';
    }
  } else if (resizeState.type === 'note') {
    updateNoteSize(resizeState.groupId, newWidth, newHeight, newLeft, newTop);
    if (resizeState.element) {
      resizeState.element.style.width = newWidth + 'px';
      resizeState.element.style.height = newHeight + 'px';
      resizeState.element.style.left = newLeft + 'px';
      resizeState.element.style.top = newTop + 'px';
    }
  } else if (resizeState.type === 'searchBar') {
    updateSearchBarSize(newWidth, newHeight, newLeft, newTop);
    if (resizeState.element) {
      resizeState.element.style.width = newWidth + 'px';
      resizeState.element.style.height = newHeight + 'px';
      resizeState.element.style.left = newLeft + 'px';
      resizeState.element.style.top = newTop + 'px';
    }
  }
}

function onResizeEnd() {
  resizeState.active = false;
  resizeState.element?.classList.remove('content-resizing');
  scheduleContentFit();
  window.removeEventListener('mousemove', onResizeMove);
  window.removeEventListener('mouseup', onResizeEnd);
}