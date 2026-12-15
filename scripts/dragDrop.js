import { getNoteDragPosition, updateNotePosition } from './noteManager.js';
import { groups, notes } from './state.js';
import { addGroup, getGroupDragPosition, updateGroupPosition } from './groupManager.js';
import { moveBookmark } from './bookmarkManager.js';
import { getSearchBarBounds, updateSearchBarPosition } from './searchBarManager.js';

let dragState = {
  active: false,
  groupId: null,
  bookmarkId: null,
  clone: null,
  sourceElement: null
};

let dropTarget = null;

export function startDragGroup(e, groupId, groupElement) {
  const group = groups.find(item => item.id === groupId);
  if (group) startObjectDrag(e, groupElement, group, (left, top) => updateGroupPosition(groupId, left, top), getGroupDragPosition);
}

export function startDragNote(e, noteId, noteElement) {
  const note = notes.find(item => item.id === noteId);
  if (note) startObjectDrag(e, noteElement, note, (left, top) => updateNotePosition(noteId, left, top), getNoteDragPosition);
}

export function startDragSearchBar(e, element) {
  startObjectDrag(e, element, getSearchBarBounds(), updateSearchBarPosition);
}

export function startObjectDrag(e, element, { left, top }, savePosition, clampPosition = (left, top) => ({ left, top })) {
  if (e.button !== 0 || dragState.active || e.target.closest('input, textarea, select')) return;
  e.preventDefault();
  dragState.active = true;
  const { clientX, clientY } = e;
  let position = { left, top };
  element.classList.add('dragging');
  document.body.style.cursor = 'grabbing';

  const move = event => {
    position = clampPosition(left + event.clientX - clientX, top + event.clientY - clientY);
    element.style.left = `${position.left}px`;
    element.style.top = `${position.top}px`;
    window.addParticleTrail?.(event.clientX, event.clientY);
  };
  const finish = commit => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', release);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', onKeyDown);
    element.classList.remove('dragging');
    document.body.style.cursor = '';
    dragState.active = false;
    if (commit) {
      element.parentElement.querySelector(':scope > .workspace-front')?.classList.remove('workspace-front');
      element.classList.add('workspace-front');
      savePosition(position.left, position.top);
    } else {
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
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
