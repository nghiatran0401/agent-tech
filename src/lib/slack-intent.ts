import { SlackTaskMessage } from '../types/slack';

const TASK_PATTERNS = [
  /\b(build|implement|fix|debug|refactor|create|add|update|plan|research|investigate|set up|setup)\b/i,
  /\bplease\b/i,
  /\bcan you\b/i,
  /\bneed you to\b/i,
  /\btask\b/i,
];

const CASUAL_PATTERNS = [
  /^(hi|hello|hey|yo)\b/i,
  /\bhow are you\b/i,
  /^thanks\b/i,
  /^ok\b/i,
];

export function isTaskLikeSlackMessage(input: SlackTaskMessage): boolean {
  const text = input.text.trim();
  if (!text) return false;
  if (CASUAL_PATTERNS.some((pattern) => pattern.test(text))) return false;
  return TASK_PATTERNS.some((pattern) => pattern.test(text));
}
