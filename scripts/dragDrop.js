import { groups, notes, notifyStateChanged, searchBar } from './state.js';
import { addGroup, getGroupDragPosition, updateGroupPosition } from './groupManager.js';
import { moveBookmark } from './bookmarkManager.js';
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

let dropTarget = null;

export function startDragGroup(e, groupId, groupElement) {
  if (e.button !== 0 || dragState.active) return;
  const group = groups.find(g => g.id === groupId);
  if (!group || group.locked) return;
  dragState.active = true;
  dragState.type = 'group';
  dragState.groupId = groupId;
  dragState.sourceElement = groupElement;
  const { clientX, clientY } = e;
  const { left, top } = group;
  let position = { left, top };
  groupElement.classList.add('dragging');
  document.body.style.cursor = 'grabbing';

  const move = event => {
    position = getGroupDragPosition(left + event.clientX - clientX, top + event.clientY - clientY);
    groupElement.style.left = `${position.left}px`;
    groupElement.style.top = `${position.top}px`;
    window.addParticleTrail?.(event.clientX, event.clientY);
  };
  const finish = commit => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', release);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', onKeyDown);
    groupElement.classList.remove('dragging');
    document.body.style.cursor = '';
    dragState.active = false;
    if (commit) {
      updateGroupPosition(groupId, position.left, position.top);
    } else {
      groupElement.style.left = `${left}px`;
      groupElement.style.top = `${top}px`;
    }
  };
  const release = event => {
    if (event.button !== 0) return;
    if (event.clientX !== clientX || event.clientY !== clientY) move(event);
    else position = { left, top };
    if (position.left === left && position.top === top) finish(false);
    else finish(true);
  };
  const cancel = () => finish(false);
  const onKeyDown = event => {
    if (event.key === 'Escape') cancel();
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', release);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', onKeyDown);
}

export function startDragBookmark(e, bookmarkElement, groupId, bookmarkId) {
  if (dragState.active) return;
  const clone = document.createElement('div');
  clone.className = 'drag-clone';
  clone.setAttribute('aria-hidden', 'true');
  clone.append(
    bookmarkElement.querySelector('.bookmark-favicon').cloneNode(),
    bookmarkElement.querySelector('.bookmark-name').cloneNode(true)
  );
  document.body.append(clone);
  dragState.active = true;
  dragState.type = 'bookmark';
  dragState.groupId = groupId;
  dragState.bookmarkId = bookmarkId;
  dragState.sourceElement = bookmarkElement;
  dragState.clone = clone;
  bookmarkElement.classList.add('dragging-source');
  window.addEventListener('mousemove', onBookmarkDragMove);
  window.addEventListener('mouseup', onBookmarkDragEnd);
  window.addEventListener('blur', clearBookmarkDrag);
  window.addEventListener('keydown', cancelBookmarkOnEscape);
  onBookmarkDragMove(e);
}

function findDropTarget(e) {
  const element = document.elementFromPoint(e.clientX, e.clientY);
  const group = element?.closest('.group[data-group-id]');
  const item = element?.closest('.bookmark-item');
  const row = group && item && item !== dragState.sourceElement ? item : null;
  const bounds = row?.getBoundingClientRect();
  return {
    group,
    row,
    onSource: item === dragState.sourceElement,
    after: bounds && e.clientY >= bounds.top + bounds.height / 2,
    free: element?.id === 'workspace' && e.clientY > 50
  };
}

function clearDropHighlight() {
  dropTarget?.group?.classList.remove('drop-target');
  dropTarget?.row?.classList.remove('drop-before', 'drop-after');
}

function onBookmarkDragMove(e) {
  dragState.clone.style.left = `${e.clientX}px`;
  dragState.clone.style.top = `${e.clientY}px`;
  clearDropHighlight();
  dropTarget = findDropTarget(e);
  dropTarget.group?.classList.add('drop-target');
  dropTarget.row?.classList.add(dropTarget.after ? 'drop-after' : 'drop-before');
  window.addParticleTrail?.(e.clientX, e.clientY);
}

function clearBookmarkDrag() {
  clearDropHighlight();
  dropTarget = null;
  dragState.clone.remove();
  dragState.clone = null;
  dragState.sourceElement.classList.remove('dragging-source');
  dragState.active = false;
  window.removeEventListener('mousemove', onBookmarkDragMove);
  window.removeEventListener('mouseup', onBookmarkDragEnd);
  window.removeEventListener('blur', clearBookmarkDrag);
  window.removeEventListener('keydown', cancelBookmarkOnEscape);
}

function cancelBookmarkOnEscape(e) {
  if (e.key === 'Escape') clearBookmarkDrag();
}

function onBookmarkDragEnd(e) {
  if (e.button !== 0) return;
  const { group, row, after, free, onSource } = findDropTarget(e);
  const { groupId, bookmarkId } = dragState;
  clearBookmarkDrag();
  if (onSource) return;

  if (group) {
    const next = after ? row.nextElementSibling : row;
    const insertBeforeId = next ? Number(next.dataset.bookmarkId) : null;
    if (moveBookmark(groupId, bookmarkId, Number(group.dataset.groupId), insertBeforeId)) {
      window.addParticleBurst?.(e.clientX, e.clientY, 12);
    }
  } else if (free) {
    const source = groups.find(item => item.id === groupId);
    const bookmark = source?.bookmarks.find(item => item.id === bookmarkId);
    if (bookmark) {
      const { left, top } = getGroupDragPosition(e.clientX - 130, e.clientY - 60);
      const newGroupId = addGroup(bookmark.name, left, top, 260, 140);
      moveBookmark(groupId, bookmarkId, newGroupId);
      window.addParticleBurst?.(e.clientX, e.clientY, 10);
    }
  }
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