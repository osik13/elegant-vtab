import { calendarIsConfigured, connectCalendar, createCalendarEvent, disconnectCalendar, loadCalendarMonth } from './googleCalendar.js';

const views = new WeakMap();
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const monthFormat = new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric' });
const dayFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' });
const timeFormat = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(text, label = text) {
  const node = element('button', 'widget-small-btn', text);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  return node;
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function timeKey(date) {
  return `${dateKey(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function calendarName(calendar) {
  return calendar.summaryOverride || calendar.summary || 'Календарь Google';
}

function eventsForDay(events, day) {
  const key = dateKey(day);
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  return events.filter(event => {
    if (event.start?.date) return event.start.date <= key && key < event.end?.date;
    return Date.parse(event.start?.dateTime) < +next && Date.parse(event.end?.dateTime) > +day;
  }).sort((a, b) => (a.start.dateTime ? Date.parse(a.start.dateTime) : -Infinity)
    - (b.start.dateTime ? Date.parse(b.start.dateTime) : -Infinity));
}

function describeError(error, fallback) {
  if (error.code === 'authorization') return 'Подключите Google Календарь и разрешите доступ к событиям.';
  if (error.code === 403) return 'Google отклонил запрос. Проверьте доступ к календарю и настройки приложения.';
  if (error.code === 429) return 'Слишком много запросов. Попробуйте чуть позже.';
  return fallback;
}

function refreshViews() {
  for (const body of document.querySelectorAll('.google-calendar')) views.get(body)?.reload();
}

export function initGoogleCalendar() {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshViews();
  });
  chrome.permissions.onRemoved.addListener(({ origins }) => {
    if (origins?.includes('https://www.googleapis.com/*')) refreshViews();
  });
}

export function disposeCalendarWidget(body) {
  views.get(body)?.dispose();
}

export function renderCalendarWidget(widget, body, save) {
  body.classList.add('google-calendar');
  const status = element('p', 'calendar-status');
  status.setAttribute('role', 'status');
  if (!calendarIsConfigured()) {
    status.textContent = 'Для подключения Google Календаря требуется настройка OAuth в расширении.';
    body.append(status);
    return;
  }

  const controls = element('div', 'calendar-controls');
  const connect = button('Подключить Google');
  const refresh = button('↻', 'Обновить события Google Календаря');
  const disconnect = button('Отключить');
  controls.append(connect, refresh, disconnect);

  const nav = element('div', 'widget-calendar-nav');
  const previous = button('‹', 'Предыдущий месяц');
  const next = button('›', 'Следующий месяц');
  const monthLabel = element('span', 'widget-calendar-label');
  nav.append(previous, monthLabel, next);
  const grid = element('div', 'widget-calendar-grid');
  const agenda = element('div', 'calendar-agenda');
  const agendaLabel = element('h3', 'calendar-agenda-title');
  const create = button('+ Событие', 'Создать событие в Google Календаре');
  const list = element('ul', 'calendar-event-list');
  agenda.append(agendaLabel, create, list);
  body.append(controls, status, nav, grid, agenda);

  let controller;
  let busy = false;
  let data = null;
  let selected = currentMonth();
  const today = new Date();
  if (monthFormat.format(selected) === monthFormat.format(today)) {
    selected.setDate(today.getDate());
  }
  views.set(body, { reload: () => { if (!busy && !widget.hidden) load(); }, dispose: () => controller?.abort() });

  previous.addEventListener('click', () => changeMonth(-1));
  next.addEventListener('click', () => changeMonth(1));
  refresh.addEventListener('click', load);
  connect.addEventListener('click', async () => {
    busy = true;
    connect.disabled = true;
    status.textContent = 'Ожидание согласия Google…';
    try {
      await connectCalendar();
      await load();
    } catch (error) {
      status.textContent = describeError(error, 'Не удалось подключить Google Календарь.');
    } finally {
      busy = false;
      connect.disabled = false;
    }
  });
  disconnect.addEventListener('click', async () => {
    busy = true;
    disconnect.disabled = true;
    try {
      await disconnectCalendar();
      await load();
    } catch {
      status.textContent = 'Не удалось отключить Google Календарь.';
    } finally {
      busy = false;
      disconnect.disabled = false;
    }
  });
  create.addEventListener('click', () => {
    if (data?.writable.length) openEventForm(selected, data.writable);
  });
  load();

  function currentMonth() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + (Number(widget.calendarOffset) || 0), 1);
  }

  function changeMonth(delta) {
    widget.calendarOffset = (Number(widget.calendarOffset) || 0) + delta;
    selected = currentMonth();
    save();
    load();
  }

  function render() {
    const authorized = data !== null;
    connect.hidden = authorized;
    refresh.hidden = !authorized;
    disconnect.hidden = !authorized;
    nav.hidden = !authorized;
    grid.hidden = !authorized;
    agenda.hidden = !authorized;
    if (!authorized) return;

    const month = currentMonth();
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const days = new Date(year, monthIndex + 1, 0).getDate();
    monthLabel.textContent = monthFormat.format(month);
    grid.replaceChildren(...weekdays.map(day => element('span', 'calendar-weekday', day)));
    for (let index = 0; index < (month.getDay() + 6) % 7; index++) {
      grid.append(element('span', 'calendar-empty'));
    }
    for (let index = 1; index <= days; index++) {
      const day = new Date(year, monthIndex, index);
      const count = eventsForDay(data.events, day).length;
      const cell = button(String(index), `${dayFormat.format(day)}, событий: ${count}`);
      cell.classList.add('calendar-day');
      cell.classList.toggle('has-events', count > 0);
      cell.classList.toggle('today', dateKey(day) === dateKey(new Date()));
      cell.setAttribute('aria-pressed', String(dateKey(day) === dateKey(selected)));
      cell.addEventListener('click', () => {
        selected = day;
        grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        cell.setAttribute('aria-pressed', 'true');
        renderAgenda();
      });
      grid.append(cell);
    }
    renderAgenda();
  }

  function renderAgenda() {
    agendaLabel.textContent = dayFormat.format(selected);
    create.hidden = !data.writable.length;
    const dayEvents = eventsForDay(data.events, selected);
    list.replaceChildren();
    for (const event of dayEvents) {
      const item = element('li', 'calendar-event');
      const title = event.summary || 'Занято';
      const url = event.htmlLink;
      if (typeof url === 'string' && (url.startsWith('https://calendar.google.com/') ||
        url.startsWith('https://www.google.com/calendar/'))) {
        const link = element('a', 'calendar-event-link', title);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.append(link);
      } else {
        item.append(element('span', 'calendar-event-link', title));
      }
      let time = 'Весь день';
      if (!event.start.date) {
        const start = new Date(event.start.dateTime);
        time = start >= selected ? timeFormat.format(start) : 'Продолжается';
      }
      item.append(element('span', 'calendar-event-meta', `${time} · ${calendarName(event.calendar)}`));
      list.append(item);
    }
    if (!dayEvents.length) list.append(element('li', 'calendar-event-meta', 'На этот день событий нет'));
  }

  async function load() {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    refresh.disabled = true;
    status.textContent = 'Загрузка событий…';
    if (!data) render();
    try {
      const result = await loadCalendarMonth(currentMonth(), signal);
      signal.throwIfAborted();
      data = result;
      status.textContent = result.failedCalendars ? `Не удалось загрузить часть календарей (${result.failedCalendars}).` : '';
    } catch (error) {
      if (signal.aborted) return;
      data = null;
      status.textContent = describeError(error, 'Не удалось загрузить события. Попробуйте подключиться ещё раз.');
    } finally {
      if (!signal.aborted) {
        refresh.disabled = false;
        render();
      }
    }
  }
}

function openEventForm(day, calendars) {
  const dialog = document.getElementById('calendarEventDialog');
  const form = dialog.querySelector('form');
  const { calendar, summary, allDay, start, end, description } = form.elements;
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector('[type="button"]');
  const status = form.querySelector('[role="status"]');
  const endLabel = form.querySelector('label[for="calendarEventEnd"]');
  const startLabel = form.querySelector('label[for="calendarEventStart"]');
  const id = crypto.randomUUID().replaceAll('-', '');
  let saving = false;
  let retriedPayload;

  form.reset();
  status.textContent = '';
  calendar.replaceChildren(...calendars.map(item => new Option(calendarName(item), item.id)));
  calendar.value = (calendars.find(item => item.primary) || calendars[0]).id;
  setDateInputs();
  allDay.onchange = setDateInputs;
  cancel.onclick = () => dialog.close();
  dialog.oncancel = e => { if (saving) e.preventDefault(); };
  form.onsubmit = saveEvent;
  dialog.showModal();
  summary.focus();

  function setDateInputs() {
    const date = dateKey(day);
    start.type = end.type = allDay.checked ? 'date' : 'datetime-local';
    start.value = allDay.checked ? date : `${date}T09:00`;
    end.value = allDay.checked ? date : `${date}T10:00`;
    startLabel.textContent = allDay.checked ? 'Первый день' : 'Начало';
    endLabel.textContent = allDay.checked ? 'Последний день' : 'Окончание';
  }

  async function saveEvent(event) {
    event.preventDefault();
    if (saving) return;
    const title = summary.value.trim();
    const starts = new Date(allDay.checked ? `${start.value}T00:00` : start.value);
    const ends = new Date(allDay.checked ? `${end.value}T00:00` : end.value);
    if (!title) { status.textContent = 'Введите название события.'; return; }
    if (allDay.checked) ends.setDate(ends.getDate() + 1);
    if (!(ends > starts) || (!allDay.checked && (timeKey(starts) !== start.value || timeKey(ends) !== end.value))) {
      status.textContent = 'Проверьте начало и окончание события.';
      return;
    }
    const payload = {
      id,
      summary: title,
      description: description.value.trim(),
      start: allDay.checked ? { date: start.value } : { dateTime: starts.toISOString() },
      end: allDay.checked ? { date: dateKey(ends) } : { dateTime: ends.toISOString() }
    };
    const values = JSON.stringify([calendar.value, payload]);
    if (retriedPayload && values !== retriedPayload) {
      status.textContent = 'Результат предыдущей попытки неизвестен. Повторите сохранение с теми же данными или проверьте календарь Google.';
      return;
    }
    saving = true;
    submit.disabled = cancel.disabled = true;
    status.textContent = 'Сохранение в Google Календаре…';
    try {
      await createCalendarEvent(calendar.value, payload);
      dialog.close();
      refreshViews();
    } catch (error) {
      if (!error.code || error.code >= 500) retriedPayload = values;
      status.textContent = describeError(error, 'Не удалось сохранить событие. Можно повторить попытку.');
    } finally {
      saving = false;
      submit.disabled = cancel.disabled = false;
    }
  }
}
