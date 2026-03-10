import fs from 'node:fs';
import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3102);
const baseUrl = `http://127.0.0.1:${port}`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(path) {
  const response = await fetch(`${baseUrl}${path}`);
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(`GET ${path} failed: ${response.status} ${text}`);
  return body;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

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
  try { fs.unlinkSync('./.data/calendar-state.json'); } catch {}

  const child = spawn('node', ['dist/server.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      CALENDAR_MOCK_FILE: './scripts/calendar-mock.json',
      CALENDAR_FAKE_NOW: '2026-03-10T05:00:00.000Z',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverOutput = '';
  child.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  child.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

  try {
    await waitForHealth();

    const today = await request('/calendar/today');
    assert(today.summary.totalEvents === 3, 'Expected 3 events for today');
    assert(today.summary.upcomingCount === 2, 'Expected 2 upcoming events after fake now');
    assert(today.summary.nextEvent?.summary === 'Product planning', 'Expected Product planning to be next');

    const next = await request('/calendar/next');
    assert(next.event?.summary === 'Product planning', 'Expected next event endpoint to return Product planning');

    const agenda = await request('/calendar/morning-agenda');
    assert(Array.isArray(agenda.text) && agenda.text.length >= 2, 'Expected morning agenda lines');

    const upcoming = await request('/calendar/upcoming?hours=6');
    assert(upcoming.events.length === 2, 'Expected 2 upcoming events in the next 6 hours');

    const reminder = await request('/calendar/reminder?minutes=45');
    assert(reminder.event?.summary === 'Product planning', 'Expected reminder window to catch Product planning');

    const proactive1 = await request('/calendar/proactive-check?minutes=45');
    assert(proactive1.shouldNotify === true, 'Expected proactive check to emit a reminder the first time');
    assert(proactive1.event?.summary === 'Product planning', 'Expected proactive reminder to target Product planning');

    const proactive2 = await request('/calendar/proactive-check?minutes=45');
    assert(proactive2.shouldNotify === false, 'Expected proactive check to suppress duplicate reminder');

    const freeAt = await request('/calendar/free-at?at=2026-03-10T05:45:00.000Z');
    assert(freeAt.free === false, 'Expected 12:45 local to be busy during Product planning');

    const context = await request('/calendar/context');
    assert(typeof context.text === 'string' && context.text.length > 0, 'Expected schedule context text');

    console.log(`Calendar smoke test passed on ${baseUrl}`);
  } finally {
    child.kill('SIGTERM');
    await sleep(200);
    if (!child.killed) child.kill('SIGKILL');
    if (serverOutput.trim()) {
      console.log('\nServer output:');
      console.log(serverOutput.trim());
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
