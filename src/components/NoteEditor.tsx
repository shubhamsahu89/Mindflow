import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  Code,
  Copy,
  Download,
  FilePlus2,
  Heading2,
  Italic,
  Link2,
  Loader2,
  Maximize2,
  Menu,
  Minimize2,
  MoreHorizontal,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AiAction,
  AiOrganizeResult,
  EditorMode,
  Folder,
  Note,
} from '../types/note';
import {
  exportNoteAsMarkdown,
  formatRelativeDate,
  getBacklinks,
  getExcerpt,
  getWordStats,
  toggleTaskAtLine,
} from '../utils/noteHelpers';
import { runAiOrganize, runAiTransform } from '../services/aiClient';
import { MarkdownRenderer } from './MarkdownRenderer';

interface NoteEditorProps {
  note: Note | null;
  allNotes: Note[];
  folders: Folder[];
  editorMode: EditorMode;
  focusMode: boolean;
  aiPanelOpen: boolean;
  onChangeEditorMode: (mode: EditorMode) => void;
  onToggleFocusMode: () => void;
  onToggleAiPanel: () => void;
  onUpdateNote: (id: string, patch: Partial<Note>) => void;
  onTogglePin: (id: string) => void;
  onTrashNote: (id: string) => void;
  onRestoreNote: (id: string) => void;
  onDuplicateNote: (id: string) => void;
  onOpenWikiLink: (title: string) => void;
  onTagClick: (tag: string) => void;
  onCreateNote: () => void;
  onEnsureFolder: (name: string) => string;
  onMobileBack?: () => void;
  onOpenMenu?: () => void;
}

const SLASH_COMMANDS: Array<{
  id: string;
  label: string;
  hint: string;
  insert?: string;
  aiAction?: AiAction;
}> = [
  { id: 'h2', label: 'Section Heading', hint: '## Heading', insert: '## ' },
  { id: 'todo', label: 'Checklist Item', hint: '- [ ] Task', insert: '- [ ] ' },
  { id: 'bullet', label: 'Bullet List', hint: '- Item', insert: '- ' },
  { id: 'quote', label: 'Blockquote', hint: '> Quote', insert: '> ' },
  { id: 'code', label: 'Code Block', hint: '```code```', insert: '```\n\n```' },
  { id: 'divider', label: 'Divider', hint: '---', insert: '---\n' },
  { id: 'ai-continue', label: 'AI: Continue writing', hint: 'Draft next paragraph', aiAction: 'continue' },
  { id: 'ai-summarize', label: 'AI: Summarize note', hint: 'Bullet takeaways', aiAction: 'summarize' },
  { id: 'ai-tasks', label: 'AI: Extract tasks', hint: 'Build checklist', aiAction: 'extract_tasks' },
];

export function NoteEditor({
  note,
  allNotes,
  folders,
  editorMode,
  focusMode,
  aiPanelOpen,
  onChangeEditorMode,
  onToggleFocusMode,
  onToggleAiPanel,
  onUpdateNote,
  onTogglePin,
  onTrashNote,
  onRestoreNote,
  onDuplicateNote,
  onOpenWikiLink,
  onTagClick,
  onCreateNote,
  onEnsureFolder,
  onMobileBack,
  onOpenMenu,
}: NoteEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const aiMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState('');

  // Menus
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [customPromptOpen, setCustomPromptOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');

  // Slash & Wiki-link popovers
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [wikiQuery, setWikiQuery] = useState<string | null>(null);

  // AI Transform state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiActionLabel, setAiActionLabel] = useState('');
  const [aiPreview, setAiPreview] = useState<{
    text: string;
    hadSelection: boolean;
    selectionStart: number;
    selectionEnd: number;
    action: AiAction;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // AI Organize state
  const [organizeLoading, setOrganizeLoading] = useState(false);
  const [organizeResult, setOrganizeResult] = useState<AiOrganizeResult | null>(null);

  // Reset ephemeral panels when switching notes
  useEffect(() => {
    setAiPreview(null);
    setAiError(null);
    setOrganizeResult(null);
    setSlashQuery(null);
    setWikiQuery(null);
    setCustomPromptOpen(false);
    setAddingTag(false);
    setTagDraft('');
  }, [note?.id]);

  // Close dropdowns on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (aiMenuRef.current && !aiMenuRef.current.contains(e.target as Node)) {
        setAiMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const backlinks = useMemo(() => {
    if (!note) return [];
    return getBacklinks(note, allNotes);
  }, [note, allNotes]);

  const wordStats = useMemo(() => {
    return getWordStats(note?.content ?? '');
  }, [note?.content]);

  const wikiCandidates = useMemo(() => {
    if (wikiQuery === null || !note) return [];
    const q = wikiQuery.toLowerCase();
    return allNotes
      .filter(
        (n) =>
          !n.trashed &&
          n.id !== note.id &&
          n.title.trim().length > 0 &&
          n.title.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [wikiQuery, allNotes, note]);

  const filteredSlashCommands = useMemo(() => {
    if (slashQuery === null) return [];
    const q = slashQuery.toLowerCase();
    return SLASH_COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
    );
  }, [slashQuery]);

  if (!note) {
    return (
      <main className="flex flex-1 flex-col bg-white dark:bg-zinc-950">
        {onOpenMenu && (
          <header className="flex h-13 shrink-0 items-center justify-between border-b border-zinc-200 px-3 lg:hidden dark:border-zinc-800">
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="flex h-10 items-center gap-2 rounded-md px-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              <Menu className="h-4.5 w-4.5" />
              <span className="font-serif text-base">Folio</span>
            </button>
          </header>
        )}
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <p className="font-serif text-2xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
            Select a note or begin a fresh page
          </p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            Capture ideas in plain Markdown, connect thoughts with wiki-links, or ask AI to synthesize across your notebook.
          </p>
          <button
            type="button"
            onClick={onCreateNote}
            className="mt-5 rounded-md bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            New Note
          </button>
        </div>
      </main>
    );
  }

  const currentFolder = folders.find((f) => f.id === note.folderId);

  const insertFormatting = (prefix: string, suffix = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      onUpdateNote(note.id, { content: `${note.content}\n${prefix}${placeholder}${suffix}` });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = note.content.slice(start, end) || placeholder;
    const next =
      note.content.slice(0, start) + prefix + selected + suffix + note.content.slice(end);
    onUpdateNote(note.id, { content: next });
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const caret = e.target.selectionStart;
    onUpdateNote(note.id, { content: val });

    const beforeCaret = val.slice(0, caret);
    const currentLine = beforeCaret.split('\n').pop() ?? '';

    // Detect "/" at beginning of line
    const slashMatch = currentLine.match(/^\/([a-zA-Z0-9\s-]*)$/);
    if (slashMatch) {
      setSlashQuery(slashMatch[1]);
      setWikiQuery(null);
      return;
    }
    setSlashQuery(null);

    // Detect "[[" wiki-link trigger
    const wikiMatch = currentLine.match(/\[\[([^[\]]*)$/);
    if (wikiMatch) {
      setWikiQuery(wikiMatch[1]);
    } else {
      setWikiQuery(null);
    }
  };

  const applySlashCommand = (cmd: (typeof SLASH_COMMANDS)[number]) => {
    const el = textareaRef.current;
    if (!el) return;
    const caret = el.selectionStart;
    const before = note.content.slice(0, caret);
    const after = note.content.slice(caret);
    const lineStart = before.lastIndexOf('\n') + 1;
    const cleanedBefore = before.slice(0, lineStart);

    setSlashQuery(null);

    if (cmd.aiAction) {
      const cleanedContent = cleanedBefore + after;
      onUpdateNote(note.id, { content: cleanedContent });
      void handleAiTransform(cmd.aiAction, cleanedContent);
      return;
    }

    const inserted = cmd.insert ?? '';
    const next = cleanedBefore + inserted + after;
    onUpdateNote(note.id, { content: next });
    requestAnimationFrame(() => {
      el.focus();
      const nextPos = cleanedBefore.length + inserted.length;
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const applyWikiLink = (targetTitle: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const caret = el.selectionStart;
    const before = note.content.slice(0, caret);
    const after = note.content.slice(caret);
    const openIdx = before.lastIndexOf('[[');
    if (openIdx === -1) return;

    const next = `${before.slice(0, openIdx)}[[${targetTitle}]]${after}`;
    onUpdateNote(note.id, { content: next });
    setWikiQuery(null);
    requestAnimationFrame(() => {
      el.focus();
      const pos = openIdx + targetTitle.length + 4;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleAiTransform = async (
    action: AiAction,
    contentOverride?: string,
    customInstruction?: string
  ) => {
    const el = textareaRef.current;
    const activeContent = contentOverride ?? note.content;
    const selStart = el ? el.selectionStart : 0;
    const selEnd = el ? el.selectionEnd : 0;
    const selection = selEnd > selStart ? activeContent.slice(selStart, selEnd) : '';

    const labels: Record<AiAction, string> = {
      summarize: 'Summary',
      polish: 'Polished draft',
      extract_tasks: 'Extracted tasks',
      continue: 'Continuation',
      outline: 'Structured outline',
      simplify: 'Simplified version',
      custom: 'Custom edit',
    };

    setAiMenuOpen(false);
    setCustomPromptOpen(false);
    setAiError(null);
    setAiLoading(true);
    setAiActionLabel(labels[action]);

    try {
      const result = await runAiTransform({
        action,
        title: note.title,
        content: activeContent,
        selection: selection || undefined,
        customPrompt: customInstruction,
      });

      setAiPreview({
        text: result,
        hadSelection: selection.length > 0,
        selectionStart: selStart,
        selectionEnd: selEnd,
        action,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not complete AI request.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiPreview = (mode: 'replace' | 'append') => {
    if (!aiPreview) return;
    if (mode === 'replace') {
      if (aiPreview.hadSelection) {
        const next =
          note.content.slice(0, aiPreview.selectionStart) +
          aiPreview.text +
          note.content.slice(aiPreview.selectionEnd);
        onUpdateNote(note.id, { content: next });
      } else {
        onUpdateNote(note.id, { content: aiPreview.text });
      }
    } else {
      const separator = note.content.trim() ? '\n\n' : '';
      const heading =
        aiPreview.action === 'summarize'
          ? '## Summary\n'
          : aiPreview.action === 'extract_tasks'
            ? '## Action Items\n'
            : '';
      onUpdateNote(note.id, {
        content: `${note.content.trimEnd()}${separator}${heading}${aiPreview.text}`,
      });
    }
    setAiPreview(null);
  };

  const handleAiOrganize = async () => {
    setAiError(null);
    setOrganizeLoading(true);
    try {
      const otherNotes = allNotes
        .filter((n) => !n.trashed && n.id !== note.id)
        .map((n) => ({
          id: n.id,
          title: n.title || 'Untitled Note',
          excerpt: getExcerpt(n.content, 90),
        }));

      const result = await runAiOrganize({
        title: note.title,
        content: note.content,
        folders: folders.map((f) => f.name),
        otherNotes,
      });
      setOrganizeResult(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Auto-organize failed.');
    } finally {
      setOrganizeLoading(false);
    }
  };

  const applyOrganizeAll = () => {
    if (!organizeResult) return;
    const folderId = onEnsureFolder(organizeResult.suggestedFolder);
    const mergedTags = Array.from(
      new Set([
        ...note.tags,
        ...organizeResult.suggestedTags.map((t) => t.toLowerCase().replace(/^#/, '')),
      ])
    );

    let nextContent = note.content;
    const missingLinks = organizeResult.relatedNoteTitles.filter(
      (t) => !nextContent.toLowerCase().includes(`[[${t.toLowerCase()}]]`)
    );
    if (missingLinks.length > 0) {
      nextContent = `${nextContent.trimEnd()}\n\n## Related Notes\n${missingLinks
        .map((t) => `- [[${t}]]`)
        .join('\n')}`;
    }

    const patch: Partial<Note> = {
      folderId,
      tags: mergedTags,
      content: nextContent,
    };
    if (!note.title.trim() || note.title.trim() === 'Untitled Note') {
      patch.title = organizeResult.suggestedTitle;
    }

    onUpdateNote(note.id, patch);
    setOrganizeResult(null);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tagDraft
      .trim()
      .toLowerCase()
      .replace(/^#/, '')
      .replace(/\s+/g, '-');
    if (clean && !note.tags.includes(clean)) {
      onUpdateNote(note.id, { tags: [...note.tags, clean] });
    }
    setTagDraft('');
    setAddingTag(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onUpdateNote(note.id, { tags: note.tags.filter((t) => t !== tagToRemove) });
  };

  const handleToggleChecklistLine = (lineIndex: number) => {
    onUpdateNote(note.id, { content: toggleTaskAtLine(note.content, lineIndex) });
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-white dark:bg-zinc-950">
      {/* Contextual Top Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-2.5 sm:px-4 dark:border-zinc-800">
        {/* Left: Mobile Back / Menu + Breadcrumb */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          {onMobileBack && (
            <button
              type="button"
              onClick={onMobileBack}
              aria-label="Back to notes list"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 sm:hidden cursor-pointer"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
          )}
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="hidden sm:flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
          <span className="hidden sm:inline truncate whitespace-nowrap">
            {currentFolder?.name ?? 'Personal'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-zinc-300 dark:text-zinc-700">
            /
          </span>
          <span className="truncate text-[13.5px] sm:text-xs font-medium text-zinc-800 dark:text-zinc-200">
            {note.title || 'Untitled Note'}
          </span>
        </div>

        {/* Right: Mode switch + AI + Focus + More */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mobile Write / Read Toggle */}
          <div className="flex md:hidden items-center rounded-md bg-zinc-100 p-0.5 dark:bg-zinc-900">
            {(
              [
                { id: 'write', label: 'Write' },
                { id: 'preview', label: 'Read' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeEditorMode(m.id)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  (editorMode === 'split' ? 'write' : editorMode) === m.id
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Desktop Write / Split / Read Toggle */}
          <div className="hidden md:flex items-center rounded-md bg-zinc-100 p-0.5 dark:bg-zinc-900">
            {(
              [
                { id: 'write', label: 'Write' },
                { id: 'split', label: 'Split' },
                { id: 'preview', label: 'Read' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeEditorMode(m.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  editorMode === m.id
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {!note.trashed && (
            <button
              type="button"
              onClick={handleAiOrganize}
              disabled={organizeLoading}
              title="Auto-organize folder, tags & links"
              aria-label="Organize note with AI"
              className="flex h-9 sm:h-8 items-center gap-1.5 rounded-md border border-zinc-200 px-2 sm:px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              {organizeLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              )}
              <span className="hidden sm:inline">Organize</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAiPanel}
            className={`hidden sm:flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              aiPanelOpen
                ? 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600'
                : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200'
            }`}
          >
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={onToggleFocusMode}
            title={focusMode ? 'Exit focus mode' : 'Focus mode'}
            aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors cursor-pointer"
          >
            {focusMode ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          {/* Overflow actions */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              aria-label="Note actions"
              className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              <MoreHorizontal className="h-4.5 w-4.5 sm:h-4 sm:w-4" />
            </button>
            {moreMenuOpen && (
              <div className="absolute right-0 top-11 sm:top-9 z-30 w-52 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                {!note.trashed && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePin(note.id);
                        setMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 sm:px-3 sm:py-2 text-left text-xs text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Pin className="h-3.5 w-3.5" />
                      <span>{note.pinned ? 'Unpin note' : 'Pin note'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDuplicateNote(note.id);
                        setMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 sm:px-3 sm:py-2 text-left text-xs text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>Duplicate note</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    exportNoteAsMarkdown(note);
                    setMoreMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 sm:px-3 sm:py-2 text-left text-xs text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Markdown (.md)</span>
                </button>
                <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                {note.trashed ? (
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreNote(note.id);
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 sm:px-3 sm:py-2 text-left text-xs text-blue-600 hover:bg-zinc-50 dark:text-blue-400 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore note</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onTrashNote(note.id);
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 sm:px-3 sm:py-2 text-left text-xs text-red-600 hover:bg-red-50/70 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Move to Trash</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Trash Banner */}
      {note.trashed && (
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-6 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <span>This note is in Trash. Restore it to resume editing.</span>
          <button
            type="button"
            onClick={() => onRestoreNote(note.id)}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
          >
            Restore note
          </button>
        </div>
      )}

      {/* Scrollable Editor Area */}
      <div className="flex-1 overflow-y-auto">
        <div
          className={`mx-auto w-full px-4 py-5 sm:px-10 sm:py-8 ${
            editorMode === 'split' ? 'max-w-[1160px]' : 'max-w-[740px]'
          }`}
        >
          {/* Editorial Serif Title */}
          <input
            type="text"
            value={note.title}
            disabled={note.trashed}
            onChange={(e) => onUpdateNote(note.id, { title: e.target.value })}
            placeholder="Untitled Note"
            className="w-full bg-transparent font-serif text-[26px] sm:text-[34px] font-medium leading-tight tracking-tight text-zinc-950 placeholder:text-zinc-300 focus:outline-none disabled:opacity-60 dark:text-zinc-50 dark:placeholder:text-zinc-700"
          />

          {/* Quiet Unboxed Metadata Bar */}
          <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-zinc-400 dark:text-zinc-500">
            <select
              aria-label="Folder"
              disabled={note.trashed}
              value={note.folderId}
              onChange={(e) => onUpdateNote(note.id, { folderId: e.target.value })}
              className="bg-transparent py-1 text-zinc-600 hover:text-zinc-900 focus:outline-none cursor-pointer dark:text-zinc-300 dark:hover:text-zinc-100"
            >
              {folders.map((f) => (
                <option key={f.id} value={f.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                  {f.name}
                </option>
              ))}
            </select>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatRelativeDate(note.updatedAt)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{wordStats.words} words</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline font-mono tabular-nums">{wordStats.readMins} min read</span>

            {/* Unboxed inline tags */}
            {note.tags.length > 0 && <span aria-hidden="true">·</span>}
            {note.tags.map((tag) => (
              <span key={tag} className="group inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                <button
                  type="button"
                  onClick={() => onTagClick(tag)}
                  className="py-0.5 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                >
                  #{tag}
                </button>
                {!note.trashed && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-opacity cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}

            {!note.trashed &&
              (addingTag ? (
                <form onSubmit={handleAddTag} className="inline-flex items-center">
                  <input
                    type="text"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onBlur={() => {
                      if (!tagDraft.trim()) setAddingTag(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setTagDraft('');
                        setAddingTag(false);
                      }
                    }}
                    placeholder="tag name"
                    autoFocus
                    className="w-28 border-b border-zinc-300 bg-transparent text-[16px] sm:text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:text-zinc-200"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingTag(true)}
                  className="inline-flex items-center gap-0.5 py-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>tag</span>
                </button>
              ))}
          </div>

          {/* Subtle Formatting & AI Writing Strip */}
          {!note.trashed && editorMode !== 'preview' && (
            <div className="mt-4 sm:mt-5 flex items-center justify-between gap-2 border-y border-zinc-100 py-1.5 dark:border-zinc-800/80">
              <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => insertFormatting('## ', '', 'Heading')}
                  title="Heading"
                  aria-label="Insert heading"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Heading2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('**', '**', 'bold')}
                  title="Bold"
                  aria-label="Bold"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Bold className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('*', '*', 'italic')}
                  title="Italic"
                  aria-label="Italic"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Italic className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('- [ ] ', '', 'Task item')}
                  title="Checklist"
                  aria-label="Insert checklist item"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <CheckSquare className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('> ', '', 'Quote')}
                  title="Blockquote"
                  aria-label="Insert quote"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Quote className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('`', '`', 'code')}
                  title="Inline code"
                  aria-label="Inline code"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Code className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    insertFormatting('[[', '', '');
                    setWikiQuery('');
                  }}
                  title="Link another note"
                  aria-label="Insert wiki link"
                  className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Link2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>

              {/* AI Write Actions Dropdown */}
              <div ref={aiMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => setAiMenuOpen((v) => !v)}
                  className="flex h-9 sm:h-7 items-center gap-1.5 rounded px-2.5 sm:px-2 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  <span>{aiLoading ? `Generating…` : 'AI Edit'}</span>
                </button>

                {aiMenuOpen && (
                  <div className="absolute right-0 top-10 sm:top-8 z-30 w-56 rounded-lg border border-zinc-200 bg-white py-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="px-3 py-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                      Applies to selection or full note
                    </div>
                    {(
                      [
                        { action: 'summarize', label: 'Summarize key points' },
                        { action: 'polish', label: 'Polish & clarify prose' },
                        { action: 'extract_tasks', label: 'Extract action items' },
                        { action: 'continue', label: 'Continue writing' },
                        { action: 'outline', label: 'Structure as outline' },
                        { action: 'simplify', label: 'Make concise & simpler' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.action}
                        type="button"
                        onClick={() => void handleAiTransform(item.action)}
                        className="flex w-full items-center px-3.5 py-2.5 sm:px-3 sm:py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                    <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                    <button
                      type="button"
                      onClick={() => {
                        setAiMenuOpen(false);
                        setCustomPromptOpen(true);
                      }}
                      className="flex w-full items-center px-3.5 py-2.5 sm:px-3 sm:py-1.5 text-left text-xs font-medium text-blue-600 hover:bg-zinc-50 dark:text-blue-400 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      Custom instruction…
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Custom AI Instruction Bar */}
          {customPromptOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customPrompt.trim()) return;
                void handleAiTransform('custom', undefined, customPrompt);
                setCustomPrompt('');
              }}
              className="mt-3 flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-2 dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Tell AI how to edit or expand this note..."
                autoFocus
                className="flex-1 bg-transparent px-2 text-[16px] sm:text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="submit"
                className="rounded-md bg-zinc-900 px-3 py-1.5 sm:py-1 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 cursor-pointer"
              >
                Run
              </button>
              <button
                type="button"
                onClick={() => setCustomPromptOpen(false)}
                aria-label="Cancel custom prompt"
                className="flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          {/* AI Error Notice */}
          {aiError && (
            <div className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50/70 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{aiError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAiError(null)}
                aria-label="Dismiss error"
                className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* AI Transform Non-Destructive Review Panel */}
          {aiPreview && (
            <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  AI Suggestion · {aiActionLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setAiPreview(null)}
                  aria-label="Discard suggestion"
                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto border-y border-zinc-200/70 py-2 dark:border-zinc-800">
                <MarkdownRenderer content={aiPreview.text} compact />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyAiPreview('append')}
                  className="rounded-md bg-zinc-900 px-3 py-2 sm:py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 cursor-pointer"
                >
                  Insert Below
                </button>
                <button
                  type="button"
                  onClick={() => applyAiPreview('replace')}
                  className="rounded-md border border-zinc-300 px-3 py-2 sm:py-1.5 text-xs font-medium text-zinc-700 hover:bg-white dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {aiPreview.hadSelection ? 'Replace Selection' : 'Replace Note'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(aiPreview.text);
                  }}
                  className="flex items-center gap-1 rounded-md px-2.5 py-2 sm:py-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
              </div>
            </div>
          )}

          {/* AI Organize Suggestions Card */}
          {organizeResult && (
            <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Suggested Organization
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {organizeResult.oneLineSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOrganizeResult(null)}
                  aria-label="Close organization suggestions"
                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 grid gap-2 border-t border-zinc-200/70 pt-3 text-xs dark:border-zinc-800 sm:grid-cols-2">
                <div>
                  <span className="text-zinc-400 dark:text-zinc-500">Folder: </span>
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {organizeResult.suggestedFolder}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400 dark:text-zinc-500">Tags: </span>
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {organizeResult.suggestedTags.map((t) => `#${t}`).join(' ')}
                  </span>
                </div>
                {organizeResult.relatedNoteTitles.length > 0 && (
                  <div className="sm:col-span-2">
                    <span className="text-zinc-400 dark:text-zinc-500">Related links: </span>
                    <span className="font-medium text-blue-600 dark:text-blue-400">
                      {organizeResult.relatedNoteTitles.join(' · ')}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={applyOrganizeAll}
                  className="flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-2 sm:py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply Folder, Tags & Links
                </button>
                <button
                  type="button"
                  onClick={() => setOrganizeResult(null)}
                  className="px-2.5 py-2 sm:py-1.5 text-xs text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Main Writing / Split / Preview Canvas */}
          <div
            className={`mt-4 sm:mt-5 ${
              editorMode === 'split'
                ? 'grid grid-cols-1 gap-8 md:grid-cols-2'
                : 'block'
            }`}
          >
            {editorMode !== 'preview' && (
              <div className="relative">
                {/* Slash Command Popover (placed above editor so mobile keyboard never covers it) */}
                {slashQuery !== null && filteredSlashCommands.length > 0 && (
                  <div className="mb-3 w-full sm:w-64 rounded-lg border border-zinc-200 bg-white py-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="px-3 py-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                      Insert block or run AI
                    </div>
                    {filteredSlashCommands.map((cmd) => (
                      <button
                        key={cmd.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySlashCommand(cmd);
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 sm:py-1.5 text-left text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <span className="font-medium text-zinc-800 dark:text-zinc-100">
                          {cmd.label}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-400">
                          {cmd.hint}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Wiki-Link Autocomplete Popover */}
                {wikiQuery !== null && (
                  <div className="mb-3 w-full sm:w-64 rounded-lg border border-zinc-200 bg-white py-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="px-3 py-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                      Link to note
                    </div>
                    {wikiCandidates.length > 0 ? (
                      wikiCandidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyWikiLink(cand.title);
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 sm:py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <span className="truncate">{cand.title}</span>
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-1.5 text-xs text-zinc-400">
                        {wikiQuery.trim()
                          ? `Finish typing "${wikiQuery}]]" to create new link`
                          : 'No other notes to link yet'}
                      </div>
                    )}
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  value={note.content}
                  disabled={note.trashed}
                  onChange={handleTextareaChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSlashQuery(null);
                      setWikiQuery(null);
                    }
                  }}
                  placeholder="Write your thoughts... Type / for commands or [[ to link another note."
                  rows={16}
                  className="min-h-[45vh] sm:min-h-[52vh] w-full resize-none bg-transparent text-[16px] sm:text-[15.5px] leading-[1.72] text-zinc-800 placeholder:text-zinc-400 focus:outline-none disabled:opacity-60 dark:text-zinc-200 dark:placeholder:text-zinc-600"
                />
              </div>
            )}

            {editorMode !== 'write' && (
              <div
                className={
                  editorMode === 'split'
                    ? 'border-t border-zinc-100 pt-6 md:border-t-0 md:border-l md:pl-8 md:pt-0 dark:border-zinc-800'
                    : ''
                }
              >
                {note.content.trim() ? (
                  <MarkdownRenderer
                    content={note.content}
                    onToggleTask={note.trashed ? undefined : handleToggleChecklistLine}
                    onWikiLinkClick={onOpenWikiLink}
                    onTagClick={onTagClick}
                  />
                ) : (
                  <p className="text-sm text-zinc-400 dark:text-zinc-600">
                    Nothing written yet.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Bi-directional Backlinks Footer */}
          {backlinks.length > 0 && (
            <section
              aria-label="Backlinks"
              className="mt-12 border-t border-zinc-100 pt-6 dark:border-zinc-800/80"
            >
              <h3 className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                Linked from {backlinks.length} {backlinks.length === 1 ? 'note' : 'notes'}
              </h3>
              <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {backlinks.map((bl) => (
                  <button
                    key={bl.id}
                    type="button"
                    onClick={() => onOpenWikiLink(bl.title)}
                    className="flex w-full flex-col py-2.5 text-left hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
                      {bl.title}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {getExcerpt(bl.content, 100)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
