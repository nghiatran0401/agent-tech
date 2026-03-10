import { SlackMessagePostResult, SlackReplyTarget, SlackTaskResponse } from '../types/slack';

export type SlackDeliveryResult =
  | { ok: true; mode: 'sent'; channelId: string; threadTs?: string; ts?: string }
  | { ok: true; mode: 'skipped'; reason: string }
  | { ok: false; error: string };

function resolveToken(botName?: 'alice' | 'bob'): string | undefined {
  if (botName === 'bob') return process.env.SLACK_BOT_TOKEN_BOB;
  return process.env.SLACK_BOT_TOKEN_ALICE;
}

function shouldSendReplies(): boolean {
  return process.env.SLACK_ENABLE_OUTBOUND === 'true';
}

function apiBaseUrl(): string {
  return process.env.SLACK_API_BASE_URL || 'https://slack.com/api';
}

function buildPayload(target: SlackReplyTarget | undefined, response: SlackTaskResponse) {
  if (!target?.channelId) {
    return undefined;
  }

  return {
    channel: target.channelId,
    text: response.reply,
    thread_ts: target.threadTs,
    reply_broadcast: target.replyBroadcast ?? false,
  };
}

export async function deliverSlackReply(params: {
  response: SlackTaskResponse;
  botName?: 'alice' | 'bob';
}): Promise<SlackDeliveryResult> {
  if (!shouldSendReplies()) {
    return { ok: true, mode: 'skipped', reason: 'Slack outbound delivery disabled' };
  }

  const payload = buildPayload(params.response.replyTarget, params.response);
  if (!payload) {
    return { ok: true, mode: 'skipped', reason: 'Missing Slack reply target' };
  }

  const token = resolveToken(params.botName);
  if (!token) {
    return { ok: true, mode: 'skipped', reason: 'Missing Slack bot token' };
  }

  const result = await fetch(`${apiBaseUrl()}/chat.postMessage`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json; charset=utf-8',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await result.json() as SlackMessagePostResult;
  if (!result.ok || !data.ok) {
    return { ok: false, error: data.error || `Slack API request failed with status ${result.status}` };
  }

  return {
    ok: true,
    mode: 'sent',
    channelId: data.channel || payload.channel,
    threadTs: payload.thread_ts,
    ts: data.ts,
  };
}
