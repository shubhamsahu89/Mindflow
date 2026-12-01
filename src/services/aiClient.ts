import type { AiAction, AiOrganizeResult } from '../types/note';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export async function runAiTransform(payload: {
  action: AiAction;
  title: string;
  content: string;
  selection?: string;
  customPrompt?: string;
}): Promise<string> {
  const res = await fetch(apiUrl('/api/ai/transform'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data.result ?? '';
}

export async function runAiOrganize(payload: {
  title: string;
  content: string;
  folders: string[];
  otherNotes: Array<{ id: string; title: string; excerpt: string }>;
}): Promise<AiOrganizeResult> {
  const res = await fetch(apiUrl('/api/ai/organize'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as AiOrganizeResult;
}

export async function runAiAsk(payload: {
  question: string;
  scope: 'current' | 'all';
  notes: Array<{
    id: string;
    title: string;
    folder: string;
    tags: string[];
    updatedAt: string;
    content: string;
  }>;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{
  answer: string;
  suggestedNoteTitle: string;
  citedNoteIds: string[];
  suggestedFollowUps: string[];
}> {
  const res = await fetch(apiUrl('/api/ai/ask'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return {
    answer: data.answer ?? '',
    suggestedNoteTitle: typeof data.suggestedNoteTitle === 'string' ? data.suggestedNoteTitle : '',
    citedNoteIds: Array.isArray(data.citedNoteIds) ? data.citedNoteIds : [],
    suggestedFollowUps: Array.isArray(data.suggestedFollowUps) ? data.suggestedFollowUps : [],
  };
}
