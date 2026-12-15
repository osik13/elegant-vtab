import { groups, todoGroup, updateGroups, updateTodoGroup, updateNextIds, notifyStateChanged, getNextGroupId, getNextBookmarkId, getNextTaskId } from './state.js';
import { saveGroups, saveTodo } from './storage.js';

let historyStack = [];
let historyIndex = -1;

export function pushToHistory() {
  const state = JSON.parse(JSON.stringify({
    groups,
    nextGroupId: getNextGroupId(),
    nextBookmarkId: getNextBookmarkId(),
    todoGroup,
    nextTaskId: getNextTaskId()
  }));
  if (historyIndex < historyStack.length - 1) {
    historyStack = historyStack.slice(0, historyIndex + 1);
  }
  historyStack.push(state);
  historyIndex = historyStack.length - 1;
  if (historyStack.length > 30) {
    historyStack.shift();
    historyIndex--;
  }
}

export function undo() {
  if (historyIndex <= 0) return;
  historyIndex--;
  const state = historyStack[historyIndex];
  updateGroups(JSON.parse(JSON.stringify(state.groups)));
  updateTodoGroup(JSON.parse(JSON.stringify(state.todoGroup)));
  updateNextIds(state.nextGroupId, state.nextBookmarkId, state.nextTaskId);
  saveGroups();
  saveTodo();
  notifyStateChanged();
}

export function initUndo() {
  pushToHistory();
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'z') {
      e.preventDefault();
      undo();
    }
  });
}