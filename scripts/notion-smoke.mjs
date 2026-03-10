import fs from 'node:fs';
import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3105);
const baseUrl = `http://127.0.0.1:${port}`;

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} failed: ${response.status} ${text}`);
  return body;
}
function assert(condition, message) { if (!condition) throw new Error(message); }
async function waitForHealth(retries = 30) {
  for (let i = 0; i < retries; i += 1) {
    try {
      const health = await request('/health');
      if (health?.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Server did not become healthy on port ${port}`);
}

async function main() {
  try { fs.unlinkSync('./.data/notion-mock.json'); } catch {}
  const child = spawn('node', ['dist/server.js'], {
    env: { ...process.env, PORT: String(port), NOTION_MOCK: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverOutput = '';
  child.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  child.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });
  try {
    await waitForHealth();
    const project = await request('/notion/project-items', { method: 'POST', body: JSON.stringify({ title: 'Calendar behavior layer', status: 'Done', area: 'Calendar', priority: 'P1', owner: 'Alice', githubRef: 'main', notes: 'Validated against real Google Calendar' }) });
    assert(project.mode === 'mock', 'Expected mock project item creation');
    const decision = await request('/notion/decisions', { method: 'POST', body: JSON.stringify({ title: 'Use Notion as project planning system', context: 'Need one place for roadmap and progress', decision: 'Notion is the source of truth for planning', consequence: 'Calendar only holds scheduled blocks' }) });
    assert(decision.mode === 'mock', 'Expected mock decision creation');
    const progress = await request('/notion/progress', { method: 'POST', body: JSON.stringify({ title: 'Slack + Calendar slices complete', summary: 'Completed Slack plumbing and Calendar behavior layer', githubRef: 'main' }) });
    assert(progress.mode === 'mock', 'Expected mock progress creation');
    console.log(`Notion smoke test passed on ${baseUrl}`);
  } finally {
    child.kill('SIGTERM');
    await sleep(200);
    if (serverOutput.trim()) {
      console.log('\nServer output:');
      console.log(serverOutput.trim());
    }
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
