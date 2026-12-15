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
    bookmarks: [],
    wasEverNonEmpty: false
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

// Обычное обновление позиции (с уведомлением)
export function updateGroupPosition(groupId, left, top) {
  const group = groups.find(g => g.id === groupId);
  if (group) {
    group.left = Math.min(Math.max(0, left), window.innerWidth - MIN_GROUP_WIDTH);
    group.top = Math.min(Math.max(0, top), window.innerHeight - 80);
    saveGroups();
    notifyStateChanged();
  }
}

// Тихая версия для перетаскивания (без ререндера) – ТОЛЬКО ОДИН РАЗ!
export function updateGroupPositionSilent(groupId, left, top) {
  const group = groups.find(g => g.id === groupId);
  if (group) {
    group.left = Math.min(Math.max(0, left), window.innerWidth - MIN_GROUP_WIDTH);
    group.top = Math.min(Math.max(0, top), window.innerHeight - 80);
    saveGroups();
    // notifyStateChanged НЕ вызываем – избегаем мерцания
  }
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