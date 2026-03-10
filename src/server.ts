import express from 'express';
import type { Request } from 'express';
import { z } from 'zod';
import { createTask, getTask, listTasks, updateTask } from './lib/task-store';
import { intakeToTask } from './lib/intake';
import { addTaskEvent, listTaskEvents } from './lib/task-events';
import { addTaskNote, assignTask, changeTaskStatus } from './lib/task-actions';
import { completeTask, orchestrateTask } from './lib/orchestrator';
import { createTaskFromSlackMessage } from './lib/slack-bridge';
import { isTaskLikeSlackMessage } from './lib/slack-intent';
import { handleSlackWebhook } from './lib/slack-webhook';
import { verifySlackSignature } from './lib/slack-signature';
import { deliverSlackReply } from './lib/slack-delivery';
import { slackResponseForTaskDone, slackResponseForTaskProgress } from './lib/task-slack';
import { formatAvailabilityText, formatCalendarEvent, formatCalendarSummary, formatMorningAgenda, formatScheduleContextText } from './lib/calendar-presenter';
import { getCalendarTodaySummary, getNextCalendarEvent, getScheduleContext, getUpcomingCalendarEvents, getUpcomingReminder, isFreeAt } from './lib/calendar-service';
import { markEventReminded, wasEventReminded } from './lib/calendar-state';
import { createDecision, createProgressUpdate, createProjectItem } from './lib/notion-service';
import { runGitHubUpdate } from './lib/github-service';
import { scheduleWorkBlock } from './lib/scheduling-service';
import { formatGmailSummary, formatGmailThread } from './lib/gmail-presenter';
import { getInboxSummary, getUrgentThreads, searchInbox } from './lib/gmail-service';
import { planSlice } from './lib/planning-service';

const app = express();
app.use(express.json({
  verify: (req, _res, buf) => {
    (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
  },
}));

const createTaskSchema = z.object({ title: z.string().min(1), description: z.string().optional(), source: z.string().optional(), priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(), assignedAgent: z.enum(['alice', 'bob', 'research', 'ops', 'unassigned']).optional() });
const updateTaskSchema = z.object({ title: z.string().min(1).optional(), description: z.string().optional(), source: z.string().optional(), status: z.enum(['todo', 'triaged', 'in_progress', 'review', 'done', 'blocked']).optional(), priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(), assignedAgent: z.enum(['alice', 'bob', 'research', 'ops', 'unassigned']).optional() });
const intakeSchema = z.object({ text: z.string().min(1), source: z.enum(['slack', 'manual', 'api']).default('slack'), actor: z.string().optional(), channel: z.string().optional() });
const statusSchema = z.object({ status: z.enum(['todo', 'triaged', 'in_progress', 'review', 'done', 'blocked']) });
const assignSchema = z.object({ assignedAgent: z.enum(['alice', 'bob', 'research', 'ops', 'unassigned']) });
const noteSchema = z.object({ message: z.string().min(1) });
const completeSchema = z.object({ summary: z.string().min(1) });
const slackSchema = z.object({ text: z.string().min(1), userId: z.string().optional(), channelId: z.string().optional(), threadTs: z.string().optional(), botName: z.enum(['alice', 'bob']).optional() });
const slackWebhookSchema = z.object({
  token: z.string().optional(),
  type: z.enum(['url_verification', 'event_callback']),
  challenge: z.string().optional(),
  event_id: z.string().optional(),
  event: z.object({
    type: z.string().optional(),
    text: z.string().optional(),
    user: z.string().optional(),
    channel: z.string().optional(),
    thread_ts: z.string().optional(),
    bot_id: z.string().optional(),
    subtype: z.string().optional(),
  }).optional(),
});
const upcomingQuerySchema = z.object({ hours: z.coerce.number().int().min(1).max(168).default(24) });
const reminderQuerySchema = z.object({ minutes: z.coerce.number().int().min(1).max(240).default(30) });
const freeAtQuerySchema = z.object({ at: z.string().datetime() });
const notionProjectSchema = z.object({
  title: z.string().min(1),
  status: z.enum(['Backlog', 'Ready', 'In Progress', 'Blocked', 'Review', 'Done']),
  area: z.enum(['Slack', 'Calendar', 'Notion', 'GitHub', 'Infra', 'Product']),
  priority: z.enum(['P0', 'P1', 'P2', 'P3']),
  owner: z.string().optional(),
  plannedDate: z.string().optional(),
  githubRef: z.string().optional(),
  notes: z.string().optional(),
});
const notionDecisionSchema = z.object({
  title: z.string().min(1),
  context: z.string().min(1),
  decision: z.string().min(1),
  consequence: z.string().optional(),
  date: z.string().optional(),
});
const notionProgressSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  githubRef: z.string().optional(),
});
const githubUpdateSchema = z.object({
  repoPath: z.string().optional(),
  branch: z.string().optional(),
  commitMessage: z.string().min(1),
  notifyText: z.string().optional(),
  push: z.boolean().default(false),
});
const workBlockSchema = z.object({
  summary: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  description: z.string().optional(),
  eventColor: z.string().optional(),
});
const gmailQuerySchema = z.object({ query: z.string().default('in:inbox newer_than:7d'), max: z.coerce.number().int().min(1).max(50).default(10) });
const planningSchema = z.object({
  title: z.string().min(1),
  status: z.enum(['Backlog', 'Ready', 'In Progress', 'Blocked', 'Review', 'Done']),
  area: z.enum(['Slack', 'Calendar', 'Notion', 'GitHub', 'Infra', 'Product']),
  priority: z.enum(['P0', 'P1', 'P2', 'P3']),
  owner: z.string().optional(),
  notes: z.string().optional(),
  githubRef: z.string().optional(),
  schedule: z.object({
    from: z.string().min(1),
    to: z.string().min(1),
    description: z.string().optional(),
    eventColor: z.string().optional(),
  }).optional(),
});

app.get('/health', (_req, res) => res.json({ ok: true, service: 'agent-tech', version: '0.1.0' }));
app.get('/calendar/today', async (_req, res) => {
  try {
    const summary = await getCalendarTodaySummary();
    return res.json({ summary, text: formatCalendarSummary(summary), events: summary.events.map(formatCalendarEvent) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load calendar summary' });
  }
});
app.get('/calendar/next', async (_req, res) => {
  try {
    const event = await getNextCalendarEvent();
    return res.json({ event, text: event ? formatCalendarEvent(event) : 'No upcoming event found.' });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load next event' });
  }
});
app.get('/calendar/morning-agenda', async (_req, res) => {
  try {
    const summary = await getCalendarTodaySummary();
    return res.json({ summary, text: formatMorningAgenda(summary) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load morning agenda' });
  }
});
app.get('/calendar/upcoming', async (req, res) => {
  const parsed = upcomingQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid upcoming query', details: parsed.error.flatten() });
  try {
    const events = await getUpcomingCalendarEvents(parsed.data.hours);
    return res.json({ hours: parsed.data.hours, events, text: events.map(formatCalendarEvent) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load upcoming events' });
  }
});
app.get('/calendar/reminder', async (req, res) => {
  const parsed = reminderQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid reminder query', details: parsed.error.flatten() });
  try {
    const event = await getUpcomingReminder(parsed.data.minutes);
    return res.json({ minutes: parsed.data.minutes, event, text: event ? `Reminder: ${formatCalendarEvent(event)}` : 'No event needs a reminder in this window.' });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load reminder window' });
  }
});
app.get('/calendar/proactive-check', async (req, res) => {
  const parsed = reminderQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid proactive-check query', details: parsed.error.flatten() });
  try {
    const event = await getUpcomingReminder(parsed.data.minutes);
    if (!event) return res.json({ shouldNotify: false, reason: 'No upcoming event in reminder window' });
    if (wasEventReminded(event.id)) {
      return res.json({ shouldNotify: false, reason: 'Event was already reminded', event, text: `Already reminded: ${formatCalendarEvent(event)}` });
    }
    markEventReminded(event.id, new Date().toISOString());
    return res.json({ shouldNotify: true, event, text: `Reminder: ${formatCalendarEvent(event)}` });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed proactive calendar check' });
  }
});
app.get('/calendar/free-at', async (req, res) => {
  const parsed = freeAtQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid free-at query', details: parsed.error.flatten() });
  try {
    const result = await isFreeAt(parsed.data.at);
    return res.json({ at: parsed.data.at, ...result, text: formatAvailabilityText(result.free, result.conflicting) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed free-at check' });
  }
});
app.get('/calendar/context', async (_req, res) => {
  try {
    const context = await getScheduleContext();
    return res.json({ ...context, text: formatScheduleContextText(context) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed schedule context check' });
  }
});
app.post('/notion/project-items', async (req, res) => {
  const parsed = notionProjectSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Notion project payload', details: parsed.error.flatten() });
  try {
    const result = await createProjectItem(parsed.data);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create Notion project item' });
  }
});
app.post('/notion/decisions', async (req, res) => {
  const parsed = notionDecisionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Notion decision payload', details: parsed.error.flatten() });
  try {
    const result = await createDecision(parsed.data);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create Notion decision' });
  }
});
app.post('/notion/progress', async (req, res) => {
  const parsed = notionProgressSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Notion progress payload', details: parsed.error.flatten() });
  try {
    const result = await createProgressUpdate(parsed.data);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create Notion progress update' });
  }
});
app.post('/github/update', async (req, res) => {
  const parsed = githubUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid GitHub update payload', details: parsed.error.flatten() });
  try {
    const result = await runGitHubUpdate(parsed.data);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed GitHub update flow' });
  }
});
app.post('/calendar/work-blocks', async (req, res) => {
  const parsed = workBlockSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid work block payload', details: parsed.error.flatten() });
  try {
    const result = await scheduleWorkBlock(parsed.data);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to schedule work block' });
  }
});
app.get('/gmail/summary', async (req, res) => {
  const parsed = gmailQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Gmail query', details: parsed.error.flatten() });
  try {
    const summary = await getInboxSummary(parsed.data.query, parsed.data.max);
    return res.json({ summary, text: formatGmailSummary(summary) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load Gmail summary' });
  }
});
app.get('/gmail/urgent', async (req, res) => {
  const parsed = gmailQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Gmail query', details: parsed.error.flatten() });
  try {
    const threads = await getUrgentThreads(parsed.data.query, parsed.data.max);
    return res.json({ threads, text: threads.map(formatGmailThread) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load urgent Gmail threads' });
  }
});
app.get('/gmail/search', async (req, res) => {
  const parsed = gmailQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Gmail query', details: parsed.error.flatten() });
  try {
    const threads = await searchInbox(parsed.data.query, parsed.data.max);
    return res.json({ threads, text: threads.map(formatGmailThread) });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to search Gmail' });
  }
});
app.post('/planning/slices', async (req, res) => {
  const parsed = planningSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid planning payload', details: parsed.error.flatten() });
  try {
    const result = await planSlice(parsed.data);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed planning flow' });
  }
});
app.get('/tasks', (_req, res) => res.json({ tasks: listTasks() }));
app.get('/tasks/:id', (req, res) => { const task = getTask(req.params.id); if (!task) return res.status(404).json({ error: 'Task not found' }); return res.json({ task }); });
app.get('/tasks/:id/events', (req, res) => { const task = getTask(req.params.id); if (!task) return res.status(404).json({ error: 'Task not found' }); return res.json({ events: listTaskEvents(req.params.id) }); });
app.post('/tasks', (req, res) => { const parsed = createTaskSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid task payload', details: parsed.error.flatten() }); const task = createTask(parsed.data); addTaskEvent(task.id, 'task_created', 'Task created manually'); return res.status(201).json({ task }); });
app.post('/intake', (req, res) => { const parsed = intakeSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid intake payload', details: parsed.error.flatten() }); const derived = intakeToTask(parsed.data); const task = createTask(derived); updateTask(task.id, { status: derived.status }); addTaskEvent(task.id, 'task_created', `Task created from ${parsed.data.source} intake`); addTaskEvent(task.id, 'task_triaged', `Triaged for ${derived.assignedAgent} with ${derived.priority} priority`); return res.status(201).json({ task: getTask(task.id) }); });
app.post('/slack/classify', (req, res) => { const parsed = slackSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid slack payload', details: parsed.error.flatten() }); return res.json({ taskLike: isTaskLikeSlackMessage(parsed.data) }); });
app.post('/slack/intake', async (req, res) => { const parsed = slackSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid slack payload', details: parsed.error.flatten() }); return res.status(201).json(await createTaskFromSlackMessage(parsed.data)); });
app.post('/slack/events', async (req, res) => {
  const rawBody = (req as Request & { rawBody?: string }).rawBody ?? '';
  const signatureCheck = verifySlackSignature({
    signingSecret: process.env.SLACK_SIGNING_SECRET,
    rawBody,
    timestamp: req.header('x-slack-request-timestamp') ?? undefined,
    signature: req.header('x-slack-signature') ?? undefined,
  });
  if (!signatureCheck.ok) return res.status(401).json({ error: signatureCheck.error });

  const parsed = slackWebhookSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid Slack event payload', details: parsed.error.flatten() });

  const result = await handleSlackWebhook(parsed.data);
  if (!result.ok) return res.status(400).json({ error: result.error });
  if (result.mode === 'challenge') return res.json({ challenge: result.challenge });
  if (result.mode === 'ignored') return res.json({ ok: true, ignored: true, reason: result.reason });
  if (result.mode === 'duplicate') {
    const delivery = result.response ? await deliverSlackReply({ response: result.response, botName: 'alice' }) : { ok: true, mode: 'skipped', reason: 'No duplicate response payload' };
    return res.json({ ok: true, duplicate: true, reason: result.reason, taskId: result.taskId, delivery, ...(result.response || {}) });
  }
  const delivery = await deliverSlackReply({ response: result.response, botName: 'alice' });
  return res.status(result.response.created ? 201 : 200).json({ ok: true, delivery, ...result.response });
});
app.post('/tasks/:id/orchestrate', async (req, res) => {
  const task = orchestrateTask(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const slackResponse = slackResponseForTaskProgress(task);
  const delivery = slackResponse ? await deliverSlackReply({ response: slackResponse, botName: 'alice' }) : { ok: true, mode: 'skipped', reason: 'Task is not Slack-backed' };
  return res.json({ task, delivery, events: listTaskEvents(req.params.id) });
});
app.post('/tasks/:id/complete', async (req, res) => {
  const parsed = completeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid completion payload', details: parsed.error.flatten() });
  const task = completeTask(req.params.id, parsed.data.summary);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const slackResponse = slackResponseForTaskDone(task);
  const delivery = slackResponse ? await deliverSlackReply({ response: slackResponse, botName: 'alice' }) : { ok: true, mode: 'skipped', reason: 'Task is not Slack-backed' };
  return res.json({ task, delivery, events: listTaskEvents(req.params.id) });
});
app.patch('/tasks/:id', (req, res) => { const parsed = updateTaskSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid task update payload', details: parsed.error.flatten() }); const task = updateTask(req.params.id, parsed.data); if (!task) return res.status(404).json({ error: 'Task not found' }); return res.json({ task }); });
app.post('/tasks/:id/status', (req, res) => { const parsed = statusSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid status payload', details: parsed.error.flatten() }); const task = changeTaskStatus(req.params.id, parsed.data.status); if (!task) return res.status(404).json({ error: 'Task not found' }); return res.json({ task }); });
app.post('/tasks/:id/assign', (req, res) => { const parsed = assignSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid assign payload', details: parsed.error.flatten() }); const task = assignTask(req.params.id, parsed.data.assignedAgent); if (!task) return res.status(404).json({ error: 'Task not found' }); return res.json({ task }); });
app.post('/tasks/:id/notes', (req, res) => { const parsed = noteSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid note payload', details: parsed.error.flatten() }); const result = addTaskNote(req.params.id, parsed.data.message); if (!result) return res.status(404).json({ error: 'Task not found' }); return res.status(201).json(result); });

const port = Number(process.env.PORT || 3001);
app.listen(port, () => { console.log(`agent-tech listening on http://localhost:${port}`); });
