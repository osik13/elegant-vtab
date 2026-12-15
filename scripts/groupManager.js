import { findFreePosition } from './placement.js';
import { groups, incrementNextGroupId, setSelectedGroup, getSelectedGroupId, notifyStateChanged } from './state.js';
import { saveGroups } from './storage.js';
import { MIN_GROUP_WIDTH, MIN_GROUP_HEIGHT } from './constants.js';

export function addGroup(title = 'Новая группа', left = null, top = null, width = 260, height = 140) {
  if (left === null || top === null) ({ left, top } = findFreePosition(width, height));
  const newGroup = {
    id: incrementNextGroupId(),
    title,
    left,
    top,
    width,
    height,
    bookmarks: []
  };
  groups.push(newGroup);
  saveGroups();
  notifyStateChanged();
  return newGroup.id;
}

export function deleteGroup(groupId) {
  const index = groups.findIndex(g => g.id === groupId);
  if (index !== -1) {
    groups.splice(index, 1);
    if (getSelectedGroupId() === groupId) setSelectedGroup(null);
    saveGroups();
    notifyStateChanged();
    return true;
  }
  return false;
}

export function getGroupDragPosition(left, top) {
  return {
    left: Math.max(0, Math.min(left, window.innerWidth - MIN_GROUP_WIDTH)),
    top: Math.max(0, Math.min(top, window.innerHeight - 80))
  };
}

export function updateGroupPosition(groupId, left, top) {
  const group = groups.find(g => g.id === groupId);
  if (!group || (group.left === left && group.top === top)) return;
  Object.assign(group, getGroupDragPosition(left, top));
  saveGroups();
  notifyStateChanged();
}

export function updateGroupSize(groupId, width, height, left, top) {
  const group = groups.find(g => g.id === groupId);
  if (group) {
    group.width = Math.max(MIN_GROUP_WIDTH, width);
    group.height = Math.max(MIN_GROUP_HEIGHT, height);
    group.left = left;
    group.top = top;
    saveGroups();
    notifyStateChanged();
  }
}

export function updateGroupTitle(groupId, title) {
  const group = groups.find(g => g.id === groupId);
  if (group) {
    group.title = title;
    saveGroups();
    notifyStateChanged();
  }
}