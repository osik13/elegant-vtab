import { groups, incrementNextBookmarkId, notifyStateChanged } from './state.js';
import { saveGroups } from './storage.js';
import { getFaviconUrl, parseBookmarkLine } from './utils.js';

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
  let targetIndex = targetGroup.bookmarks.findIndex(b => b.id === insertBeforeBookmarkId);
  if (targetIndex === -1) targetIndex = targetGroup.bookmarks.length;
  if (sourceGroup === targetGroup) {
    if (bookmarkIndex < targetIndex) targetIndex--;
    if (bookmarkIndex === targetIndex) return false;
  }

  const [bookmark] = sourceGroup.bookmarks.splice(bookmarkIndex, 1);
  targetGroup.bookmarks.splice(targetIndex, 0, bookmark);
  saveGroups();
  notifyStateChanged();
  return true;
}
