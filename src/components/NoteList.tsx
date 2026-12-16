import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowDownUp,
  ChevronDown,
  Menu,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Folder, Note, NoteTemplate, SortOption } from '../types/note';
import { NOTE_TEMPLATES } from '../data/seedNotes';
import {
  formatRelativeDate,
  getAllNoteTags,
  getExcerpt,
} from '../utils/noteHelpers';

interface NoteListProps {
  heading: string;
  notes: Note[];
  folders: Folder[];
  selectedNoteId: string | null;
  searchQuery: string;
  sortBy: SortOption;
  isTrashView: boolean;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: SortOption) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: (template?: NoteTemplate) => void;
  onRestoreNote: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onEmptyTrash: () => void;
  onOpenMenu?: () => void;
}

export function NoteList({
  heading,
  notes,
  folders,
  selectedNoteId,
  searchQuery,
  sortBy,
  isTrashView,
  onSearchChange,
  onSortChange,
  onSelectNote,
  onCreateNote,
  onRestoreNote,
  onPermanentDelete,
  onEmptyTrash,
  onOpenMenu,
}: NoteListProps) {
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const templateRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (templateRef.current && !templateRef.current.contains(e.target as Node)) {
        setTemplateMenuOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  const pinnedNotes = isTrashView ? [] : notes.filter((n) => n.pinned);
  const regularNotes = isTrashView ? notes : notes.filter((n) => !n.pinned);

  const renderNoteRow = (note: Note) => {
    const isSelected = note.id === selectedNoteId;
    const tags = getAllNoteTags(note).slice(0, 2);
    const folderName = folderMap.get(note.folderId) ?? 'Personal';

    return (
      <div
        key={note.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelectNote(note.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectNote(note.id);
          }
        }}
        className={`group relative border-b border-zinc-100 px-4 py-3.5 text-left transition-colors cursor-pointer dark:border-zinc-800/70 ${
          isSelected
            ? 'bg-zinc-100/90 dark:bg-zinc-800/75'
            : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`truncate text-[14px] leading-snug ${
              isSelected
                ? 'font-semibold text-zinc-950 dark:text-zinc-50'
                : 'font-medium text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {note.title || 'Untitled Note'}
          </h3>
          {note.pinned && !isTrashView && (
            <Pin className="mt-0.5 h-3 w-3 shrink-0 text-blue-600 dark:text-blue-400" />
          )}
        </div>

        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          {getExcerpt(note.content)}
        </p>

        {/* Quiet unboxed metadata line — zero pills */}
        <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-zinc-400 dark:text-zinc-500 truncate">
          <span className="truncate">{folderName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums whitespace-nowrap">
            {formatRelativeDate(note.updatedAt)}
          </span>
          {tags.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate text-zinc-400 dark:text-zinc-500">
                {tags.map((t) => `#${t}`).join(' ')}
              </span>
            </>
          )}
        </div>

        {isTrashView && (
          <div className="mt-2.5 flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRestoreNote(note.id);
              }}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Restore
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPermanentDelete(note.id);
              }}
              className="flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              Delete forever
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="Notes list"
      className="flex h-full w-full shrink-0 flex-col border-r border-zinc-200 bg-white sm:w-[296px] dark:border-zinc-800 dark:bg-zinc-950"
    >
      {/* Top heading & actions */}
      <div className="flex h-13 items-center justify-between gap-2 border-b border-zinc-100 px-3 sm:px-4 dark:border-zinc-800/80">
        <div className="flex min-w-0 items-center gap-1.5">
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open folders and views"
              className="flex h-10 w-10 -ml-1 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          )}
          <h2 className="truncate text-[15px] sm:text-[14.5px] font-semibold text-zinc-900 dark:text-zinc-100">
            {heading}
          </h2>
          <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
            {notes.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Sort dropdown */}
          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortMenuOpen((v) => !v)}
              title="Sort notes"
              aria-label="Sort notes"
              className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              <ArrowDownUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            {sortMenuOpen && (
              <div className="absolute right-0 top-11 sm:top-9 z-30 w-44 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                {(
                  [
                    { key: 'updated', label: 'Last updated' },
                    { key: 'created', label: 'Date created' },
                    { key: 'title', label: 'Title (A–Z)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      onSortChange(opt.key);
                      setSortMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3.5 py-2.5 sm:px-3 sm:py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      sortBy === opt.key
                        ? 'font-medium text-blue-600 dark:text-blue-400'
                        : 'text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.key && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isTrashView ? (
            <div ref={templateRef} className="relative flex items-center">
              <button
                type="button"
                onClick={() => onCreateNote()}
                title="New note"
                className="flex h-9 sm:h-8 items-center gap-1 rounded-l-md bg-zinc-900 px-3 sm:px-2.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
              <button
                type="button"
                onClick={() => setTemplateMenuOpen((v) => !v)}
                aria-label="New note from template"
                title="Create from template"
                className="flex h-9 sm:h-8 items-center justify-center rounded-r-md border-l border-zinc-700 bg-zinc-900 px-2 sm:px-1.5 text-white hover:bg-zinc-800 dark:border-zinc-300 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {templateMenuOpen && (
                <div className="absolute right-0 top-9 z-30 w-56 rounded-lg border border-zinc-200 bg-white py-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="px-3 py-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                    Start from template
                  </div>
                  {NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onCreateNote(tpl);
                        setTemplateMenuOpen(false);
                      }}
                      className="flex w-full flex-col px-3 py-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
                    >
                      <span className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                        {tpl.name}
                      </span>
                      <span className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            notes.length > 0 && (
              <button
                type="button"
                onClick={onEmptyTrash}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                Empty Trash
              </button>
            )
          )}
        </div>
      </div>

      {/* Live Search */}
      <div className="border-b border-zinc-100 px-3 py-2.5 dark:border-zinc-800/80">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search notes, #tags..."
            className="w-full rounded-md bg-zinc-100/80 py-2 sm:py-1.5 pl-8 pr-8 text-[16px] sm:text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:bg-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-300 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:ring-zinc-700"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 flex h-7 w-7 items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Note Rows */}
      <div className="flex-1 overflow-y-auto">
        {notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {searchQuery
                ? 'No matching notes'
                : isTrashView
                  ? 'Trash is empty'
                  : 'No notes here yet'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {searchQuery
                ? 'Try a different search term or clear your filter.'
                : isTrashView
                  ? 'Deleted notes appear here before permanent removal.'
                  : 'Capture a thought, meeting summary, or checklist.'}
            </p>
            {!isTrashView && !searchQuery && (
              <button
                type="button"
                onClick={() => onCreateNote()}
                className="mt-4 rounded-md bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                Create Note
              </button>
            )}
          </div>
        ) : (
          <>
            {pinnedNotes.length > 0 && (
              <div>
                <div className="px-4 pt-3 pb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                  Pinned
                </div>
                {pinnedNotes.map(renderNoteRow)}
              </div>
            )}
            {regularNotes.length > 0 && (
              <div>
                {pinnedNotes.length > 0 && (
                  <div className="px-4 pt-3 pb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                    Notes
                  </div>
                )}
                {regularNotes.map(renderNoteRow)}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
