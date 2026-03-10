import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3109);
const baseUrl = `http://127.0.0.1:${port}`;
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function request(path) {
  const response = await fetch(`${baseUrl}${path}`);
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(`GET ${path} failed: ${response.status} ${text}`);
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
  const child = spawn('node', ['dist/server.js'], { env: { ...process.env, PORT: String(port), GMAIL_MOCK_FILE: './scripts/gmail-mock.json' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let serverOutput = '';
  child.stdout.on('data', (c) => { serverOutput += c.toString(); });
  child.stderr.on('data', (c) => { serverOutput += c.toString(); });
  try {
    await waitForHealth();
    const summary = await request('/gmail/summary');
    assert(summary.summary.total === 2, 'Expected 2 inbox threads');
    assert(summary.summary.urgentCount === 1, 'Expected 1 urgent candidate');
    const urgent = await request('/gmail/urgent');
    assert(urgent.threads.length === 1, 'Expected one urgent thread');
    const search = await request('/gmail/search?query=in:inbox&max=5');
    assert(search.threads.length === 2, 'Expected two threads from search');
    console.log(`Gmail smoke test passed on ${baseUrl}`);
  } finally {
    child.kill('SIGTERM');
    await sleep(200);
    if (serverOutput.trim()) { console.log('\nServer output:'); console.log(serverOutput.trim()); }
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
