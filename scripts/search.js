import { scheduleContentFit } from './contentFit.js';

let currentQuery = '';
let searchInput, clearBtn, searchExpanded, toggleBtn;

export function initSearch() {
  searchInput = document.getElementById('searchInput');
  clearBtn = document.getElementById('clearSearchBtn');
  searchExpanded = document.getElementById('searchExpanded');
  toggleBtn = document.getElementById('searchToggleBtn');
  
  searchInput.addEventListener('input', (e) => {
    currentQuery = e.target.value.toLowerCase().trim();
    clearBtn.classList.toggle('visible', currentQuery !== '');
    applyFilter();
  });
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    currentQuery = '';
    clearBtn.classList.remove('visible');
    applyFilter();
  });
  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    searchExpanded.classList.toggle('active');
    if (searchExpanded.classList.contains('active')) searchInput.focus();
  });
  document.addEventListener('click', (e) => {
    if (!searchExpanded.contains(e.target) && e.target !== toggleBtn) {
      searchExpanded.classList.remove('active');
    }
  });
}

function applyFilter() {
  // Фильтрация групп и закладок
  const groupsEl = document.querySelectorAll('.group:not(.todo-group)');
  groupsEl.forEach(groupEl => {
    const titleEl = groupEl.querySelector('.group-title');
    const groupTitle = titleEl ? titleEl.value.toLowerCase() : '';
    let matchGroup = groupTitle.includes(currentQuery);
    const bookmarkItems = groupEl.querySelectorAll('.bookmark-item');
    let anyBookmarkMatch = false;
    bookmarkItems.forEach(item => {
      const nameSpan = item.querySelector('.bookmark-name');
      const bmName = nameSpan ? nameSpan.innerText.toLowerCase() : '';
      const matches = currentQuery === '' || bmName.includes(currentQuery) || matchGroup;
      item.style.display = matches ? 'flex' : 'none';
      if (matches) anyBookmarkMatch = true;
    });
    groupEl.classList.toggle('search-filter-hidden', !(matchGroup || anyBookmarkMatch));
  });


  // Виджеты тоже участвуют в общем поиске: неподходящие временно скрываются.
  document.querySelectorAll('.widget').forEach(widget => {
    const text = (widget.innerText || widget.textContent || '').toLowerCase();
    const title = widget.querySelector('.widget-title')?.textContent.toLowerCase() || '';
    const matches = currentQuery === '' || text.includes(currentQuery) || title.includes(currentQuery);
    widget.dataset.searchFiltered = String(!matches);
    widget.classList.toggle('search-filter-hidden', !matches);
  });

  // Фильтрация заметок
  const noteElements = document.querySelectorAll('.note');
  noteElements.forEach(noteEl => {
    if (currentQuery === '') {
      noteEl.classList.remove('search-filter-hidden');
      return;
    }
    const titleInput = noteEl.querySelector('.note-title');
    const textarea = noteEl.querySelector('.note-textarea');
    const title = titleInput ? titleInput.value.toLowerCase() : '';
    const text = textarea ? textarea.value.toLowerCase() : '';
    const matches = title.includes(currentQuery) || text.includes(currentQuery);
    noteEl.classList.toggle('search-filter-hidden', !matches);
  });
  scheduleContentFit();
}

export function getSearchQuery() {
  return currentQuery;
}