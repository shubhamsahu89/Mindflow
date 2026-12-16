import React, { useState } from 'react';
import {
  Calendar,
  CheckSquare,
  Command,
  FileText,
  Folder as FolderIcon,
  Hash,
  Moon,
  Network,
  Pin,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Folder, NavSection } from '../types/note';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeSection: NavSection;
  activeFolderId: string | null;
  activeTag: string | null;
  folders: Folder[];
  folderCounts: Record<string, number>;
  tagCounts: Array<{ tag: string; count: number }>;
  counts: {
    all: number;
    pinned: number;
    openTasks: number;
    trash: number;
  };
  darkMode: boolean;
  onSelectSection: (section: NavSection) => void;
  onSelectFolder: (folderId: string) => void;
  onSelectTag: (tag: string) => void;
  onOpenTodayJournal: () => void;
  onCreateFolder: (name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleDarkMode: () => void;
  onOpenCommandPalette: () => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  activeSection,
  activeFolderId,
  activeTag,
  folders,
  folderCounts,
  tagCounts,
  counts,
  darkMode,
  onSelectSection,
  onSelectFolder,
  onSelectTag,
  onOpenTodayJournal,
  onCreateFolder,
  onDeleteFolder,
  onToggleDarkMode,
  onOpenCommandPalette,
  onCloseMobile,
}: SidebarProps) {
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const handleFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed);
    setNewFolderName('');
    setAddingFolder(false);
  };

  const navItemClass = (isActive: boolean) =>
    `group flex w-full min-h-[40px] lg:min-h-0 items-center justify-between rounded-md px-2.5 py-2 lg:py-1.5 text-[14px] lg:text-[13.5px] transition-colors cursor-pointer ${
      isActive
        ? 'bg-zinc-200/75 font-medium text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
    }`;

  return (
    <aside className="flex h-full w-[264px] sm:w-[244px] shrink-0 flex-col border-r border-zinc-200 bg-zinc-50/95 lg:bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-950 lg:dark:bg-zinc-900/50">
      {/* Brand header — single wordmark, zero clutter */}
      <div className="flex h-13 items-center justify-between px-4">
        <span className="font-serif text-[19px] font-medium tracking-tight text-zinc-950 dark:text-zinc-50 select-none">
          Folio
        </span>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="flex h-10 w-10 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Main navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-6">
        <nav aria-label="Workspace views" className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection('all');
              onCloseMobile?.();
            }}
            className={navItemClass(activeSection === 'all')}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <FileText className="h-4 w-4 opacity-70" />
              All Notes
            </span>
            <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('pinned');
              onCloseMobile?.();
            }}
            className={navItemClass(activeSection === 'pinned')}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Pin className="h-4 w-4 opacity-70" />
              Pinned
            </span>
            {counts.pinned > 0 && (
              <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                {counts.pinned}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenTodayJournal();
              onCloseMobile?.();
            }}
            className={navItemClass(activeSection === 'daily')}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Calendar className="h-4 w-4 opacity-70" />
              Today&apos;s Journal
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('tasks');
              onCloseMobile?.();
            }}
            className={navItemClass(activeSection === 'tasks')}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <CheckSquare className="h-4 w-4 opacity-70" />
              Tasks
            </span>
            {counts.openTasks > 0 && (
              <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                {counts.openTasks}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('graph');
              onCloseMobile?.();
            }}
            className={navItemClass(activeSection === 'graph')}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Network className="h-4 w-4 opacity-70" />
              Knowledge Graph
            </span>
          </button>
        </nav>

        {/* Folders */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2.5">
            <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
              Folders
            </span>
            <button
              type="button"
              onClick={() => setAddingFolder((prev) => !prev)}
              aria-label="New folder"
              className="flex h-8 w-8 lg:h-6 lg:w-6 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {addingFolder && (
            <form onSubmit={handleFolderSubmit} className="mb-1.5 px-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setAddingFolder(false);
                    setNewFolderName('');
                  }
                }}
                placeholder="Folder name..."
                autoFocus
                className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-[16px] sm:text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </form>
          )}

          <div className="space-y-0.5">
            {folders.map((folder) => {
              const isSelected = activeSection === 'folder' && activeFolderId === folder.id;
              const canDelete = folders.length > 1 && folder.id !== 'personal';
              return (
                <div key={folder.id} className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFolder(folder.id);
                      onCloseMobile?.();
                    }}
                    className={navItemClass(isSelected)}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <FolderIcon className="h-4 w-4 shrink-0 opacity-65" />
                      <span className="truncate">{folder.name}</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500 ${
                        canDelete ? 'lg:group-hover:opacity-0 pr-6 lg:pr-0' : ''
                      }`}
                    >
                      {folderCounts[folder.id] ?? 0}
                    </span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteFolder(folder.id);
                      }}
                      title={`Delete ${folder.name} folder`}
                      aria-label={`Delete ${folder.name} folder`}
                      className="absolute right-1.5 flex lg:hidden lg:group-hover:flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:hover:bg-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tags — unboxed typographic list */}
        {tagCounts.length > 0 && (
          <div>
            <div className="mb-1.5 px-2.5">
              <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                Tags
              </span>
            </div>
            <div className="space-y-0.5">
              {tagCounts.map(({ tag, count }) => {
                const isSelected = activeSection === 'tag' && activeTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      onSelectTag(tag);
                      onCloseMobile?.();
                    }}
                    className={navItemClass(isSelected)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Hash className="h-3.5 w-3.5 shrink-0 opacity-55" />
                      <span className="truncate">{tag}</span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Trash */}
        <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70">
          <button
            type="button"
            onClick={() => {
              onSelectSection('trash');
              onCloseMobile?.();
            }}
            className={navItemClass(activeSection === 'trash')}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Trash2 className="h-4 w-4 opacity-70" />
              Trash
            </span>
            {counts.trash > 0 && (
              <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                {counts.trash}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Bottom utility bar */}
      <div className="border-t border-zinc-200 px-3 py-2.5 space-y-2 dark:border-zinc-800">
        <PWAInstallButton />
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Command className="h-3.5 w-3.5" />
            <span>Quick Find</span>
            <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">⌘K</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Light mode' : 'Dark mode'}
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
}
