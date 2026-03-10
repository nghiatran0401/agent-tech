import fs from 'node:fs';
import path from 'node:path';

export interface SlackEventRecord {
  eventId: string;
  taskId?: string;
  created: boolean;
  createdAt: string;
}

const dataDir = path.resolve(process.cwd(), '.data');
const eventsFile = path.join(dataDir, 'slack-events.json');

function ensureStore() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(eventsFile)) fs.writeFileSync(eventsFile, '[]\n', 'utf8');
}

function readRecords(): SlackEventRecord[] {
  ensureStore();
  return JSON.parse(fs.readFileSync(eventsFile, 'utf8')) as SlackEventRecord[];
}

function writeRecords(records: SlackEventRecord[]) {
  ensureStore();
  fs.writeFileSync(eventsFile, JSON.stringify(records, null, 2) + '\n', 'utf8');
}

export function getSlackEventRecord(eventId: string): SlackEventRecord | undefined {
  return readRecords().find((record) => record.eventId === eventId);
}

export function saveSlackEventRecord(record: SlackEventRecord): SlackEventRecord {
  const records = readRecords();
  const existingIndex = records.findIndex((item) => item.eventId === record.eventId);
  if (existingIndex >= 0) {
    records[existingIndex] = record;
  } else {
    records.push(record);
  }
  writeRecords(records);
  return record;
}
