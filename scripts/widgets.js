import { createObjectDeleteButton, createObjectDragHandle } from './objectControls.js';
import { startObjectDrag } from './dragDrop.js';
import { settings, updateSettings } from './state.js';
import { saveSettings } from './storage.js';
import { findFreePosition } from './placement.js';
import { scheduleContentFit } from './contentFit.js';

import { STORAGE_KEYS } from './constants.js';
let widgets = [];
let workspace;
let saveTimer;
let weatherCache = new Map();
const $ = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    chrome.storage.local.set({ [STORAGE_KEYS.WIDGETS]: widgets });
  }, 180);
}
export function cancelPendingWidgetSave() {
  if (saveTimer === undefined) return false;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  return true;
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function newWidget(type) {
  const defaults = { clock: ['Часы', 230, 170, 220, 118], weather: ['Погода', 740, 170, 230, 170], timer: ['Таймер', 990, 170, 220, 148] };
  const d = defaults[type];
  const pos = findFreePosition(d[3], d[4], d[1], d[2]);
  return { id: `w-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, type, title: d[0], left: pos.left, top: pos.top, width: d[3], height: d[4], hidden: false, color: '', city: 'Stockholm', seconds: 300, remaining: 300, running: false, mode: 'timer' };
}

export async function initWidgets() {
  workspace = document.getElementById('workspace');
  const result = await chrome.storage.local.get(STORAGE_KEYS.WIDGETS);
  const savedWidgets = Array.isArray(result[STORAGE_KEYS.WIDGETS]) ? result[STORAGE_KEYS.WIDGETS] : [];
  widgets = savedWidgets.filter(widget => widget.type !== 'calendar');
  if (widgets.length !== savedWidgets.length) await chrome.storage.local.set({ [STORAGE_KEYS.WIDGETS]: widgets });
  widgets.forEach(renderWidget);
  const picker = document.getElementById('widgetPicker');
  picker.addEventListener('click', e => {
    const option = e.target.closest('button[data-widget-type]');
    if (!option) return;
    picker.hidePopover();
    document.getElementById('addWidgetBtn').focus();
    addWidget(option.dataset.widgetType);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) widgets.filter(w => w.type === 'clock').forEach(w => updateClock(w.id));
  });
  setInterval(() => widgets.filter(w => w.type === 'clock' && !w.hidden).forEach(w => updateClock(w.id)), 1000);
  setInterval(() => widgets.filter(w => w.type === 'timer' && w.running && !w.hidden).forEach(tickTimer), 1000);
}

function addWidget(type) {
  if (type === 'search') {
    updateSettings({ showSearchBar: true });
    saveSettings();
    return;
  }
  const widget = newWidget(type);
  widgets.push(widget);
  renderWidget(widget);
  scheduleContentFit();
  persist();
}

function renderWidget(w) {
  if (document.querySelector(`[data-widget-id="${w.id}"]`)) return;
  const el = $('section', 'widget'); el.dataset.widgetId = w.id; el.dataset.objectType = 'widget';
  el.style.cssText = `left:${w.left}px;top:${w.top}px;width:${w.width}px;height:${w.height}px;${w.color ? `--widget-accent:${w.color};` : ''}`;
  if (w.hidden) el.hidden = true;
  if (w.type === 'timer') el.classList.add('timer-widget');
  const head = $('header', 'widget-header');
  const title = $('span', 'widget-title', w.title);
  const handle = createObjectDragHandle('widget', 'Переместить виджет');
  const remove = createObjectDeleteButton('widget-delete', 'Удалить виджет', () => deleteWidget(w.id));
  head.append(handle, title, remove);
  el.append(head);
  const body = $('div', 'widget-body'); body.dataset.widgetBody = '';
  el.append(body); workspace.append(el);
  renderWidgetBody(w, body);
  const edges = ['nw','n','ne','e','se','s','sw','w'];
  edges.forEach(edge => { const zone = $('div', `widget-resize-zone zone-${edge}`); zone.addEventListener('mousedown', e => startWidgetResize(e,w,el,edge)); el.append(zone); });
  head.addEventListener('mousedown', e => {
    if (e.target.closest('button')) return;
    startObjectDrag(e, el, w, (left, top) => {
      Object.assign(w, { left, top });
      scheduleContentFit();
      persist();
    }, (left, top) => ({
      left: clamp(left, 0, Math.max(0, innerWidth - el.offsetWidth)),
      top: clamp(top, 0, Math.max(0, innerHeight - 50))
    }));
  });
}

function renderWidgetBody(w, body) {
  body.replaceChildren();
  if (w.type === 'clock') {
    body.append($('div','widget-clock-time'), $('div','widget-clock-date'));
    updateClock(w.id);
  } else if (w.type === 'weather') {
    const city = $('div','widget-weather-city',w.city || 'Город не выбран');
    const info = $('div','widget-weather-info','Загрузка погоды…');
    const change = $('button','widget-small-btn','Изменить город');
    change.addEventListener('click', async () => { const value = prompt('Введите город', w.city || ''); if (value?.trim()) { w.city = value.trim(); city.textContent = w.city; persist(); loadWeather(w, info); } });
    body.append(city, info, change); loadWeather(w, info);
  } else if (w.type === 'timer') {
    renderTimer(w, body);
  }
}

function renderTimer(widget, body) {
  const timer = widget.mode === 'timer';
  const display = $('div', 'widget-timer-display');
  const progress = $('progress', 'widget-timer-progress');
  progress.hidden = !timer;
  progress.setAttribute('aria-label', 'Прогресс таймера');
  const controls = $('div', 'widget-timer-controls');
  const mode = $('button', 'widget-small-btn', timer ? 'Таймер' : 'Секундомер');
  mode.title = timer ? 'Переключить на секундомер' : 'Переключить на таймер';
  const start = $('button', 'widget-small-btn widget-primary widget-timer-start');
  const reset = $('button', 'widget-small-btn', '↺');
  reset.title = 'Сбросить';
  reset.setAttribute('aria-label', reset.title);

  mode.addEventListener('click', () => {
    widget.mode = timer ? 'stopwatch' : 'timer';
    widget.running = false;
    widget.remaining = timer ? 0 : (widget.seconds || 300);
    persist();
    body.replaceChildren();
    renderTimer(widget, body);
    body.querySelector('.widget-timer-controls button').focus();
  });
  start.addEventListener('click', () => {
    widget.running = !widget.running;
    if (widget.running && timer && widget.remaining <= 0) widget.remaining = widget.seconds || 300;
    updateTimerDisplay(widget, body);
    persist();
  });
  reset.addEventListener('click', () => {
    widget.running = false;
    widget.remaining = timer ? (widget.seconds || 300) : 0;
    updateTimerDisplay(widget, body);
    persist();
  });
  controls.append(mode);
  if (timer) {
    const input = $('input', 'widget-duration');
    input.type = 'number';
    input.min = '1';
    input.max = '5999';
    input.value = Math.max(1, Math.round((widget.seconds || 300) / 60));
    input.title = 'Минуты';
    input.setAttribute('aria-label', input.title);
    input.addEventListener('change', () => {
      widget.seconds = clamp(Number(input.value) || 5, 1, 5999) * 60;
      widget.remaining = widget.seconds;
      input.value = widget.seconds / 60;
      updateTimerDisplay(widget, body);
      persist();
    });
    controls.append(input);
  }
  controls.append(start, reset);
  body.append(display, progress, controls);
  updateTimerDisplay(widget, body);
}

function updateClock(id) {
  const w = widgets.find(x => x.id === id); const el = document.querySelector(`[data-widget-id="${id}"]`); if (!w || !el) return;
  const now = new Date(); const time = el.querySelector('.widget-clock-time'); const date = el.querySelector('.widget-clock-date');
  if (time) time.textContent = now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  if (date) date.textContent = now.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
}
async function loadWeather(w, target) {
  target.textContent='Загрузка погоды…';
  try {
    const geo=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(w.city||'Stockholm')}&count=1&language=ru&format=json`).then(r=>r.json());
    const place=geo.results?.[0]; if(!place) throw new Error('Город не найден');
    const data=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,weather_code&timezone=auto`).then(r=>r.json());
    const current=data.current; const descriptions={0:'Ясно',1:'Преимущественно ясно',2:'Переменная облачность',3:'Пасмурно',45:'Туман',48:'Изморозь',51:'Морось',61:'Дождь',63:'Дождь',65:'Сильный дождь',71:'Снег',73:'Снег',75:'Сильный снег',80:'Ливень',95:'Гроза'};
    target.textContent=`${Math.round(current.temperature_2m)}° · ${descriptions[current.weather_code]||'Погодные условия'}\nОщущается как ${Math.round(current.apparent_temperature)}°`;
  } catch { target.textContent='Не удалось загрузить погоду. Проверьте название города и подключение.'; }
}
function tickTimer(widget) {
  if (widget.mode === 'timer') {
    widget.remaining = Math.max(0, widget.remaining - 1);
    if (widget.remaining === 0) widget.running = false;
  } else {
    widget.remaining = (widget.remaining || 0) + 1;
  }
  const body = document.querySelector(`[data-widget-id="${widget.id}"] [data-widget-body]`);
  if (body) updateTimerDisplay(widget, body);
  if (!widget.running) persist();
}

function updateTimerDisplay(widget, body) {
  const seconds = Math.max(0, widget.remaining || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const parts = hours ? [hours, minutes, seconds % 60] : [minutes, seconds % 60];
  body.querySelector('.widget-timer-display').textContent = parts.map(value => String(value).padStart(2, '0')).join(':');
  const progress = body.querySelector('.widget-timer-progress');
  if (!progress.hidden) {
    progress.max = widget.seconds || 300;
    progress.value = clamp(progress.max - seconds, 0, progress.max);
  }
  const start = body.querySelector('.widget-timer-start');
  const label = widget.running ? 'Пауза' : 'Старт';
  if (start.textContent !== label) start.textContent = label;
}

function startWidgetResize(e,w,el,edge) {
  if (e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  const sx=e.clientX, sy=e.clientY, sw=w.width, sh=w.height, sl=w.left, st=w.top;
  el.classList.add('resizing');
  const minHeight = Number.parseFloat(getComputedStyle(el).minHeight);
  const move=ev=>{
    const dx=ev.clientX-sx, dy=ev.clientY-sy;
    let width=sw, height=sh, left=sl, top=st;
    if(edge.includes('e')) width=Math.max(170,sw+dx);
    if(edge.includes('w')) { width=Math.max(170,sw-dx); left=sl+sw-width; }
    if(edge.includes('s')) height=Math.max(minHeight,sh+dy);
    if(edge.includes('n')) { height=Math.max(minHeight,sh-dy); top=st+sh-height; }
    w.width=width; w.height=height; w.left=left; w.top=top;
    el.style.width=width+'px'; el.style.height=height+'px'; el.style.left=left+'px'; el.style.top=top+'px';
  };
  const end=()=>{removeEventListener('mousemove',move);removeEventListener('mouseup',end);el.classList.remove('resizing');scheduleContentFit();persist();};
  addEventListener('mousemove',move); addEventListener('mouseup',end,{once:true});
}

export function getWidgets() { return widgets; }
export function deleteWidget(id) {
  const node = document.querySelector(`[data-widget-id="${id}"]`);
  widgets = widgets.filter(widget => widget.id !== id);
  node?.remove();
  scheduleContentFit();
  persist();
}
export function saveWidgets() { persist(); }
