import crypto from 'node:crypto';

const MAX_AGE_SECONDS = 60 * 5;

export function verifySlackSignature(params: {
  signingSecret?: string;
  rawBody: string;
  timestamp?: string;
  signature?: string;
  nowSeconds?: number;
}): { ok: true } | { ok: false; error: string } {
  const { signingSecret, rawBody, timestamp, signature } = params;

  if (!signingSecret) {
    return { ok: true };
  }

  if (!timestamp) {
    return { ok: false, error: 'Missing Slack signature timestamp' };
  }

  if (!signature) {
    return { ok: false, error: 'Missing Slack signature header' };
  }

  const nowSeconds = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const age = Math.abs(nowSeconds - Number(timestamp));
  if (!Number.isFinite(age) || age > MAX_AGE_SECONDS) {
    return { ok: false, error: 'Slack signature timestamp is too old or invalid' };
  }

  const base = `v0:${timestamp}:${rawBody}`;
  const digest = crypto.createHmac('sha256', signingSecret).update(base).digest('hex');
  const expected = `v0=${digest}`;

  const actualBuffer = Buffer.from(signature, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');

  if (actualBuffer.length !== expectedBuffer.length) {
    return { ok: false, error: 'Invalid Slack signature' };
  }

  const valid = crypto.timingSafeEqual(actualBuffer, expectedBuffer);
  if (!valid) {
    return { ok: false, error: 'Invalid Slack signature' };
  }

  return { ok: true };
}
