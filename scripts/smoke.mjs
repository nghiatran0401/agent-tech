import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3001);
const baseUrl = `http://127.0.0.1:${port}`;
const signingSecret = process.env.SLACK_SIGNING_SECRET || 'smoke-signing-secret';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function signSlackBody(body) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const base = `v0:${timestamp}:${body}`;
  const digest = crypto.createHmac('sha256', signingSecret).update(base).digest('hex');
  return {
    'x-slack-request-timestamp': timestamp,
    'x-slack-signature': `v0=${digest}`,
  };
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });

  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }

  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${path} failed: ${response.status} ${text}`);
  }

  return body;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForHealth(retries = 30) {
  for (let i = 0; i < retries; i += 1) {
    try {
      const health = await request('/health');
      if (health?.ok) return health;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Server did not become healthy on port ${port}`);
}

async function main() {
  const child = spawn('node', ['dist/server.js'], {
    env: { ...process.env, PORT: String(port), SLACK_SIGNING_SECRET: signingSecret },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverOutput = '';
  child.stdout.on('data', (chunk) => {
    serverOutput += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    serverOutput += chunk.toString();
  });

  try {
    await waitForHealth();

    const casual = await request('/slack/classify', {
      method: 'POST',
      body: JSON.stringify({ text: 'hey there' }),
    });
    assert(casual.taskLike === false, 'Expected casual message to be non-task-like');

    const taskLike = await request('/slack/classify', {
      method: 'POST',
      body: JSON.stringify({ text: 'Bob please implement the Slack webhook handler' }),
    });
    assert(taskLike.taskLike === true, 'Expected implementation request to be task-like');

    const challengeBody = JSON.stringify({
      type: 'url_verification',
      challenge: 'smoke-challenge',
    });
    const challenge = await request('/slack/events', {
      method: 'POST',
      headers: signSlackBody(challengeBody),
      body: challengeBody,
    });
    assert(challenge.challenge === 'smoke-challenge', 'Expected Slack challenge response');

    const eventId = `EvSmoke${Date.now()}`;
    const eventBody = JSON.stringify({
      type: 'event_callback',
      event_id: eventId,
      event: {
        type: 'message',
        text: 'Bob please implement the Slack webhook handler',
        user: 'U_SMOKE',
        channel: 'D_SMOKE',
        thread_ts: '1710000000.123456',
      },
    });
    const created = await request('/slack/events', {
      method: 'POST',
      headers: signSlackBody(eventBody),
      body: eventBody,
    });

    assert(created.created === true, 'Expected Slack event intake to create a task');
    assert(created.taskId, 'Expected Slack event intake to return taskId');
    assert(created.replyTarget?.channelId === 'D_SMOKE', 'Expected reply target channel to be preserved');
    assert(created.replyTarget?.threadTs === '1710000000.123456', 'Expected reply target thread to be preserved');
    assert(created.planning?.projectMode === 'mock', 'Expected Slack intake to create a mock planning item');
    assert(created.delivery?.mode === 'skipped', 'Expected outbound Slack delivery to be skipped in smoke mode');

    const duplicate = await request('/slack/events', {
      method: 'POST',
      headers: signSlackBody(eventBody),
      body: eventBody,
    });
    assert(duplicate.duplicate === true, 'Expected duplicate Slack event to be ignored');
    assert(duplicate.taskId === created.taskId, 'Expected duplicate response to reference original task');
    assert(duplicate.replyTarget?.threadTs === '1710000000.123456', 'Expected duplicate response to preserve thread target');
    assert(duplicate.delivery?.mode === 'skipped', 'Expected duplicate outbound Slack delivery to be skipped in smoke mode');

    const orchestrated = await request(`/tasks/${created.taskId}/orchestrate`, {
      method: 'POST',
    });
    assert(orchestrated.task.status === 'in_progress', 'Expected orchestrate to move task to in_progress');
    assert(orchestrated.delivery?.mode === 'skipped', 'Expected progress Slack delivery to be skipped in smoke mode');

    const completed = await request(`/tasks/${created.taskId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ summary: 'Smoke test completion summary' }),
    });
    assert(completed.task.status === 'done', 'Expected complete to move task to done');
    assert(completed.delivery?.mode === 'skipped', 'Expected completion Slack delivery to be skipped in smoke mode');

    console.log(`Smoke test passed on ${baseUrl}`);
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
