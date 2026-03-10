export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  allDay: boolean;
  location?: string;
  calendarId?: string;
}

export interface CalendarSummary {
  date: string;
  totalEvents: number;
  upcomingCount: number;
  nextEvent?: CalendarEvent;
  events: CalendarEvent[];
  freeBlocks: Array<{ start: string; end: string }>;
}
