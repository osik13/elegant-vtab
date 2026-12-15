import { addBookmarks, updateBookmark } from './bookmarkManager.js';
import { updateGroupTitle } from './groupManager.js';   // ← добавить
import { groups } from './state.js';

let currentGroupId = null;
let currentEditGroupId = null;
let currentEditBookmark = { groupId: null, bookmarkId: null };

export function openBookmarkModal(groupId) {
  currentGroupId = groupId;
  const modal = document.getElementById('bookmarkModal');
  document.getElementById('modalBookmarksInput').value = '';
  modal.style.display = 'flex';
}

export function openEditBookmarkModal(groupId, bookmarkId) {
  currentEditBookmark = { groupId, bookmarkId };
  const group = groups.find(g => g.id === groupId);
  const bookmark = group?.bookmarks.find(b => b.id === bookmarkId);
  if (!bookmark) return;
  const modal = document.getElementById('editBookmarkModal');
  document.getElementById('editBookmarkName').value = bookmark.name;
  document.getElementById('editBookmarkUrl').value = bookmark.url;
  modal.style.display = 'flex';
}

export function openEditGroupModal(groupId) {
  currentEditGroupId = groupId;
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  const modal = document.getElementById('editGroupModal');
  document.getElementById('editGroupTitle').value = group.title;
  modal.style.display = 'flex';
}

// Привязка обработчиков (вызвать один раз в main)
export function initModals() {
  const modalBookmark = document.getElementById('bookmarkModal');
  document.getElementById('closeModalBtn').addEventListener('click', () => modalBookmark.style.display = 'none');
  document.getElementById('saveBookmarkBtn').addEventListener('click', () => {
    const rawText = document.getElementById('modalBookmarksInput').value;
    const lines = rawText.split(/\r?\n/);
    addBookmarks(currentGroupId, lines);
    modalBookmark.style.display = 'none';
  });

  const modalEditBookmark = document.getElementById('editBookmarkModal');
  document.getElementById('closeEditModalBtn').addEventListener('click', () => modalEditBookmark.style.display = 'none');
  document.getElementById('cancelEditBookmarkBtn').addEventListener('click', () => modalEditBookmark.style.display = 'none');
  document.getElementById('saveEditBookmarkBtn').addEventListener('click', () => {
    let name = document.getElementById('editBookmarkName').value.trim();
    let url = document.getElementById('editBookmarkUrl').value.trim();
    if (!url) return;
    if (!url.startsWith('http')) url = 'https://' + url;
    if (name === '') name = url;
    updateBookmark(currentEditBookmark.groupId, currentEditBookmark.bookmarkId, name, url);
    modalEditBookmark.style.display = 'none';
  });

  const modalEditGroup = document.getElementById('editGroupModal');
  document.getElementById('closeGroupModalBtn').addEventListener('click', () => modalEditGroup.style.display = 'none');
  document.getElementById('cancelGroupModalBtn').addEventListener('click', () => modalEditGroup.style.display = 'none');
  document.getElementById('saveGroupTitleBtn').addEventListener('click', () => {
    const newTitle = document.getElementById('editGroupTitle').value.trim();
    if (newTitle) updateGroupTitle(currentEditGroupId, newTitle);
    modalEditGroup.style.display = 'none';
  });

  const modalEditTask = document.getElementById('editTaskModal');
  document.getElementById('closeTaskModalBtn').addEventListener('click', () => modalEditTask.style.display = 'none');
  document.getElementById('cancelTaskBtn').addEventListener('click', () => modalEditTask.style.display = 'none');
  // задача редактируется через prompt в ui.js, но модалку можно оставить для полноты
}