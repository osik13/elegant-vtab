import { groups, notes, notifyStateChanged, searchBar } from './state.js';
import { updateGroupPositionSilent } from './groupManager.js';
import { moveBookmark, reorderBookmark, cleanupEmptyGroup } from './bookmarkManager.js';
import { addGroup } from './groupManager.js';
import { updateSearchBarPositionSilent } from './searchBarManager.js';

let dragState = {
  active: false,
  type: null,
  groupId: null,
  bookmarkId: null,
  startX: 0, startY: 0,
  originalLeft: 0, originalTop: 0,
  clone: null,
  sourceElement: null
};

let reorderState = {
  active: false,
  groupId: null,
  bookmarkId: null,
  clone: null,
  element: null
};

export function startDragGroup(e, groupId, groupElement) {
  if (dragState.active) return;
  const group = groups.find(g => g.id === groupId);
  if (!group || group.locked) return;
  dragState.active = true;
  dragState.type = 'group';
  dragState.groupId = groupId;
  dragState.startX = e.clientX;
  dragState.startY = e.clientY;
  dragState.originalLeft = group.left;
  dragState.originalTop = group.top;
  dragState.sourceElement = groupElement;
  groupElement.classList.add('dragging');
  groupElement.style.transition = 'none';
  document.body.style.cursor = 'grabbing';
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd);
}

function onDragMove(e) {
  if (!dragState.active) return;
  if (dragState.type === 'group') {
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const newLeft = dragState.originalLeft + dx;
    const newTop = dragState.originalTop + dy;
    updateGroupPositionSilent(dragState.groupId, newLeft, newTop);
    if (dragState.sourceElement) {
      const group = groups.find(g => g.id === dragState.groupId);
      if (group) {
        dragState.sourceElement.style.left = group.left + 'px';
        dragState.sourceElement.style.top = group.top + 'px';
      }
    }
    window.addParticleTrail?.(e.clientX, e.clientY);
  }
}

function onDragEnd(e) {
  if (!dragState.active) return;
  if (dragState.type === 'group') {
    if (dragState.sourceElement) {
      dragState.sourceElement.classList.remove('dragging');
      dragState.sourceElement.style.transition = '';
    }
    notifyStateChanged();
  }
  dragState.active = false;
  document.body.style.cursor = '';
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', onDragEnd);
}

export function startDragBookmark(e, bookmarkElement, groupId, bookmarkId) {
  if (dragState.active || reorderState.active) return;
  const group = groups.find(g => g.id === groupId);
  const bookmark = group?.bookmarks.find(b => b.id === bookmarkId);
  if (!bookmark) return;
  
  dragState.active = true;
  dragState.type = 'bookmark';
  dragState.groupId = groupId;
  dragState.bookmarkId = bookmarkId;
  dragState.sourceElement = bookmarkElement;
  
  dragState.clone = document.createElement('div');
  dragState.clone.className = 'drag-clone';
  dragState.clone.innerHTML = `<img src="${bookmark.favicon}"> <span>${bookmark.name}</span>`;
  dragState.clone.style.position = 'fixed';
  dragState.clone.style.left = e.clientX + 'px';
  dragState.clone.style.top = e.clientY + 'px';
  document.body.appendChild(dragState.clone);
  
  bookmarkElement.classList.add('dragging-source');
  
  window.addEventListener('mousemove', onBookmarkDragMove);
  window.addEventListener('mouseup', onBookmarkDragEnd);
}

function onBookmarkDragMove(e) {
  if (!dragState.active || dragState.type !== 'bookmark') return;
  if (dragState.clone) {
    dragState.clone.style.left = e.clientX + 'px';
    dragState.clone.style.top = e.clientY + 'px';
  }
  const elemUnderCursor = document.elementsFromPoint(e.clientX, e.clientY);
  let targetGroupEl = null;
  let targetBookmarkEl = null;
  for (let el of elemUnderCursor) {
    if (el.classList?.contains('group') && !el.classList.contains('todo-group')) targetGroupEl = el;
    if (el.classList?.contains('bookmark-item')) targetBookmarkEl = el;
  }
  document.querySelectorAll('.group').forEach(g => g.classList.remove('drop-target'));
  document.querySelectorAll('.bookmark-item').forEach(b => b.classList.remove('dragging-over'));
  if (targetGroupEl) targetGroupEl.classList.add('drop-target');
  if (targetBookmarkEl) targetBookmarkEl.classList.add('dragging-over');
  window.addParticleTrail?.(e.clientX, e.clientY);
}

function onBookmarkDragEnd(e) {
  if (!dragState.active || dragState.type !== 'bookmark') return;
  const elemUnderCursor = document.elementsFromPoint(e.clientX, e.clientY);
  let targetGroupEl = null;
  let targetBookmarkEl = null;
  for (let el of elemUnderCursor) {
    if (el.classList?.contains('group') && !el.classList.contains('todo-group')) targetGroupEl = el;
    if (el.classList?.contains('bookmark-item')) targetBookmarkEl = el;
  }
  const sourceGroup = groups.find(g => g.id === dragState.groupId);
  const bookmark = sourceGroup?.bookmarks.find(b => b.id === dragState.bookmarkId);
  if (bookmark) {
    if (targetGroupEl) {
      const targetGroupId = parseInt(targetGroupEl.getAttribute('data-group-id'));
      const targetBookmarkId = targetBookmarkEl ? parseInt(targetBookmarkEl.getAttribute('data-bookmark-id')) : null;
      moveBookmark(dragState.groupId, dragState.bookmarkId, targetGroupId, targetBookmarkId);
      window.addParticleBurst?.(e.clientX, e.clientY, 12);
    } else if (!targetGroupEl && e.clientY > 50) {
      const newGroupId = addGroup(bookmark.name, e.clientX - 130, e.clientY - 60, 260, 140);
      moveBookmark(dragState.groupId, dragState.bookmarkId, newGroupId);
      window.addParticleBurst?.(e.clientX, e.clientY, 10);
    }
  }
  if (dragState.clone) dragState.clone.remove();
  document.querySelectorAll('.group').forEach(g => g.classList.remove('drop-target'));
  document.querySelectorAll('.bookmark-item').forEach(b => b.classList.remove('dragging-over'));
  if (sourceGroup && sourceGroup.bookmarks.length === 0 && sourceGroup.wasEverNonEmpty) {
    cleanupEmptyGroup(sourceGroup.id);
  }
  if (dragState.sourceElement) {
    dragState.sourceElement.classList.remove('dragging-source');
  }
  dragState.active = false;
  window.removeEventListener('mousemove', onBookmarkDragMove);
  window.removeEventListener('mouseup', onBookmarkDragEnd);
}

export function startReorderBookmark(e, bookmarkElement, groupId, bookmarkId) {
  if (reorderState.active || dragState.active) return;
  e.preventDefault();
  e.stopPropagation();
  
  const group = groups.find(g => g.id === groupId);
  const bookmark = group?.bookmarks.find(b => b.id === bookmarkId);
  if (!bookmark) return;
  
  reorderState.active = true;
  reorderState.groupId = groupId;
  reorderState.bookmarkId = bookmarkId;
  reorderState.element = bookmarkElement;
  
  reorderState.clone = document.createElement('div');
  reorderState.clone.className = 'drag-clone';
  reorderState.clone.innerHTML = `<img src="${bookmark.favicon}"> <span>${bookmark.name}</span>`;
  reorderState.clone.style.position = 'fixed';
  reorderState.clone.style.left = e.clientX + 'px';
  reorderState.clone.style.top = e.clientY + 'px';
  document.body.appendChild(reorderState.clone);
  
  bookmarkElement.style.opacity = '0.4';
  window.addEventListener('mousemove', onReorderMove);
  window.addEventListener('mouseup', onReorderEnd);
}

function onReorderMove(e) {
  if (!reorderState.active) return;
  if (reorderState.clone) {
    reorderState.clone.style.left = e.clientX + 'px';
    reorderState.clone.style.top = e.clientY + 'px';
  }
  const elemUnderCursor = document.elementsFromPoint(e.clientX, e.clientY);
  let targetBookmark = null;
  for (let el of elemUnderCursor) {
    if (el.classList?.contains('bookmark-item') && el !== reorderState.element) {
      targetBookmark = el;
      break;
    }
  }
  document.querySelectorAll('.bookmark-item').forEach(b => b.classList.remove('drag-over-reorder'));
  if (targetBookmark) targetBookmark.classList.add('drag-over-reorder');
}

function onReorderEnd(e) {
  if (!reorderState.active) return;
  const elemUnderCursor = document.elementsFromPoint(e.clientX, e.clientY);
  let targetBookmarkEl = null;
  for (let el of elemUnderCursor) {
    if (el.classList?.contains('bookmark-item') && el !== reorderState.element) {
      targetBookmarkEl = el;
      break;
    }
  }
  if (targetBookmarkEl) {
    const targetId = parseInt(targetBookmarkEl.getAttribute('data-bookmark-id'));
    reorderBookmark(reorderState.groupId, reorderState.bookmarkId, targetId);
  }
  if (reorderState.clone) reorderState.clone.remove();
  if (reorderState.element) {
    reorderState.element.style.opacity = '';
  }
  document.querySelectorAll('.bookmark-item').forEach(b => b.classList.remove('drag-over-reorder'));
  reorderState.active = false;
  window.removeEventListener('mousemove', onReorderMove);
  window.removeEventListener('mouseup', onReorderEnd);
}

// Перетаскивание заметки
export function startDragNote(e, noteId, noteElement) {
  if (dragState.active) return;
  const note = notes.find(n => n.id === noteId);
  if (!note || note.locked) return;
  dragState.active = true;
  dragState.type = 'note';
  dragState.groupId = noteId; // переиспользуем поле groupId
  dragState.startX = e.clientX;
  dragState.startY = e.clientY;
  dragState.originalLeft = note.left;
  dragState.originalTop = note.top;
  dragState.sourceElement = noteElement;
  noteElement.classList.add('dragging');
  noteElement.style.transition = 'none';
  document.body.style.cursor = 'grabbing';
  window.addEventListener('mousemove', onNoteDragMove);
  window.addEventListener('mouseup', onNoteDragEnd);
}

function onNoteDragMove(e) {
  if (!dragState.active || dragState.type !== 'note') return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  const newLeft = dragState.originalLeft + dx;
  const newTop = dragState.originalTop + dy;
  import('./noteManager.js').then(m => m.updateNotePositionSilent(dragState.groupId, newLeft, newTop));
  if (dragState.sourceElement) {
    const note = notes.find(n => n.id === dragState.groupId);
    if (note) {
      dragState.sourceElement.style.left = note.left + 'px';
      dragState.sourceElement.style.top = note.top + 'px';
    }
  }
  window.addParticleTrail?.(e.clientX, e.clientY);
}

function onNoteDragEnd(e) {
  if (!dragState.active || dragState.type !== 'note') return;
  if (dragState.sourceElement) {
    dragState.sourceElement.classList.remove('dragging');
    dragState.sourceElement.style.transition = '';
  }
  notifyStateChanged();
  dragState.active = false;
  document.body.style.cursor = '';
  window.removeEventListener('mousemove', onNoteDragMove);
  window.removeEventListener('mouseup', onNoteDragEnd);
}

// Перетаскивание строки поиска
export function startDragSearchBar(e, searchBarElement) {
  if (dragState.active) return;
  dragState.active = true;
  dragState.type = 'searchBar';
  dragState.startX = e.clientX;
  dragState.startY = e.clientY;
  dragState.originalLeft = searchBar.left;
  dragState.originalTop = searchBar.top;
  dragState.sourceElement = searchBarElement;
  searchBarElement.classList.add('dragging');
  searchBarElement.style.transition = 'none';
  document.body.style.cursor = 'grabbing';
  window.addEventListener('mousemove', onSearchBarDragMove);
  window.addEventListener('mouseup', onSearchBarDragEnd);
}

function onSearchBarDragMove(e) {
  if (!dragState.active || dragState.type !== 'searchBar') return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  const newLeft = dragState.originalLeft + dx;
  const newTop = dragState.originalTop + dy;
  updateSearchBarPositionSilent(newLeft, newTop);
  if (dragState.sourceElement) {
    dragState.sourceElement.style.left = searchBar.left + 'px';
    dragState.sourceElement.style.top = searchBar.top + 'px';
  }
  window.addParticleTrail?.(e.clientX, e.clientY);
}

function onSearchBarDragEnd(e) {
  if (!dragState.active || dragState.type !== 'searchBar') return;
  if (dragState.sourceElement) {
    dragState.sourceElement.classList.remove('dragging');
    dragState.sourceElement.style.transition = '';
  }
  notifyStateChanged();
  dragState.active = false;
  document.body.style.cursor = '';
  window.removeEventListener('mousemove', onSearchBarDragMove);
  window.removeEventListener('mouseup', onSearchBarDragEnd);
}