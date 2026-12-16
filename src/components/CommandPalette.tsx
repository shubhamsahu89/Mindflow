import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  FileText,
  Maximize2,
  Moon,
  Network,
  Plus,
  Search,
  Sun,
  Wand2,
} from 'lucide-react';
import type { Folder, Note, NoteTemplate } from '../types/note';
import { NOTE_TEMPLATES } from '../data/seedNotes';

interface CommandPaletteProps {
  open: boolean;
  notes: Note[];
  folders: Folder[];
  darkMode: boolean;
  onClose: () => void;
  onSelectNote: (id: string) => void;
  onCreateNote: (template?: NoteTemplate) => void;
  onOpenTodayJournal: () => void;
  onOpenTasks: () => void;
  onOpenGraph: () => void;
  onToggleAiPanel: () => void;
  onToggleFocusMode: () => void;
  onToggleDarkMode: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Notes' | 'Actions' | 'Templates';
  label: string;
  meta?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  notes,
  folders,
  darkMode,
  onClose,
  onSelectNote,
  onCreateNote,
  onOpenTodayJournal,
  onOpenTasks,
  onOpenGraph,
  onToggleAiPanel,
  onToggleFocusMode,
  onToggleDarkMode,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const folderMap = new Map(folders.map((f) => [f.id, f.name]));
    const q = query.trim().toLowerCase();

    const actions: PaletteItem[] = [
      {
        id: 'act-new',
        group: 'Actions',
        label: 'New Blank Note',
        icon: <Plus className="h-4 w-4" />,
        run: () => onCreateNote(),
      },
      {
        id: 'act-daily',
        group: 'Actions',
        label: "Open Today's Journal",
        icon: <Calendar className="h-4 w-4" />,
        run: onOpenTodayJournal,
      },
      {
        id: 'act-ai',
        group: 'Actions',
        label: 'Toggle Ask AI Panel',
        icon: <Wand2 className="h-4 w-4" />,
        run: onToggleAiPanel,
      },
      {
        id: 'act-tasks',
        group: 'Actions',
        label: 'View All Tasks',
        icon: <CheckSquare className="h-4 w-4" />,
        run: onOpenTasks,
      },
      {
        id: 'act-graph',
        group: 'Actions',
        label: 'Open Knowledge Graph',
        icon: <Network className="h-4 w-4" />,
        run: onOpenGraph,
      },
      {
        id: 'act-focus',
        group: 'Actions',
        label: 'Toggle Focus Mode',
        icon: <Maximize2 className="h-4 w-4" />,
        run: onToggleFocusMode,
      },
      {
        id: 'act-theme',
        group: 'Actions',
        label: darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        icon: darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        run: onToggleDarkMode,
      },
    ];

    const noteItems: PaletteItem[] = notes
      .filter((n) => !n.trashed)
      .map((n) => ({
        id: `note-${n.id}`,
        group: 'Notes',
        label: n.title || 'Untitled Note',
        meta: folderMap.get(n.folderId) ?? 'Personal',
        icon: <FileText className="h-4 w-4" />,
        run: () => onSelectNote(n.id),
      }));

    const templateItems: PaletteItem[] = NOTE_TEMPLATES.filter((t) => t.id !== 'blank').map(
      (t) => ({
        id: `tpl-${t.id}`,
        group: 'Templates',
        label: `New from template: ${t.name}`,
        meta: t.description,
        icon: <Plus className="h-4 w-4" />,
        run: () => onCreateNote(t),
      })
    );

    const combined = [...noteItems, ...actions, ...templateItems];
    if (!q) return [...actions.slice(0, 5), ...noteItems.slice(0, 6)];
    return combined.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.meta && item.meta.toLowerCase().includes(q))
    );
  }, [
    query,
    notes,
    folders,
    darkMode,
    onCreateNote,
    onOpenTodayJournal,
    onToggleAiPanel,
    onOpenTasks,
    onOpenGraph,
    onToggleFocusMode,
    onToggleDarkMode,
    onSelectNote,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const executeItem = (item: PaletteItem) => {
    onClose();
    item.run();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/35 px-4 pt-[8vh] sm:pt-[14vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2.5 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[activeIndex]) {
                e.preventDefault();
                executeItem(items[activeIndex]);
              }
            }}
            placeholder="Jump to a note, template, or action..."
            autoFocus
            className="flex-1 bg-transparent text-[16px] sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded px-1.5 py-0.5 font-mono text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-zinc-400">
              No matching notes or commands.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => executeItem(item)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-[13.5px] transition-colors cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="text-zinc-400">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                  {item.meta ?? item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
