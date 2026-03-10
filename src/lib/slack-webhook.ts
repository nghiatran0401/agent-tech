import { createTaskFromSlackMessage } from './slack-bridge';
import { SlackTaskResponse } from '../types/slack';
import { getSlackEventRecord, saveSlackEventRecord } from './slack-event-store';

export interface SlackEventEnvelope {
  token?: string;
  type: 'url_verification' | 'event_callback';
  challenge?: string;
  event_id?: string;
  event?: {
    type?: string;
    text?: string;
    user?: string;
    channel?: string;
    thread_ts?: string;
    bot_id?: string;
    subtype?: string;
  };
}

export type SlackWebhookResult =
  | { ok: true; mode: 'challenge'; challenge: string }
  | { ok: true; mode: 'ignored'; reason: string }
  | { ok: true; mode: 'duplicate'; reason: string; taskId?: string; response?: SlackTaskResponse }
  | { ok: true; mode: 'task'; response: SlackTaskResponse }
  | { ok: false; error: string };

export async function handleSlackWebhook(input: SlackEventEnvelope): Promise<SlackWebhookResult> {
  if (input.type === 'url_verification') {
    if (!input.challenge) {
      return { ok: false, error: 'Missing Slack challenge' };
    }
    return { ok: true, mode: 'challenge', challenge: input.challenge };
  }

  if (input.type !== 'event_callback') {
    return { ok: false, error: `Unsupported Slack envelope type: ${input.type}` };
  }

  const event = input.event;
  if (!event) {
    return { ok: false, error: 'Missing Slack event payload' };
  }

  if (input.event_id) {
    const existing = getSlackEventRecord(input.event_id);
    if (existing) {
      return {
        ok: true,
        mode: 'duplicate',
        reason: 'Slack event already processed',
        taskId: existing.taskId,
        response: {
          reply: existing.created && existing.taskId
            ? `Already processed Slack event for task:${existing.taskId.slice(0, 8)}`
            : 'Already processed Slack event.',
          taskId: existing.taskId,
          created: false,
          replyTarget: {
            channelId: event.channel,
            threadTs: event.thread_ts,
            replyBroadcast: false,
          },
        },
      };
    }
  }

  if (event.type !== 'message') {
    return { ok: true, mode: 'ignored', reason: `Ignoring Slack event type ${event.type ?? 'unknown'}` };
  }

  if (event.bot_id || event.subtype) {
    return { ok: true, mode: 'ignored', reason: 'Ignoring bot/system Slack message' };
  }

  if (!event.text?.trim()) {
    return { ok: true, mode: 'ignored', reason: 'Ignoring empty Slack message' };
  }

  const response = await createTaskFromSlackMessage({
    text: event.text,
    userId: event.user,
    channelId: event.channel,
    threadTs: event.thread_ts,
    botName: 'alice',
  });

  if (input.event_id) {
    saveSlackEventRecord({
      eventId: input.event_id,
      taskId: response.taskId,
      created: response.created,
      createdAt: new Date().toISOString(),
    });
  }

  return { ok: true, mode: 'task', response };
}
