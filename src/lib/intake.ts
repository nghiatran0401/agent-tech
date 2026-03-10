import { IntakeRequest, IntakeResult } from '../types/intake';

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function inferPriority(text: string): IntakeResult['priority'] {
  const lower = text.toLowerCase();
  if (/(urgent|asap|immediately|critical|blocker)/.test(lower)) return 'urgent';
  if (/(important|today|soon|high priority)/.test(lower)) return 'high';
  if (/(later|someday|low priority)/.test(lower)) return 'low';
  return 'medium';
}

function inferAssignedAgent(text: string): IntakeResult['assignedAgent'] {
  const lower = text.toLowerCase();
  if (/(build|implement|code|bug|fix|refactor|api|backend|frontend)/.test(lower)) return 'bob';
  if (/(research|compare|investigate)/.test(lower)) return 'research';
  if (/(infra|ops|deploy|cron|gateway|runtime)/.test(lower)) return 'ops';
  if (/(plan|triage|organize|coordinate)/.test(lower)) return 'alice';
  return 'unassigned';
}

export function intakeToTask(input: IntakeRequest): IntakeResult {
  const text = normalizeWhitespace(input.text);
  const title = text.length <= 80 ? text : `${text.slice(0, 77)}...`;
  const sourceParts: string[] = [input.source];
  if (input.actor) sourceParts.push(`actor:${input.actor}`);
  if (input.channel) sourceParts.push(`channel:${input.channel}`);

  return {
    title,
    description: text,
    assignedAgent: inferAssignedAgent(text),
    priority: inferPriority(text),
    status: 'triaged',
    source: sourceParts.join('|'),
  };
}
