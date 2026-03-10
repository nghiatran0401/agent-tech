import fs from 'node:fs';
import path from 'node:path';

interface CalendarReminderState {
  remindedEventIds: Record<string, string>;
}

const dataDir = path.resolve(process.cwd(), '.data');
const stateFile = path.join(dataDir, 'calendar-state.json');

function ensureStore() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(stateFile)) fs.writeFileSync(stateFile, JSON.stringify({ remindedEventIds: {} }, null, 2) + '\n', 'utf8');
}

function readState(): CalendarReminderState {
  ensureStore();
  return JSON.parse(fs.readFileSync(stateFile, 'utf8')) as CalendarReminderState;
}

function writeState(state: CalendarReminderState) {
  ensureStore();
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

export function wasEventReminded(eventId: string): boolean {
  return Boolean(readState().remindedEventIds[eventId]);
}

export function markEventReminded(eventId: string, at: string) {
  const state = readState();
  state.remindedEventIds[eventId] = at;
  writeState(state);
}
