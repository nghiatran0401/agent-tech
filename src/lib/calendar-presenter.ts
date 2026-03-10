import { CalendarEvent, CalendarSummary } from '../types/calendar';

function hhmm(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: process.env.TZ || 'Asia/Saigon' });
}

function localDateYmd(date: Date): string {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ || 'Asia/Saigon', year: 'numeric', month: '2-digit', day: '2-digit' });
  return fmt.format(date);
}

export function formatCalendarEvent(event: CalendarEvent): string {
  const timePart = event.allDay ? 'all-day' : `${hhmm(event.start)}-${hhmm(event.end)}`;
  return [timePart, event.summary, event.location ? `@ ${event.location}` : undefined].filter(Boolean).join(' | ');
}

export function formatCalendarSummary(summary: CalendarSummary): string {
  const next = summary.nextEvent ? `next:${formatCalendarEvent(summary.nextEvent)}` : 'next:none';
  return `date:${summary.date} | total:${summary.totalEvents} | upcoming:${summary.upcomingCount} | ${next}`;
}

export function currentLocalDateYmd(): string {
  return localDateYmd(new Date(process.env.CALENDAR_FAKE_NOW || Date.now()));
}

export function formatMorningAgenda(summary: CalendarSummary): string[] {
  const lines: string[] = [];
  lines.push(`Today: ${summary.totalEvents} event(s), ${summary.upcomingCount} upcoming.`);
  if (summary.nextEvent) {
    lines.push(`Next: ${formatCalendarEvent(summary.nextEvent)}`);
  } else {
    lines.push('Next: none.');
  }
  if (summary.freeBlocks.length > 0) {
    const first = summary.freeBlocks[0];
    lines.push(`First free block: ${hhmm(first.start)}-${hhmm(first.end)}`);
  } else {
    lines.push('No clear free block today.');
  }
  return lines;
}

export function formatAvailabilityText(free: boolean, conflicting?: CalendarEvent): string {
  if (free) return 'You are free at that time.';
  if (conflicting?.allDay) return `Not free: ${conflicting.summary} (all-day).`;
  return `Not free: ${formatCalendarEvent(conflicting!)}`;
}

export function formatScheduleContextText(context: { nextEvent?: CalendarEvent; hasUpcomingSoon: boolean; today: CalendarSummary }): string {
  if (context.hasUpcomingSoon && context.nextEvent) {
    return `Upcoming soon: ${formatCalendarEvent(context.nextEvent)}`;
  }
  if (context.nextEvent) {
    return `Next event: ${formatCalendarEvent(context.nextEvent)}`;
  }
  return `No upcoming events. Total today: ${context.today.totalEvents}.`;
}
