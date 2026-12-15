import {
  MIN_GROUP_HEIGHT, MIN_GROUP_WIDTH, MIN_NOTE_HEIGHT, MIN_NOTE_WIDTH,
  MIN_SEARCH_BAR_HEIGHT, MIN_TODO_HEIGHT, MIN_TODO_WIDTH
} from './constants.js';
import { scheduleContentFit } from './contentFit.js';
import { groups, notes, todoGroup } from './state.js';
import { updateGroupSize } from './groupManager.js';
import { updateTodoSize } from './todoManager.js';
import { updateNoteSize } from './noteManager.js';
import { getSearchBarBounds, getSearchBarMinWidth, updateSearchBarSize } from './searchBarManager.js';

let resizing = false;

function startResize(event, object, element, edge, minWidth, minHeight, save) {
  if (event.button !== 0 || resizing || !object || !element) return;
  event.preventDefault();
  resizing = true;
  const { clientX, clientY } = event;
  const start = { left: object.left, top: object.top, width: object.width, height: element.offsetHeight };
  const horizontal = edge.includes('e') || edge.includes('w');
  const vertical = edge.includes('n') || edge.includes('s');
  element.classList.add('content-resizing');

  function preview(event) {
    const dx = event.clientX - clientX;
    const dy = event.clientY - clientY;
    const width = horizontal && dx
      ? Math.max(minWidth, start.width + (edge.includes('w') ? -dx : dx))
      : start.width;
    const height = vertical && dy
      ? Math.max(minHeight, start.height + (edge.includes('n') ? -dy : dy))
      : start.height;
    const left = edge.includes('w') ? start.left + start.width - width : start.left;
    const top = edge.includes('n') ? start.top + start.height - height : start.top;
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.width = `${width}px`;
    if (vertical) {
      element.style.removeProperty('--fitted-height');
      element.style.height = `${height}px`;
    }
    return { width, height, left, top };
  }

  function finish() {
    resizing = false;
    element.classList.remove('content-resizing');
    window.removeEventListener('mousemove', preview);
    window.removeEventListener('mouseup', release);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', onKeyDown);
    scheduleContentFit();
  }

  function cancel() {
    finish();
    element.style.left = `${object.left}px`;
    element.style.top = `${object.top}px`;
    element.style.width = `${object.width}px`;
    element.style.height = `${object.height}px`;
  }

  function release(event) {
    if (event.button !== 0) return;
    const { width, height, left, top } = preview(event);
    const heightChanged = height !== start.height;
    if (width === start.width && !heightChanged) {
      cancel();
      return;
    }
    finish();
    save(width, heightChanged ? height : object.height, left, top, heightChanged);
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') cancel();
  }

  window.addEventListener('mousemove', preview);
  window.addEventListener('mouseup', release);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', onKeyDown);
}

export function startResizeGroup(event, id, element, edge) {
  startResize(event, groups.find(group => group.id === id), element, edge, MIN_GROUP_WIDTH, MIN_GROUP_HEIGHT,
    (width, height, left, top) => updateGroupSize(id, width, height, left, top));
}

export function startResizeNote(event, id, element, edge) {
  startResize(event, notes.find(note => note.id === id), element, edge, MIN_NOTE_WIDTH, MIN_NOTE_HEIGHT,
    (width, height, left, top, heightChanged) => updateNoteSize(id, width, height, left, top, heightChanged));
}

export function startResizeSearchBar(event, element, edge) {
  startResize(event, getSearchBarBounds(), element, edge, getSearchBarMinWidth(), MIN_SEARCH_BAR_HEIGHT, updateSearchBarSize);
}

export function startResizeTodo(event, edge) {
  const element = document.getElementById('todoGroup');
  startResize(event, todoGroup, element, edge, MIN_TODO_WIDTH, MIN_TODO_HEIGHT, updateTodoSize);
}
