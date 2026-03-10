import { randomUUID } from 'node:crypto';
import { readNotionMock, writeNotionMock } from './notion-mock-store';
import { NotionDecisionInput, NotionProjectItemInput, NotionProgressInput } from '../types/notion';

function notionHeaders() {
  return {
    authorization: `Bearer ${process.env.NOTION_API_TOKEN}`,
    'content-type': 'application/json',
    'Notion-Version': '2022-06-28',
  };
}

function notionApiBase() {
  return process.env.NOTION_API_BASE_URL || 'https://api.notion.com/v1';
}

function useMock() {
  return process.env.NOTION_MOCK === 'true' || !process.env.NOTION_API_TOKEN;
}

export async function createProjectItem(input: NotionProjectItemInput) {
  if (useMock()) {
    const data = readNotionMock();
    const item = { id: randomUUID(), createdAt: new Date().toISOString(), ...input };
    data.projectItems.push(item);
    writeNotionMock(data);
    return { mode: 'mock' as const, item };
  }

  if (!process.env.NOTION_PROJECT_DB_ID) throw new Error('Missing NOTION_PROJECT_DB_ID');
  const response = await fetch(`${notionApiBase()}/pages`, {
    method: 'POST',
    headers: notionHeaders(),
    body: JSON.stringify({
      parent: { database_id: process.env.NOTION_PROJECT_DB_ID },
      properties: {
        Title: { title: [{ text: { content: input.title } }] },
        Status: { select: { name: input.status } },
        Area: { select: { name: input.area } },
        Priority: { select: { name: input.priority } },
        ...(input.owner ? { Owner: { rich_text: [{ text: { content: input.owner } }] } } : {}),
        ...(input.plannedDate ? { 'Planned Date': { date: { start: input.plannedDate } } } : {}),
        ...(input.githubRef ? { 'GitHub Ref': { rich_text: [{ text: { content: input.githubRef } }] } } : {}),
        ...(input.notes ? { Notes: { rich_text: [{ text: { content: input.notes } }] } } : {}),
      },
    }),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.message || 'Failed to create Notion project item');
  return { mode: 'live' as const, item: json };
}

export async function createDecision(input: NotionDecisionInput) {
  if (useMock()) {
    const data = readNotionMock();
    const item = { id: randomUUID(), createdAt: new Date().toISOString(), date: input.date || new Date().toISOString().slice(0, 10), ...input };
    data.decisions.push(item);
    writeNotionMock(data);
    return { mode: 'mock' as const, item };
  }

  if (!process.env.NOTION_DECISION_DB_ID) throw new Error('Missing NOTION_DECISION_DB_ID');
  const response = await fetch(`${notionApiBase()}/pages`, {
    method: 'POST',
    headers: notionHeaders(),
    body: JSON.stringify({
      parent: { database_id: process.env.NOTION_DECISION_DB_ID },
      properties: {
        Title: { title: [{ text: { content: input.title } }] },
        Date: { date: { start: input.date || new Date().toISOString().slice(0, 10) } },
        Context: { rich_text: [{ text: { content: input.context } }] },
        Decision: { rich_text: [{ text: { content: input.decision } }] },
        ...(input.consequence ? { Consequence: { rich_text: [{ text: { content: input.consequence } }] } } : {}),
      },
    }),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.message || 'Failed to create Notion decision');
  return { mode: 'live' as const, item: json };
}

export async function createProgressUpdate(input: NotionProgressInput) {
  if (useMock()) {
    const data = readNotionMock();
    const item = { id: randomUUID(), createdAt: new Date().toISOString(), ...input };
    data.progress.push(item);
    writeNotionMock(data);
    return { mode: 'mock' as const, item };
  }

  if (!process.env.NOTION_PROGRESS_PARENT_PAGE_ID) throw new Error('Missing NOTION_PROGRESS_PARENT_PAGE_ID');
  const response = await fetch(`${notionApiBase()}/pages`, {
    method: 'POST',
    headers: notionHeaders(),
    body: JSON.stringify({
      parent: { page_id: process.env.NOTION_PROGRESS_PARENT_PAGE_ID },
      properties: {
        title: [{ text: { content: input.title } }],
      },
      children: [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: input.summary } }] },
        },
        ...(input.githubRef ? [{ object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: `GitHub: ${input.githubRef}` } }] } }] : []),
      ],
    }),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.message || 'Failed to create Notion progress update');
  return { mode: 'live' as const, item: json };
}
