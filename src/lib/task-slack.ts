import { Task } from '../types/task';
import { SlackTaskResponse } from '../types/slack';
import { formatSlackTaskUpdated } from './task-presenter';

function parseSource(source: string) {
  const entries = source.split('|').map((part) => part.trim()).filter(Boolean);
  const parsed: Record<string, string> = {};

  for (const entry of entries) {
    const [key, ...rest] = entry.split(':');
    if (!key || rest.length === 0) continue;
    parsed[key] = rest.join(':');
  }

  return parsed;
}

export function slackResponseForTaskUpdate(task: Task, reply: string): SlackTaskResponse | undefined {
  if (!task.source.startsWith('slack|')) return undefined;

  const meta = parseSource(task.source);
  return {
    reply,
    taskId: task.id,
    taskRef: task.id.slice(0, 8),
    status: task.status,
    assignedAgent: task.assignedAgent,
    created: false,
    replyTarget: {
      channelId: meta.channel,
      threadTs: meta.thread || undefined,
      replyBroadcast: false,
    },
  };
}

export function slackResponseForTaskProgress(task: Task): SlackTaskResponse | undefined {
  return slackResponseForTaskUpdate(task, `Started ${formatSlackTaskUpdated(task)}`);
}

export function slackResponseForTaskDone(task: Task): SlackTaskResponse | undefined {
  return slackResponseForTaskUpdate(task, `Completed ${formatSlackTaskUpdated(task)}`);
}
