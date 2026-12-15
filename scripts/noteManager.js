import { findFreePosition } from './placement.js';
import { notes, incrementNextNoteId, notifyStateChanged } from './state.js';
import { saveNotes } from './storage.js';
import { MIN_NOTE_WIDTH, MIN_NOTE_HEIGHT } from './constants.js';

export function addNote(title = 'Заметка', left = null, top = null, width = 260, height = 200, text = '') {
  if (left === null || top === null) ({ left, top } = findFreePosition(width, height));
  const newNote = {
    id: incrementNextNoteId(),
    title,
    left,
    top,
    width,
    height,
    text: text || ''
  };
  notes.push(newNote);
  saveNotes();
  notifyStateChanged();
  return newNote.id;
}

export function deleteNote(noteId) {
  const index = notes.findIndex(n => n.id === noteId);
  if (index !== -1) {
    notes.splice(index, 1);
    saveNotes();
    notifyStateChanged();
    return true;
  }
  return false;
}

export function getNoteDragPosition(left, top) {
  return {
    left: Math.max(0, Math.min(left, window.innerWidth - MIN_NOTE_WIDTH)),
    top: Math.max(0, Math.min(top, window.innerHeight - 80))
  };
}

export function updateNotePosition(noteId, left, top) {
  const note = notes.find(n => n.id === noteId);
  if (!note || (note.left === left && note.top === top)) return;
  Object.assign(note, getNoteDragPosition(left, top));
  saveNotes();
  notifyStateChanged();
}

export function updateNoteSize(noteId, width, height, left, top, heightChanged = false) {
  const note = notes.find(n => n.id === noteId);
  if (note) {
    note.width = Math.max(MIN_NOTE_WIDTH, width);
    note.height = heightChanged ? Math.max(MIN_NOTE_HEIGHT, height) : height;
    if (heightChanged) note.manualHeight = true;
    note.left = left;
    note.top = top;
    saveNotes();
    notifyStateChanged();
  }
}

let noteSaveTimer;

export function cancelPendingNoteSave() {
  if (noteSaveTimer === undefined) return false;
  clearTimeout(noteSaveTimer);
  noteSaveTimer = undefined;
  return true;
}

export function updateNoteText(noteId, text) {
  const note = notes.find(n => n.id === noteId);
  if (!note) return;
  // Обновляем модель без полного рендера: иначе textarea теряет фокус на каждом символе.
  note.text = text;
  clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(() => {
    noteSaveTimer = undefined;
    saveNotes();
  }, 250);
}

export function updateNoteTitle(noteId, title) {
  const note = notes.find(n => n.id === noteId);
  if (note) {
    note.title = title;
    saveNotes();
    notifyStateChanged();
  }
}