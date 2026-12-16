import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Menu, Search } from 'lucide-react';
import type { ExtractedTask } from '../types/note';

interface TasksViewProps {
  tasks: ExtractedTask[];
  onToggleTask: (noteId: string, lineIndex: number) => void;
  onOpenNote: (noteId: string) => void;
  onOpenMenu?: () => void;
}

export function TasksView({ tasks, onToggleTask, onOpenNote, onOpenMenu }: TasksViewProps) {
  const [filter, setFilter] = useState<'open' | 'completed' | 'all'>('open');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filter === 'open' && t.completed) return false;
      if (filter === 'completed' && !t.completed) return false;
      if (q) {
        return (
          t.text.toLowerCase().includes(q) ||
          t.noteTitle.toLowerCase().includes(q) ||
          t.folderName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, filter, query]);

  const openCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.filter((t) => t.completed).length;

  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-white dark:bg-zinc-950">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2.5 sm:h-13 sm:flex-nowrap sm:px-6 sm:py-0 dark:border-zinc-800">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="flex h-10 w-10 -ml-1 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          )}
          <h1 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
            Tasks
          </h1>
          <span className="truncate font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
            {openCount} open · {completedCount} done
          </span>
        </div>

        <div className="flex items-center rounded-md bg-zinc-100 p-0.5 dark:bg-zinc-900 shrink-0">
          {(
            [
              { id: 'open', label: 'Open' },
              { id: 'completed', label: 'Done' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded px-2.5 py-1.5 sm:px-3 sm:py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-10 sm:py-8">
        <div className="mx-auto max-w-[760px]">
          <div className="relative mb-5 sm:mb-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tasks by keyword or note title..."
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/60 py-2.5 sm:py-2 pl-9 pr-4 text-[16px] sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-100 dark:focus:border-zinc-700"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-serif text-xl text-zinc-800 dark:text-zinc-200">
                {filter === 'open' ? 'All caught up' : 'No matching tasks'}
              </p>
              <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                Add <code className="font-mono text-xs">- [ ]</code> checklists inside any note or use AI Extract Tasks to populate this list.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filtered.map((task) => (
                <li
                  key={`${task.noteId}-${task.lineIndex}`}
                  className="group flex items-start justify-between gap-3 py-3.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.noteId, task.lineIndex)}
                      aria-label={
                        task.completed ? 'Mark task incomplete' : 'Mark task complete'
                      }
                      className="-m-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-md cursor-pointer"
                    >
                      <span
                        className={`flex h-5 w-5 sm:h-4.5 sm:w-4.5 items-center justify-center rounded border transition-colors ${
                          task.completed
                            ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                            : 'border-zinc-300 bg-white hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                        }`}
                      >
                        {task.completed && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                    </button>
                    <div className="min-w-0 pt-0.5">
                      <p
                        className={`text-[15px] sm:text-[14.5px] leading-snug ${
                          task.completed
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {task.text}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                        <span>{task.folderName}</span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onOpenNote(task.noteId)}
                          className="text-left hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                        >
                          {task.noteTitle}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenNote(task.noteId)}
                    title={`Open ${task.noteTitle}`}
                    aria-label={`Open ${task.noteTitle}`}
                    className="flex h-10 w-10 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-zinc-400 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-all cursor-pointer"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
