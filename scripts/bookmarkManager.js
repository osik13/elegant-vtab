import { groups, incrementNextBookmarkId, notifyStateChanged } from './state.js';
import { saveGroups } from './storage.js';
import { getFaviconUrl, parseBookmarkLine } from './utils.js';
import { deleteGroup } from './groupManager.js';

export function addBookmarks(groupId, lines) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return 0;
  let added = 0;
  for (const line of lines) {
    const parsed = parseBookmarkLine(line);
    if (parsed) {
      const newBookmark = {
        id: incrementNextBookmarkId(),
        name: parsed.name,
        url: parsed.url,
        favicon: getFaviconUrl(parsed.url)
      };
      group.bookmarks.push(newBookmark);
      added++;
    }
  }
  if (added > 0) {
    group.wasEverNonEmpty = true;
    saveGroups();
    notifyStateChanged();
  }
  return added;
}

export function deleteBookmark(groupId, bookmarkId) {
  const group = groups.find(g => g.id === groupId);
  if (group) {
    const index = group.bookmarks.findIndex(b => b.id === bookmarkId);
    if (index !== -1) {
      group.bookmarks.splice(index, 1);
      saveGroups();
      notifyStateChanged();
      return true;
    }
  }
  return false;
}

export function updateBookmark(groupId, bookmarkId, name, url) {
  const group = groups.find(g => g.id === groupId);
  if (group) {
    const bookmark = group.bookmarks.find(b => b.id === bookmarkId);
    if (bookmark) {
      bookmark.name = name;
      bookmark.url = url;
      bookmark.favicon = getFaviconUrl(url);
      saveGroups();
      notifyStateChanged();
      return true;
    }
  }
  return false;
}

export function moveBookmark(sourceGroupId, bookmarkId, targetGroupId, insertBeforeBookmarkId = null) {
  const sourceGroup = groups.find(g => g.id === sourceGroupId);
  const targetGroup = groups.find(g => g.id === targetGroupId);
  if (!sourceGroup || !targetGroup) return false;
  const bookmarkIndex = sourceGroup.bookmarks.findIndex(b => b.id === bookmarkId);
  if (bookmarkIndex === -1) return false;
  const [bookmark] = sourceGroup.bookmarks.splice(bookmarkIndex, 1);
  const newBookmark = { ...bookmark, id: incrementNextBookmarkId() };
  if (insertBeforeBookmarkId) {
    const targetIndex = targetGroup.bookmarks.findIndex(b => b.id === insertBeforeBookmarkId);
    if (targetIndex !== -1) {
      targetGroup.bookmarks.splice(targetIndex, 0, newBookmark);
    } else {
      targetGroup.bookmarks.push(newBookmark);
    }
  } else {
    targetGroup.bookmarks.push(newBookmark);
  }
  targetGroup.wasEverNonEmpty = true;
  saveGroups();
  notifyStateChanged();
  return true;
}

export function reorderBookmark(groupId, bookmarkId, targetBookmarkId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return false;
  const oldIndex = group.bookmarks.findIndex(b => b.id === bookmarkId);
  const newIndex = group.bookmarks.findIndex(b => b.id === targetBookmarkId);
  if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return false;
  const [moved] = group.bookmarks.splice(oldIndex, 1);
  group.bookmarks.splice(newIndex, 0, moved);
  saveGroups();
  notifyStateChanged();
  return true;
}

export function cleanupEmptyGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (group && group.bookmarks.length === 0 && group.wasEverNonEmpty) {
    deleteGroup(groupId);
  }
}