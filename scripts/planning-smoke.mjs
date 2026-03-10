import fs from 'node:fs';
import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3112);
const baseUrl = `http://127.0.0.1:${port}`;
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} failed: ${response.status} ${text}`);
  return body;
}
function assert(condition, message) { if (!condition) throw new Error(message); }
async function waitForHealth(retries = 30) {
  for (let i = 0; i < retries; i += 1) {
    try { const health = await request('/health'); if (health?.ok) return; } catch {}
    await sleep(250);
  }
  throw new Error(`Server did not become healthy on port ${port}`);
}
async function main() {
  try { fs.unlinkSync('./.data/notion-mock.json'); } catch {}
  const child = spawn('node', ['dist/server.js'], { env: { ...process.env, PORT: String(port), NOTION_MOCK: 'true', CALENDAR_SCHEDULING_MOCK: 'true' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let serverOutput = '';
  child.stdout.on('data', (c) => { serverOutput += c.toString(); });
  child.stderr.on('data', (c) => { serverOutput += c.toString(); });
  try {
    await waitForHealth();
    const result = await request('/planning/slices', { method: 'POST', body: JSON.stringify({ title: 'Refine Gmail triage', status: 'In Progress', area: 'Product', priority: 'P1', owner: 'Alice', notes: 'Reduce false positives from newsletters', schedule: { from: '2026-03-11T02:00:00.000Z', to: '2026-03-11T04:00:00.000Z', description: 'Focused triage improvement block', eventColor: '10' } }) });
    assert(result.project.mode === 'mock', 'Expected mock Notion project creation');
    assert(result.schedule.mode === 'mock', 'Expected mock schedule creation');
    console.log(`Planning smoke test passed on ${baseUrl}`);
  } finally {
    child.kill('SIGTERM');
    await sleep(200);
    if (serverOutput.trim()) { console.log('\nServer output:'); console.log(serverOutput.trim()); }
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
