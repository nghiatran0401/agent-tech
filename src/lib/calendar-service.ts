import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { CalendarEvent, CalendarSummary } from '../types/calendar';

const execFileAsync = promisify(execFile);

function now(): Date {
  return process.env.CALENDAR_FAKE_NOW ? new Date(process.env.CALENDAR_FAKE_NOW) : new Date();
}

function tz(): string {
  return process.env.TZ || 'Asia/Saigon';
}

function localDateParts(base: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(base);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  return { year: Number(get('year')), month: Number(get('month')), day: Number(get('day')) };
}

function dayBounds(base: Date) {
  const { year, month, day } = localDateParts(base);
  const start = new Date(Date.UTC(year, month - 1, day, -7, 0, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, day, 16, 59, 59, 999));
  return { start, end };
}

function toIso(value: Date): string {
  return value.toISOString();
}

function normalizeEvent(raw: any, fallbackCalendarId?: string): CalendarEvent {
  const start = raw.start?.dateTime || raw.start?.date;
  const end = raw.end?.dateTime || raw.end?.date;
  const allDay = !raw.start?.dateTime;
  return {
    id: raw.id,
    summary: raw.summary || '(untitled)',
    start,
    end,
    allDay,
    location: raw.location,
    calendarId: raw.organizer?.email || fallbackCalendarId,
  };
}

async function fetchFromMock(): Promise<CalendarEvent[]> {
  const path = process.env.CALENDAR_MOCK_FILE;
  if (!path) return [];
  const raw = JSON.parse(fs.readFileSync(path, 'utf8')) as any[];
  return raw.map((item) => ({
    id: item.id,
    summary: item.summary,
    start: item.start,
    end: item.end,
    allDay: item.allDay ?? false,
    location: item.location,
    calendarId: item.calendarId,
  }));
}

async function fetchFromGog(fromIso: string, toIsoValue: string): Promise<CalendarEvent[]> {
  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
  const account = process.env.GOG_ACCOUNT;
  const args = ['calendar', 'events', calendarId, '--from', fromIso, '--to', toIsoValue, '--json'];
  if (account) args.push('--account', account);

  const { stdout } = await execFileAsync(process.env.GOG_BIN || 'gog', args, { env: process.env, maxBuffer: 1024 * 1024 * 4 });
  const payload = JSON.parse(stdout) as { events?: any[] } | any[];
  const events = Array.isArray(payload) ? payload : (payload.events || []);
  return events.map((item) => normalizeEvent(item, calendarId));
}

export async function listCalendarEvents(range?: { from?: string; to?: string }): Promise<CalendarEvent[]> {
  const baseNow = now();
  const from = range?.from ? new Date(range.from) : dayBounds(baseNow).start;
  const to = range?.to ? new Date(range.to) : dayBounds(baseNow).end;

  const events = process.env.CALENDAR_MOCK_FILE
    ? await fetchFromMock()
    : await fetchFromGog(toIso(from), toIso(to));

  return events
    .filter((event) => new Date(event.end) >= from && new Date(event.start) <= to)
    .sort((a, b) => a.start.localeCompare(b.start));
}

function computeFreeBlocks(events: CalendarEvent[], rangeStart: Date, rangeEnd: Date) {
  const blocks: Array<{ start: string; end: string }> = [];
  let cursor = rangeStart;

  for (const event of events) {
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);
    if (eventEnd <= cursor) continue;
    if (eventStart > cursor) {
      blocks.push({ start: cursor.toISOString(), end: eventStart.toISOString() });
    }
    if (eventEnd > cursor) cursor = eventEnd;
  }

  if (cursor < rangeEnd) {
    blocks.push({ start: cursor.toISOString(), end: rangeEnd.toISOString() });
  }

  return blocks;
}

export async function getCalendarTodaySummary(): Promise<CalendarSummary> {
  const baseNow = now();
  const { start, end } = dayBounds(baseNow);
  const events = await listCalendarEvents({ from: start.toISOString(), to: end.toISOString() });
  const upcoming = events.filter((event) => event.allDay || new Date(event.end) > baseNow);
  const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(baseNow);

  return {
    date: localDate,
    totalEvents: events.length,
    upcomingCount: upcoming.length,
    nextEvent: upcoming[0],
    events,
    freeBlocks: computeFreeBlocks(events, start, end),
  };
}

export async function getNextCalendarEvent(): Promise<CalendarEvent | undefined> {
  const baseNow = now();
  const end = new Date(baseNow.getTime() + 24 * 60 * 60 * 1000);
  const events = await listCalendarEvents({ from: baseNow.toISOString(), to: end.toISOString() });
  return events.find((event) => event.allDay || new Date(event.end) > baseNow);
}

export async function getUpcomingCalendarEvents(hours = 24): Promise<CalendarEvent[]> {
  const baseNow = now();
  const end = new Date(baseNow.getTime() + hours * 60 * 60 * 1000);
  return listCalendarEvents({ from: baseNow.toISOString(), to: end.toISOString() });
}

export async function getUpcomingReminder(windowMinutes = 30): Promise<CalendarEvent | undefined> {
  const baseNow = now();
  const end = new Date(baseNow.getTime() + windowMinutes * 60 * 1000);
  const events = await listCalendarEvents({ from: baseNow.toISOString(), to: end.toISOString() });
  return events.find((event) => {
    if (event.allDay) return false;
    const start = new Date(event.start).getTime();
    return start >= baseNow.getTime() && start <= end.getTime();
  });
}

export function getNowIso(): string {
  return now().toISOString();
}

export async function isFreeAt(iso: string): Promise<{ free: boolean; conflicting?: CalendarEvent }> {
  const point = new Date(iso);
  const start = new Date(point.getTime() - 12 * 60 * 60 * 1000);
  const end = new Date(point.getTime() + 12 * 60 * 60 * 1000);
  const events = await listCalendarEvents({ from: start.toISOString(), to: end.toISOString() });
  const conflicting = events.find((event) => {
    if (event.allDay) return true;
    const eventStart = new Date(event.start).getTime();
    const eventEnd = new Date(event.end).getTime();
    const value = point.getTime();
    return value >= eventStart && value < eventEnd;
  });
  return conflicting ? { free: false, conflicting } : { free: true };
}

export async function getScheduleContext(): Promise<{ now: string; nextEvent?: CalendarEvent; hasUpcomingSoon: boolean; today: CalendarSummary }> {
  const today = await getCalendarTodaySummary();
  const reminder = await getUpcomingReminder(30);
  return {
    now: getNowIso(),
    nextEvent: today.nextEvent,
    hasUpcomingSoon: Boolean(reminder),
    today,
  };
}
