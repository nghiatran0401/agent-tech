import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { TaskEvent, TaskEventType } from '../types/task-event';

const dataDir = path.resolve(process.cwd(), '.data');
const eventsFile = path.join(dataDir, 'task-events.json');

function ensureStore() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(eventsFile)) fs.writeFileSync(eventsFile, '[]\n', 'utf8');
}

function readEvents(): TaskEvent[] {
  ensureStore();
  return JSON.parse(fs.readFileSync(eventsFile, 'utf8')) as TaskEvent[];
}

function writeEvents(events: TaskEvent[]) {
  ensureStore();
  fs.writeFileSync(eventsFile, JSON.stringify(events, null, 2) + '\n', 'utf8');
}

export function addTaskEvent(taskId: string, type: TaskEventType, message: string): TaskEvent {
  const event: TaskEvent = {
    id: randomUUID(),
    taskId,
    type,
    message,
    createdAt: new Date().toISOString(),
  };

  const events = readEvents();
  events.push(event);
  writeEvents(events);
  return event;
}

export function listTaskEvents(taskId: string): TaskEvent[] {
  return readEvents()
    .filter((event) => event.taskId === taskId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
