import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), '.data');
const mockFile = path.join(dataDir, 'notion-mock.json');

function ensureStore() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(mockFile)) fs.writeFileSync(mockFile, JSON.stringify({ projectItems: [], decisions: [], progress: [] }, null, 2) + '\n', 'utf8');
}

export function readNotionMock() {
  ensureStore();
  return JSON.parse(fs.readFileSync(mockFile, 'utf8')) as {
    projectItems: any[];
    decisions: any[];
    progress: any[];
  };
}

export function writeNotionMock(data: { projectItems: any[]; decisions: any[]; progress: any[] }) {
  ensureStore();
  fs.writeFileSync(mockFile, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
