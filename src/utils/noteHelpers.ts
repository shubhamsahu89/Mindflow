import type { ExtractedTask, Folder, Note } from '../types/note';

/** Extract all [[Wiki Link]] targets from markdown content */
export function extractWikiLinks(content: string): string[] {
  const matches = content.match(/\[\[([^\]]+)\]\]/g);
  if (!matches) return [];
  const unique = new Set<string>();
  for (const m of matches) {
    const inner = m.slice(2, -2).trim();
    if (inner) unique.add(inner);
  }
  return Array.from(unique);
}

/** Extract inline #tags from markdown content (ignoring markdown headings) */
export function extractInlineTags(content: string): string[] {
  const stripped = content.replace(/```[\s\S]*?```/g, '');
  const regex = /(?:^|[\s(])#([a-zA-Z][a-zA-Z0-9_-]{1,28})\b/g;
  const unique = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stripped)) !== null) {
    unique.add(match[1].toLowerCase());
  }
  return Array.from(unique);
}

/** Get combined normalized tags for a note */
export function getAllNoteTags(note: Note): string[] {
  const set = new Set<string>();
  for (const t of note.tags) {
    const clean = t.trim().toLowerCase().replace(/^#/, '');
    if (clean) set.add(clean);
  }
  for (const t of extractInlineTags(note.content)) {
    set.add(t);
  }
  return Array.from(set);
}

/** Find all active notes that link to targetNote via [[Title]] */
export function getBacklinks(targetNote: Note, allNotes: Note[]): Note[] {
  const targetLower = targetNote.title.trim().toLowerCase();
  if (!targetLower) return [];
  return allNotes.filter((n) => {
    if (n.trashed || n.id === targetNote.id) return false;
    const links = extractWikiLinks(n.content);
    return links.some((l) => l.toLowerCase() === targetLower);
  });
}

/** Extract all markdown tasks (- [ ] or - [x]) across active notes */
export function extractAllTasks(notes: Note[], folders: Folder[]): ExtractedTask[] {
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));
  const tasks: ExtractedTask[] = [];
  for (const note of notes) {
    if (note.trashed) continue;
    const lines = note.content.split('\n');
    lines.forEach((line, idx) => {
      const m = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/);
      if (m) {
        tasks.push({
          noteId: note.id,
          noteTitle: note.title || 'Untitled Note',
          folderName: folderMap.get(note.folderId) ?? 'Personal',
          lineIndex: idx,
          text: m[2].trim(),
          completed: m[1].toLowerCase() === 'x',
        });
      }
    });
  }
  return tasks;
}

/** Toggle a specific markdown checklist line inside note content */
export function toggleTaskAtLine(content: string, lineIndex: number): string {
  const lines = content.split('\n');
  const line = lines[lineIndex];
  if (line === undefined) return content;
  if (/^\s*[-*]\s+\[\s\]/.test(line)) {
    lines[lineIndex] = line.replace(/\[\s\]/, '[x]');
  } else if (/^\s*[-*]\s+\[[xX]\]/.test(line)) {
    lines[lineIndex] = line.replace(/\[[xX]\]/, '[ ]');
  }
  return lines.join('\n');
}

/** Word count & reading time */
export function getWordStats(content: string): { words: number; readMins: number } {
  const cleaned = content
    .replace(/[#>*`[\]()_-]/g, ' ')
    .trim();
  if (!cleaned) return { words: 0, readMins: 1 };
  const words = cleaned.split(/\s+/).filter(Boolean).length;
  return { words, readMins: Math.max(1, Math.ceil(words / 220)) };
}

/** Plain-text excerpt for list previews */
export function getExcerpt(content: string, maxLen = 115): string {
  const plain = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/^\s*>\s+/gm, '')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 'Empty note';
  return plain.length > maxLen ? `${plain.slice(0, maxLen).trim()}…` : plain;
}

/** Relative date formatting */
export function formatRelativeDate(iso: string): string {
  const ts = new Date(iso).getTime();
  const diffMs = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/** Today's journal helpers */
export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatJournalTitle(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Download a single note as Markdown */
export function exportNoteAsMarkdown(note: Note): void {
  const tagLine = note.tags.length > 0 ? `Tags: ${note.tags.map((t) => `#${t}`).join(' ')}\n\n` : '';
  const body = `# ${note.title || 'Untitled Note'}\n\n${tagLine}${note.content}`;
  const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (note.title || 'untitled-note')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug || 'note'}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
