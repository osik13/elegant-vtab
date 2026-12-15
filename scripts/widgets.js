import { settings, updateSettings } from './state.js';
import { saveSettings } from './storage.js';
import { findFreePosition } from './placement.js';

const KEY = 'elegantWidgets';
let widgets = [];
let workspace;
let saveTimer;
let weatherCache = new Map();
const $ = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => chrome.storage.local.set({ [KEY]: widgets }), 180);
}
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function newWidget(type) {
  const defaults = { clock: ['Часы', 230, 170, 220, 118], calendar: ['Календарь', 470, 170, 250, 280], weather: ['Погода', 740, 170, 230, 170], timer: ['Таймер', 990, 170, 240, 190] };
  const d = defaults[type];
  const pos = findFreePosition(d[3], d[4], d[1], d[2]);
  return { id: `w-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, type, title: d[0], left: pos.left, top: pos.top, width: d[3], height: d[4], locked: false, hidden: false, color: '', city: 'Stockholm', seconds: 300, remaining: 300, running: false, mode: 'timer' };
}

export async function initWidgets() {
  workspace = document.getElementById('workspace');
  const result = await chrome.storage.local.get(KEY);
  widgets = Array.isArray(result[KEY]) ? result[KEY] : [];
  widgets.forEach(renderWidget);
  document.getElementById('addWidgetBtn')?.addEventListener('click', showWidgetPicker);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) widgets.filter(w => w.type === 'clock').forEach(w => updateClock(w.id));
  });
  setInterval(() => widgets.filter(w => w.type === 'clock' && !w.hidden).forEach(w => updateClock(w.id)), 1000);
  setInterval(() => widgets.filter(w => w.type === 'calendar' && !w.hidden).forEach(w => updateCalendar(w.id)), 60000);
  setInterval(() => widgets.filter(w => w.type === 'timer' && w.running && !w.hidden).forEach(tickTimer), 1000);
}

function showWidgetPicker() {
  const choice = prompt('Какой виджет добавить?\\n1 — Часы\\n2 — Календарь\\n3 — Погода\\n4 — Таймер / секундомер\\n5 — Строка поиска');
  if (choice === '5') {
    updateSettings({ showSearchBar: true });
    saveSettings();
    window.dispatchEvent(new Event('elegant-refresh'));
    return;
  }
  const type = ({ '1':'clock', '2':'calendar', '3':'weather', '4':'timer' })[choice];
  if (!type) return;
  const w = newWidget(type); widgets.push(w); renderWidget(w); persist();
}

function renderWidget(w) {
  if (document.querySelector(`[data-widget-id="${w.id}"]`)) return;
  const el = $('section', 'widget'); el.dataset.widgetId = w.id; el.dataset.objectType = 'widget';
  el.style.cssText = `left:${w.left}px;top:${w.top}px;width:${w.width}px;height:${w.height}px;--object-opacity:${settings.globalOpacity ?? 0.85};${w.color ? `--widget-accent:${w.color};` : ''}`;
  if (w.hidden) el.hidden = true;
  if (w.locked) el.classList.add('is-locked');
  const head = $('header', 'widget-header');
  const title = $('span', 'widget-title', w.title);
  const lock = $('span', 'widget-lock', w.locked ? '🔒' : '');
  head.append(title, lock); el.append(head);
  const body = $('div', 'widget-body'); body.dataset.widgetBody = '';
  el.append(body); workspace.append(el);
  renderWidgetBody(w, body);
  const edges = ['nw','n','ne','e','se','s','sw','w'];
  edges.forEach(edge => { const zone = $('div', `widget-resize-zone zone-${edge}`); zone.addEventListener('mousedown', e => startWidgetResize(e,w,el,edge)); el.append(zone); });
  head.addEventListener('mousedown', e => startWidgetDrag(e, w, el));
}

function renderWidgetBody(w, body) {
  body.replaceChildren();
  if (w.type === 'clock') {
    body.append($('div','widget-clock-time'), $('div','widget-clock-date'));
    updateClock(w.id);
  } else if (w.type === 'calendar') {
    const nav = $('div','widget-calendar-nav');
    const prev = $('button','widget-small-btn','‹');
    const next = $('button','widget-small-btn','›');
    const label = $('div','widget-calendar-label');
    prev.title = 'Предыдущий месяц'; next.title = 'Следующий месяц';
    prev.addEventListener('click', () => { w.calendarOffset = (w.calendarOffset || 0) - 1; updateCalendar(w.id); persist(); });
    next.addEventListener('click', () => { w.calendarOffset = (w.calendarOffset || 0) + 1; updateCalendar(w.id); persist(); });
    nav.append(prev,label,next);
    body.append(nav, $('div','widget-calendar-grid'));
    updateCalendar(w.id);
  } else if (w.type === 'weather') {
    const city = $('div','widget-weather-city',w.city || 'Город не выбран');
    const info = $('div','widget-weather-info','Загрузка погоды…');
    const change = $('button','widget-small-btn','Изменить город');
    change.addEventListener('click', async () => { const value = prompt('Введите город', w.city || ''); if (value?.trim()) { w.city = value.trim(); city.textContent = w.city; persist(); loadWeather(w, info); } });
    body.append(city, info, change); loadWeather(w, info);
  } else if (w.type === 'timer') {
    const display = $('div','widget-timer-display','05:00'); display.dataset.timerDisplay = '';
    const controls = $('div','widget-timer-controls');
    const mode = $('button','widget-small-btn',w.mode === 'stopwatch' ? 'Секундомер' : 'Таймер');
    const start = $('button','widget-small-btn widget-primary',w.running ? 'Пауза' : 'Старт');
    const reset = $('button','widget-small-btn','Сброс');
    mode.addEventListener('click', () => { w.mode = w.mode === 'timer' ? 'stopwatch' : 'timer'; w.running = false; w.remaining = w.mode === 'timer' ? (w.seconds || 300) : 0; persist(); renderWidgetBody(w, body); });
    start.addEventListener('click', () => { w.running = !w.running; if (w.running && w.mode === 'timer' && w.remaining <= 0) w.remaining = w.seconds || 300; start.textContent = w.running ? 'Пауза' : 'Старт'; persist(); });
    reset.addEventListener('click', () => { w.running = false; w.remaining = w.mode === 'timer' ? (w.seconds || 300) : 0; updateTimerDisplay(w, display); start.textContent = 'Старт'; persist(); });
    if (w.mode === 'timer') { const input = $('input','widget-duration'); input.type='number'; input.min='1'; input.max='5999'; input.value=Math.max(1,Math.round((w.seconds||300)/60)); input.title='Минуты'; input.addEventListener('change',()=>{w.seconds=clamp(Number(input.value)||5,1,5999)*60;w.remaining=w.seconds;updateTimerDisplay(w,display);persist();}); controls.append(input); }
    controls.append(mode,start,reset); body.append(display,controls); updateTimerDisplay(w, display);
  }
}

function updateClock(id) {
  const w = widgets.find(x => x.id === id); const el = document.querySelector(`[data-widget-id="${id}"]`); if (!w || !el) return;
  const now = new Date(); const time = el.querySelector('.widget-clock-time'); const date = el.querySelector('.widget-clock-date');
  if (time) time.textContent = now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  if (date) date.textContent = now.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
}
function updateCalendar(id) {
  const w = widgets.find(x => x.id === id); const el = document.querySelector(`[data-widget-id="${id}"]`); if (!w || !el) return;
  const now = new Date(); const view = new Date(now.getFullYear(), now.getMonth() + (w.calendarOffset || 0), 1); const year=view.getFullYear(), month=view.getMonth();
  const label=el.querySelector('.widget-calendar-label'); const grid=el.querySelector('.widget-calendar-grid'); if (!grid) return;
  label.textContent=view.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  grid.replaceChildren(); ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(d=>grid.append($('span','calendar-weekday',d)));
  const offset=(new Date(year,month,1).getDay()+6)%7; const count=new Date(year,month+1,0).getDate();
  for(let i=0;i<offset;i++) grid.append($('span','calendar-empty'));
  for(let day=1;day<=count;day++) grid.append($('span',`calendar-day${day===now.getDate() && year===now.getFullYear() && month===now.getMonth()?' today':''}`,String(day)));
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
function tickTimer(w) { if(w.mode==='timer') w.remaining=Math.max(0,w.remaining-1); else w.remaining=(w.remaining||0)+1; if(w.mode==='timer'&&w.remaining===0) w.running=false; const el=document.querySelector(`[data-widget-id="${w.id}"]`); const display=el?.querySelector('[data-timer-display]'); if(display) updateTimerDisplay(w,display); if(!w.running) persist(); }
function updateTimerDisplay(w, el) { const n=Math.max(0,w.remaining||0); const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60; el.textContent=`${h?String(h).padStart(2,'0')+':':''}${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; }

function startWidgetDrag(e,w,el) {
  if(e.button!==0 || w.locked || e.target.closest('button,input')) return;
  e.preventDefault(); const sx=e.clientX,sy=e.clientY,ox=w.left,oy=w.top; el.classList.add('dragging');
  const move=ev=>{w.left=clamp(ox+ev.clientX-sx,0,Math.max(0,innerWidth-el.offsetWidth));w.top=clamp(oy+ev.clientY-sy,0,Math.max(0,innerHeight-50));el.style.left=w.left+'px';el.style.top=w.top+'px';};
  const end=()=>{removeEventListener('mousemove',move);removeEventListener('mouseup',end);el.classList.remove('dragging');persist();};
  addEventListener('mousemove',move);addEventListener('mouseup',end,{once:true});
}

function startWidgetResize(e,w,el,edge) {
  if (e.button !== 0 || w.locked) return;
  e.preventDefault(); e.stopPropagation();
  const sx=e.clientX, sy=e.clientY, sw=w.width, sh=w.height, sl=w.left, st=w.top;
  el.classList.add('resizing');
  const move=ev=>{
    const dx=ev.clientX-sx, dy=ev.clientY-sy;
    let width=sw, height=sh, left=sl, top=st;
    if(edge.includes('e')) width=Math.max(170,sw+dx);
    if(edge.includes('w')) { width=Math.max(170,sw-dx); left=sl+sw-width; }
    if(edge.includes('s')) height=Math.max(100,sh+dy);
    if(edge.includes('n')) { height=Math.max(100,sh-dy); top=st+sh-height; }
    w.width=width; w.height=height; w.left=left; w.top=top;
    el.style.width=width+'px'; el.style.height=height+'px'; el.style.left=left+'px'; el.style.top=top+'px';
  };
  const end=()=>{removeEventListener('mousemove',move);removeEventListener('mouseup',end);el.classList.remove('resizing');persist();};
  addEventListener('mousemove',move); addEventListener('mouseup',end,{once:true});
}

export function getWidgets() { return widgets; }
export function deleteWidget(id) { widgets=widgets.filter(w=>w.id!==id); document.querySelector(`[data-widget-id="${id}"]`)?.remove(); persist(); }
export function saveWidgets() { persist(); }
