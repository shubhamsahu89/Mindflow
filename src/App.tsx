import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, FileText, Network, Wand2 } from 'lucide-react';
import type {
  EditorMode,
  Folder,
  NavSection,
  Note,
  NoteTemplate,
  SortOption,
} from './types/note';
import { INITIAL_FOLDERS, INITIAL_NOTES } from './data/seedNotes';
import {
  extractAllTasks,
  formatJournalTitle,
  getAllNoteTags,
  getTodayDateKey,
  toggleTaskAtLine,
} from './utils/noteHelpers';
import { Sidebar } from './components/Sidebar';
import { NoteList } from './components/NoteList';
import { NoteEditor } from './components/NoteEditor';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { TasksView } from './components/TasksView';
import { GraphView } from './components/GraphView';
import { CommandPalette } from './components/CommandPalette';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_NOTES_KEY = 'folio.notes.v1';
const STORAGE_FOLDERS_KEY = 'folio.folders.v1';
const STORAGE_THEME_KEY = 'folio.theme.v1';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() =>
    loadStored<Note[]>(STORAGE_NOTES_KEY, INITIAL_NOTES)
  );
  const [folders, setFolders] = useState<Folder[]>(() =>
    loadStored<Folder[]>(STORAGE_FOLDERS_KEY, INITIAL_FOLDERS)
  );
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [activeSection, setActiveSection] = useState<NavSection>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => loadStored<Note[]>(STORAGE_NOTES_KEY, INITIAL_NOTES).find((n) => !n.trashed)?.id ?? null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [editorMode, setEditorMode] = useState<EditorMode>('write');
  const [focusMode, setFocusMode] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Mobile navigation drawers
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'editor'>('editor');

  // Persist notes & folders
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOTES_KEY, JSON.stringify(notes));
    } catch {
      // Ignore quota issues
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FOLDERS_KEY, JSON.stringify(folders));
    } catch {
      // Ignore quota issues
    }
  }, [folders]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  const handleOpenTodayJournal = useCallback(() => {
    const todayKey = getTodayDateKey();
    const existing = notes.find((n) => !n.trashed && n.dailyDate === todayKey);
    if (existing) {
      setActiveSection('daily');
      setSelectedNoteId(existing.id);
      setMobilePane('editor');
      return;
    }

    const journalFolderId =
      folders.find((f) => f.id === 'journal' || f.name.toLowerCase() === 'journal')?.id ??
      folders[0]?.id ??
      'personal';

    const nowIso = new Date().toISOString();
    const newNote: Note = {
      id: `daily-${todayKey}-${Date.now()}`,
      title: formatJournalTitle(todayKey),
      folderId: journalFolderId,
      tags: ['daily'],
      pinned: false,
      trashed: false,
      isDaily: true,
      dailyDate: todayKey,
      createdAt: nowIso,
      updatedAt: nowIso,
      content: `## Morning Intention\n\n\n## Today's Priorities\n- [ ] \n- [ ] \n- [ ] \n\n## Notes & Reflections\n\n`,
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveSection('daily');
    setSelectedNoteId(newNote.id);
    setEditorMode('write');
    setMobilePane('editor');
  }, [notes, folders]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        setFocusMode((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        handleOpenTodayJournal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleOpenTodayJournal]);

  // Derived metrics & indexes
  const activeNotes = useMemo(() => notes.filter((n) => !n.trashed), [notes]);
  const trashedNotes = useMemo(() => notes.filter((n) => n.trashed), [notes]);

  const allTasks = useMemo(
    () => extractAllTasks(notes, folders),
    [notes, folders]
  );

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const n of activeNotes) {
      map[n.folderId] = (map[n.folderId] ?? 0) + 1;
    }
    return map;
  }, [activeNotes]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of activeNotes) {
      for (const t of getAllNoteTags(n)) {
        map.set(t, (map.get(t) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [activeNotes]);

  // Filtered & sorted notes for the middle pane
  const visibleNotes = useMemo(() => {
    let base: Note[];
    if (activeSection === 'trash') {
      base = trashedNotes;
    } else if (activeSection === 'pinned') {
      base = activeNotes.filter((n) => n.pinned);
    } else if (activeSection === 'daily') {
      base = activeNotes.filter((n) => n.isDaily);
    } else if (activeSection === 'folder' && activeFolderId) {
      base = activeNotes.filter((n) => n.folderId === activeFolderId);
    } else if (activeSection === 'tag' && activeTag) {
      base = activeNotes.filter((n) => getAllNoteTags(n).includes(activeTag));
    } else {
      base = activeNotes;
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const cleanTag = q.startsWith('#') ? q.slice(1) : q;
      base = base.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          getAllNoteTags(n).some((t) => t.includes(cleanTag))
      );
    }

    return [...base].sort((a, b) => {
      if (sortBy === 'title') {
        return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
      }
      if (sortBy === 'created') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [
    activeSection,
    activeFolderId,
    activeTag,
    activeNotes,
    trashedNotes,
    searchQuery,
    sortBy,
  ]);

  const listHeading = useMemo(() => {
    if (activeSection === 'all') return 'All Notes';
    if (activeSection === 'pinned') return 'Pinned';
    if (activeSection === 'daily') return 'Daily Journal';
    if (activeSection === 'trash') return 'Trash';
    if (activeSection === 'folder') {
      return folders.find((f) => f.id === activeFolderId)?.name ?? 'Folder';
    }
    if (activeSection === 'tag' && activeTag) return `#${activeTag}`;
    return 'Notes';
  }, [activeSection, activeFolderId, activeTag, folders]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  // Handlers
  const handleCreateNote = useCallback(
    (template?: NoteTemplate) => {
      const nowIso = new Date().toISOString();
      const targetFolder =
        activeSection === 'folder' && activeFolderId
          ? activeFolderId
          : template?.folderId && folders.some((f) => f.id === template.folderId)
            ? template.folderId
            : folders[0]?.id ?? 'personal';

      const newNote: Note = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: template?.title ?? '',
        content: template?.content ?? '',
        folderId: targetFolder,
        tags:
          activeSection === 'tag' && activeTag
            ? Array.from(new Set([...(template?.tags ?? []), activeTag]))
            : [...(template?.tags ?? [])],
        pinned: false,
        trashed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setNotes((prev) => [newNote, ...prev]);
      if (activeSection === 'tasks' || activeSection === 'graph' || activeSection === 'trash') {
        setActiveSection('all');
      }
      setSelectedNoteId(newNote.id);
      setEditorMode('write');
      setMobilePane('editor');
    },
    [activeSection, activeFolderId, activeTag, folders]
  );

  const handleUpdateNote = useCallback((id: string, patch: Partial<Note>) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, ...patch, updatedAt: new Date().toISOString() }
          : n
      )
    );
  }, []);

  const handleTogglePin = useCallback((id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  }, []);

  const handleTrashNote = useCallback((id: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, trashed: true, pinned: false } : n
      )
    );
    setSelectedNoteId((curr) => {
      if (curr !== id) return curr;
      const next = notes.find((n) => !n.trashed && n.id !== id);
      return next?.id ?? null;
    });
  }, [notes]);

  const handleRestoreNote = useCallback((id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, trashed: false } : n))
    );
  }, []);

  const handlePermanentDelete = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setSelectedNoteId((curr) => (curr === id ? null : curr));
  }, []);

  const handleEmptyTrash = useCallback(() => {
    setNotes((prev) => prev.filter((n) => !n.trashed));
    if (selectedNote?.trashed) setSelectedNoteId(null);
  }, [selectedNote]);

  const handleDuplicateNote = useCallback(
    (id: string) => {
      const source = notes.find((n) => n.id === id);
      if (!source) return;
      const nowIso = new Date().toISOString();
      const copy: Note = {
        ...source,
        id: `note-${Date.now()}`,
        title: `${source.title || 'Untitled Note'} (Copy)`,
        pinned: false,
        isDaily: false,
        dailyDate: undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setNotes((prev) => [copy, ...prev]);
      setSelectedNoteId(copy.id);
    },
    [notes]
  );

  const handleCreateFolder = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const id = `folder-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    setFolders((prev) => [...prev, { id, name: clean }]);
    setActiveSection('folder');
    setActiveFolderId(id);
  }, []);

  const handleEnsureFolder = useCallback(
    (name: string): string => {
      const existing = folders.find(
        (f) => f.name.toLowerCase() === name.trim().toLowerCase()
      );
      if (existing) return existing.id;
      const clean = name.trim() || 'Personal';
      const id = `folder-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      setFolders((prev) => [...prev, { id, name: clean }]);
      return id;
    },
    [folders]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const fallbackId =
        folders.find((f) => f.id !== folderId)?.id ?? 'personal';
      setNotes((prev) =>
        prev.map((n) =>
          n.folderId === folderId ? { ...n, folderId: fallbackId } : n
        )
      );
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      if (activeFolderId === folderId) {
        setActiveSection('all');
        setActiveFolderId(null);
      }
    },
    [folders, activeFolderId]
  );

  const handleOpenWikiLink = useCallback(
    (title: string) => {
      const target = notes.find(
        (n) => !n.trashed && n.title.trim().toLowerCase() === title.trim().toLowerCase()
      );
      if (target) {
        if (activeSection === 'tasks' || activeSection === 'graph' || activeSection === 'trash') {
          setActiveSection('all');
        }
        setSelectedNoteId(target.id);
        setMobilePane('editor');
        return;
      }

      // Create the linked note immediately (Obsidian-style)
      const nowIso = new Date().toISOString();
      const created: Note = {
        id: `note-${Date.now()}`,
        title: title.trim(),
        content: '',
        folderId: folders[0]?.id ?? 'personal',
        tags: [],
        pinned: false,
        trashed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setNotes((prev) => [created, ...prev]);
      setActiveSection('all');
      setSelectedNoteId(created.id);
      setEditorMode('write');
      setMobilePane('editor');
    },
    [notes, folders, activeSection]
  );

  const handleSelectNoteFromAnywhere = useCallback((noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveSection((prev) =>
      prev === 'tasks' || prev === 'graph' ? 'all' : prev
    );
    setMobilePane('editor');
  }, []);

  const handleToggleTaskInNote = useCallback((noteId: string, lineIndex: number) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              content: toggleTaskAtLine(n.content, lineIndex),
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );
  }, []);

  const handleInsertAiIntoActiveNote = useCallback(
    (text: string) => {
      if (!selectedNote || selectedNote.trashed) return;
      const sep = selectedNote.content.trim() ? '\n\n' : '';
      handleUpdateNote(selectedNote.id, {
        content: `${selectedNote.content.trimEnd()}${sep}${text}`,
      });
    },
    [selectedNote, handleUpdateNote]
  );

  const handleCreateNoteFromAi = useCallback(
    (title: string, content: string, tags?: string[]) => {
      const nowIso = new Date().toISOString();
      const targetFolder =
        activeSection === 'folder' && activeFolderId
          ? activeFolderId
          : folders[0]?.id ?? 'personal';
      const cleanTags = (tags ?? [])
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean);

      const created: Note = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim() || 'AI Generated Note',
        content: content.trim(),
        folderId: targetFolder,
        tags: Array.from(new Set(cleanTags)),
        pinned: false,
        trashed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setNotes((prev) => [created, ...prev]);
      if (activeSection === 'tasks' || activeSection === 'graph' || activeSection === 'trash') {
        setActiveSection('all');
      }
      setSelectedNoteId(created.id);
      setEditorMode('preview');
      setMobilePane('editor');
    },
    [activeSection, activeFolderId, folders]
  );

  const isSpecialView = activeSection === 'tasks' || activeSection === 'graph';

  const sidebarNode = (
    <Sidebar
      activeSection={activeSection}
      activeFolderId={activeFolderId}
      activeTag={activeTag}
      folders={folders}
      folderCounts={folderCounts}
      tagCounts={tagCounts}
      counts={{
        all: activeNotes.length,
        pinned: activeNotes.filter((n) => n.pinned).length,
        openTasks: allTasks.filter((t) => !t.completed).length,
        trash: trashedNotes.length,
      }}
      darkMode={darkMode}
      onSelectSection={(sec) => {
        setActiveSection(sec);
        setActiveFolderId(null);
        setActiveTag(null);
        if (sec !== 'tasks' && sec !== 'graph') setMobilePane('list');
      }}
      onSelectFolder={(folderId) => {
        setActiveSection('folder');
        setActiveFolderId(folderId);
        setActiveTag(null);
        setMobilePane('list');
      }}
      onSelectTag={(tag) => {
        setActiveSection('tag');
        setActiveTag(tag);
        setActiveFolderId(null);
        setMobilePane('list');
      }}
      onOpenTodayJournal={handleOpenTodayJournal}
      onCreateFolder={handleCreateFolder}
      onDeleteFolder={handleDeleteFolder}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      onOpenCommandPalette={() => setCommandOpen(true)}
      onCloseMobile={() => setMobileSidebarOpen(false)}
    />
  );

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Desktop Left Sidebar */}
      {!focusMode && <div className="hidden lg:flex h-full">{sidebarNode}</div>}

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileSidebarOpen(false);
          }}
        >
          <div className="h-full pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl">
            {sidebarNode}
          </div>
          <div className="flex-1 bg-zinc-950/35 backdrop-blur-[1px]" />
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {isSpecialView ? (
            activeSection === 'tasks' ? (
              <TasksView
                tasks={allTasks}
                onToggleTask={handleToggleTaskInNote}
                onOpenNote={handleSelectNoteFromAnywhere}
                onOpenMenu={() => setMobileSidebarOpen(true)}
              />
            ) : (
              <GraphView
                notes={notes}
                folders={folders}
                onOpenNote={handleSelectNoteFromAnywhere}
                onOpenMenu={() => setMobileSidebarOpen(true)}
              />
            )
          ) : (
            <>
              {/* Middle Note List Pane */}
              {!focusMode && (
                <div
                  className={`${
                    mobilePane === 'list' ? 'flex w-full' : 'hidden'
                  } sm:flex sm:w-auto h-full`}
                >
                  <NoteList
                    heading={listHeading}
                    notes={visibleNotes}
                    folders={folders}
                    selectedNoteId={selectedNoteId}
                    searchQuery={searchQuery}
                    sortBy={sortBy}
                    isTrashView={activeSection === 'trash'}
                    onSearchChange={setSearchQuery}
                    onSortChange={setSortBy}
                    onSelectNote={(id) => {
                      setSelectedNoteId(id);
                      setMobilePane('editor');
                    }}
                    onCreateNote={handleCreateNote}
                    onRestoreNote={handleRestoreNote}
                    onPermanentDelete={handlePermanentDelete}
                    onEmptyTrash={handleEmptyTrash}
                    onOpenMenu={() => setMobileSidebarOpen(true)}
                  />
                </div>
              )}

              {/* Editor Pane */}
              <div
                className={`${
                  mobilePane === 'editor' || focusMode ? 'flex' : 'hidden'
                } sm:flex min-w-0 flex-1 h-full`}
              >
                <NoteEditor
                  note={selectedNote}
                  allNotes={notes}
                  folders={folders}
                  editorMode={editorMode}
                  focusMode={focusMode}
                  aiPanelOpen={aiPanelOpen}
                  onChangeEditorMode={setEditorMode}
                  onToggleFocusMode={() => setFocusMode((v) => !v)}
                  onToggleAiPanel={() => setAiPanelOpen((v) => !v)}
                  onUpdateNote={handleUpdateNote}
                  onTogglePin={handleTogglePin}
                  onTrashNote={handleTrashNote}
                  onRestoreNote={handleRestoreNote}
                  onDuplicateNote={handleDuplicateNote}
                  onOpenWikiLink={handleOpenWikiLink}
                  onTagClick={(tag) => {
                    setActiveSection('tag');
                    setActiveTag(tag);
                    setActiveFolderId(null);
                    setFocusMode(false);
                    setMobilePane('list');
                  }}
                  onCreateNote={() => handleCreateNote()}
                  onEnsureFolder={handleEnsureFolder}
                  onMobileBack={() => setMobilePane('list')}
                  onOpenMenu={() => setMobileSidebarOpen(true)}
                />
              </div>
            </>
          )}

          {/* Ask AI Slide-over Panel */}
          <AiAssistantPanel
            open={aiPanelOpen}
            activeNote={selectedNote}
            allNotes={notes}
            folders={folders}
            onClose={() => setAiPanelOpen(false)}
            onSelectNote={handleSelectNoteFromAnywhere}
            onInsertIntoNote={handleInsertAiIntoActiveNote}
            onCreateNoteFromAi={handleCreateNoteFromAi}
          />
        </div>

        {/* Mobile Bottom Thumb Bar (< 640px) */}
        <nav
          aria-label="Mobile navigation"
          className="grid h-13 shrink-0 grid-cols-4 border-t border-zinc-200 bg-white/95 backdrop-blur-md sm:hidden dark:border-zinc-800 dark:bg-zinc-950/95"
        >
          <button
            type="button"
            onClick={() => {
              setAiPanelOpen(false);
              if (isSpecialView) setActiveSection('all');
              setMobilePane('list');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer ${
              !isSpecialView && !aiPanelOpen
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <FileText className="h-4.5 w-4.5" />
            <span>Notes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAiPanelOpen(false);
              setActiveSection('tasks');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer ${
              activeSection === 'tasks' && !aiPanelOpen
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <CheckSquare className="h-4.5 w-4.5" />
            <span>Tasks</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAiPanelOpen(false);
              setActiveSection('graph');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer ${
              activeSection === 'graph' && !aiPanelOpen
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Network className="h-4.5 w-4.5" />
            <span>Graph</span>
          </button>

          <button
            type="button"
            onClick={() => setAiPanelOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer ${
              aiPanelOpen
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Wand2 className="h-4.5 w-4.5" />
            <span>Ask AI</span>
          </button>
        </nav>
      </div>

      {/* Command Palette (Cmd+K) */}
      <CommandPalette
        open={commandOpen}
        notes={notes}
        folders={folders}
        darkMode={darkMode}
        onClose={() => setCommandOpen(false)}
        onSelectNote={handleSelectNoteFromAnywhere}
        onCreateNote={handleCreateNote}
        onOpenTodayJournal={handleOpenTodayJournal}
        onOpenTasks={() => setActiveSection('tasks')}
        onOpenGraph={() => setActiveSection('graph')}
        onToggleAiPanel={() => setAiPanelOpen((v) => !v)}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />
      {/* Offline notice */}
      <OfflineIndicator />
    </div>
  );
}
