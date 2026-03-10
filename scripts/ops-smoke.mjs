import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3106);
const baseUrl = `http://127.0.0.1:${port}`;
const tempRepo = './.tmp/ops-smoke-repo';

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
function sh(cmd, cwd) { execFileSync('bash', ['-lc', cmd], { cwd, stdio: 'ignore' }); }

async function main() {
  fs.rmSync(tempRepo, { recursive: true, force: true });
  fs.mkdirSync(tempRepo, { recursive: true });
  sh('git init -b main', tempRepo);
  sh("git config user.name 'OpenClaw'", tempRepo);
  sh("git config user.email 'openclaw@example.com'", tempRepo);
  fs.writeFileSync(`${tempRepo}/README.md`, '# ops smoke\n');
  sh('git add -A && git commit -m "chore: init"', tempRepo);
  fs.writeFileSync(`${tempRepo}/README.md`, '# ops smoke\n\nupdated\n');

  const child = spawn('node', ['dist/server.js'], {
    env: { ...process.env, PORT: String(port), CALENDAR_SCHEDULING_MOCK: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverOutput = '';
  child.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  child.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });
  try {
    await waitForHealth();
    const github = await request('/github/update', { method: 'POST', body: JSON.stringify({ repoPath: tempRepo, commitMessage: 'feat: smoke ops update', push: false, notifyText: 'Pushed feature slice.' }) });
    assert(github.branch === 'main', 'Expected branch main');
    assert(github.pushed === false, 'Expected no push in smoke test');
    assert(typeof github.commitSha === 'string' && github.commitSha.length > 0, 'Expected commit sha');

    const workBlock = await request('/calendar/work-blocks', { method: 'POST', body: JSON.stringify({ summary: 'Feature slice: ops integration', from: '2026-03-11T02:00:00.000Z', to: '2026-03-11T04:00:00.000Z', description: 'Planned implementation block', eventColor: '7' }) });
    assert(workBlock.mode === 'mock', 'Expected mock calendar scheduling');
    assert(workBlock.event.summary === 'Feature slice: ops integration', 'Expected work block summary');

    console.log(`Ops smoke test passed on ${baseUrl}`);
  } finally {
    child.kill('SIGTERM');
    await sleep(200);
    fs.rmSync(tempRepo, { recursive: true, force: true });
    if (serverOutput.trim()) {
      console.log('\nServer output:');
      console.log(serverOutput.trim());
    }
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
