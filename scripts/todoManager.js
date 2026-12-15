import { todoGroup, incrementNextTaskId, notifyStateChanged } from './state.js';
import { saveTodo } from './storage.js';

export function addTask(text) {
  const newTask = { id: incrementNextTaskId(), text, done: false };
  todoGroup.tasks.push(newTask);
  saveTodo();
  notifyStateChanged();
}

export function deleteTask(taskId) {
  const index = todoGroup.tasks.findIndex(t => t.id === taskId);
  if (index !== -1) {
    todoGroup.tasks.splice(index, 1);
    saveTodo();
    notifyStateChanged();
  }
}

export function toggleTaskDone(taskId, done) {
  const task = todoGroup.tasks.find(t => t.id === taskId);
  if (task) {
    task.done = done;
    saveTodo();
    notifyStateChanged();
  }
}

export function updateTaskText(taskId, text) {
  const task = todoGroup.tasks.find(t => t.id === taskId);
  if (task) {
    task.text = text;
    saveTodo();
    notifyStateChanged();
  }
}

export function reorderTasks(taskId, targetTaskId) {
  const oldIndex = todoGroup.tasks.findIndex(t => t.id === taskId);
  const newIndex = todoGroup.tasks.findIndex(t => t.id === targetTaskId);
  if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;
  const [moved] = todoGroup.tasks.splice(oldIndex, 1);
  todoGroup.tasks.splice(newIndex, 0, moved);
  saveTodo();
  notifyStateChanged();
}

export function updateTodoPosition(left, top) {
  todoGroup.left = Math.min(Math.max(0, left), window.innerWidth - todoGroup.width);
  todoGroup.top = Math.min(Math.max(0, top), window.innerHeight - 80);
  saveTodo();
  notifyStateChanged();
}

export function updateTodoSize(width, height, left, top) {
  todoGroup.width = Math.max(240, width);
  todoGroup.height = Math.max(200, height);
  todoGroup.left = left;
  todoGroup.top = top;
  saveTodo();
  notifyStateChanged();
}

export function updateTodoTitle(title) {
  todoGroup.title = title;
  saveTodo();
  notifyStateChanged();
}