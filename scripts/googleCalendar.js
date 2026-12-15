const API = 'https://www.googleapis.com/calendar/v3/';
const hostAccess = { origins: ['https://www.googleapis.com/*'] };
const readableRoles = new Set(['reader', 'writer', 'writerWithoutPrivateAccess', 'owner']);
const writableRoles = new Set(['writer', 'writerWithoutPrivateAccess', 'owner']);

export function calendarIsConfigured() {
  return Boolean(chrome.runtime.getManifest().oauth2?.client_id && chrome.identity?.getAuthToken);
}

async function getToken(interactive) {
  try {
    const { token, grantedScopes } = await chrome.identity.getAuthToken({ interactive });
    const requestedScopes = chrome.runtime.getManifest().oauth2.scopes;
    if (!token || (grantedScopes && !requestedScopes.every(scope => grantedScopes.includes(scope)))) {
      throw new Error('Missing calendar permission');
    }
    return token;
  } catch {
    throw new CalendarError('authorization');
  }
}

export async function connectCalendar() {
  if (!await chrome.permissions.request(hostAccess)) throw new CalendarError('authorization');
  await getToken(true);
}

export async function disconnectCalendar() {
  await chrome.permissions.remove(hostAccess);
  await chrome.identity.clearAllCachedAuthTokens();
}

export class CalendarError extends Error {
  constructor(code) {
    super(`Google Calendar: ${code}`);
    this.code = code;
  }
}

async function openSession() {
  if (!calendarIsConfigured() || !await chrome.permissions.contains(hostAccess)) {
    throw new CalendarError('authorization');
  }
  return { token: await getToken(false) };
}

async function request(session, path, { params, event, signal } = {}) {
  signal?.throwIfAborted();
  const url = new URL(path, API);
  if (params) url.search = new URLSearchParams(params);
  const send = token => fetch(url, {
    method: event ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(event && { 'Content-Type': 'application/json' })
    },
    body: event && JSON.stringify(event),
    credentials: 'omit',
    redirect: 'error',
    signal
  });
  const token = session.token;
  let response = await send(token);
  if (response.status === 401) {
    if (session.token === token) {
      session.refresh ??= chrome.identity.removeCachedAuthToken({ token })
        .then(() => getToken(false))
        .then(freshToken => { session.token = freshToken; })
        .finally(() => { session.refresh = null; });
      await session.refresh;
    }
    response = await send(session.token);
  }
  if (!response.ok) throw new CalendarError(response.status === 401 ? 'authorization' : response.status);
  return response.json();
}

async function listAll(session, path, params, signal) {
  const results = [];
  let pageToken;
  do {
    const query = pageToken ? { ...params, pageToken } : params;
    const page = await request(session, path, { params: query, signal });
    results.push(...(page.items || []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return results;
}

function eventsPath(calendarId) {
  return `calendars/${encodeURIComponent(calendarId)}/events`;
}

export async function loadCalendarMonth(month, signal) {
  const session = await openSession();
  const calendars = await listAll(session, 'users/me/calendarList', {
    maxResults: 250,
    showHidden: true,
    fields: 'nextPageToken,items(id,summary,summaryOverride,primary,accessRole,backgroundColor)'
  }, signal);
  const readable = calendars.filter(calendar => readableRoles.has(calendar.accessRole));
  const writable = calendars.filter(calendar => writableRoles.has(calendar.accessRole));
  const year = month.getFullYear();
  const number = month.getMonth();
  // Allow for all-day events on calendars with a different time zone.
  const query = {
    timeMin: new Date(year, number, -1).toISOString(),
    timeMax: new Date(year, number + 1, 3).toISOString(),
    singleEvents: true,
    maxResults: 2500,
    fields: 'nextPageToken,items(summary,start,end,htmlLink)'
  };
  const events = [];
  let failedCalendars = 0;
  for (let index = 0; index < readable.length; index += 5) {
    const results = await Promise.allSettled(readable.slice(index, index + 5).map(async calendar => {
      const entries = await listAll(session, eventsPath(calendar.id), query, signal);
      return entries.map(event => ({ ...event, calendar }));
    }));
    signal.throwIfAborted();
    for (const result of results) {
      if (result.status === 'fulfilled') events.push(...result.value);
      else failedCalendars++;
    }
    if (results.every(result => result.status === 'rejected' && result.reason.code === 'authorization')) {
      throw new CalendarError('authorization');
    }
  }
  return { events, writable, failedCalendars };
}

export async function createCalendarEvent(calendarId, event) {
  const session = await openSession();
  const path = eventsPath(calendarId);
  try {
    return await request(session, path, { event });
  } catch (error) {
    if (error.code !== 409) throw error;
    // The first request may have succeeded even if its response was lost.
    return request(session, `${path}/${encodeURIComponent(event.id)}`);
  }
}
