import React, { useRef, useState } from 'react';
import { ArrowUp, Check, FilePlus2, Loader2, RotateCcw, Trash2, X } from 'lucide-react';
import type { AiChatMessage, Folder, Note } from '../types/note';
import { runAiAsk } from '../services/aiClient';
import { MarkdownRenderer } from './MarkdownRenderer';

interface AiAssistantPanelProps {
  open: boolean;
  activeNote: Note | null;
  allNotes: Note[];
  folders: Folder[];
  onClose: () => void;
  onSelectNote: (noteId: string) => void;
  onInsertIntoNote?: (text: string) => void;
  onCreateNoteFromAi?: (title: string, content: string, tags?: string[]) => void;
}

const STARTER_PROMPTS = [
  'Summarize my open tasks across all notes',
  'What themes connect my recent notes?',
  'Summarize the active note in 3 bullets',
  'Draft a short action plan from this note',
];

export function AiAssistantPanel({
  open,
  activeNote,
  allNotes,
  folders,
  onClose,
  onSelectNote,
  onInsertIntoNote,
  onCreateNoteFromAi,
}: AiAssistantPanelProps) {
  const [scope, setScope] = useState<'all' | 'current'>('all');
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [savedMsgIds, setSavedMsgIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const folderMap = new Map(folders.map((f) => [f.id, f.name]));
  const noteMap = new Map(allNotes.map((n) => [n.id, n]));

  const sendQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    });

    try {
      const targetNotes =
        scope === 'current' && activeNote
          ? [activeNote]
          : allNotes.filter((n) => !n.trashed);

      const response = await runAiAsk({
        question: q,
        scope: scope === 'current' && activeNote ? 'current' : 'all',
        notes: targetNotes.map((n) => ({
          id: n.id,
          title: n.title || 'Untitled Note',
          folder: folderMap.get(n.folderId) ?? 'Personal',
          tags: n.tags,
          updatedAt: n.updatedAt,
          content: n.content,
        })),
        history: nextHistory
          .filter((m) => !m.error)
          .slice(-6)
          .map((m) => ({ role: m.role, text: m.text })),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: response.answer,
          citedNoteIds: response.citedNoteIds,
          suggestedFollowUps: response.suggestedFollowUps,
          suggestedNoteTitle: response.suggestedNoteTitle || undefined,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach AI right now. Please try again.',
          retryPrompt: q,
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      });
    }
  };

  return (
    <aside
      aria-label="Ask AI panel"
      className="fixed inset-0 z-50 flex h-full w-full shrink-0 flex-col border-l border-zinc-200 bg-zinc-50 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:static sm:z-auto sm:w-[356px] sm:bg-zinc-50/70 sm:pt-0 sm:pb-0 dark:border-zinc-800 dark:bg-zinc-950 sm:dark:bg-zinc-900/50"
    >
      {/* Header */}
      <div className="flex h-13 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
        <span className="text-[14px] sm:text-[13.5px] font-semibold text-zinc-900 dark:text-zinc-100">
          Ask Your Notes
        </span>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="flex h-10 w-10 sm:h-7 sm:w-7 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            >
              <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask AI panel"
            className="flex h-10 w-10 sm:h-7 sm:w-7 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="h-4.5 w-4.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Scope selector */}
      <div className="border-b border-zinc-200/80 px-4 py-2.5 dark:border-zinc-800">
        <div className="grid grid-cols-2 rounded-md bg-zinc-200/60 p-0.5 dark:bg-zinc-800/80">
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded py-1 text-xs font-medium transition-colors cursor-pointer ${
              scope === 'all'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            All Notes ({allNotes.filter((n) => !n.trashed).length})
          </button>
          <button
            type="button"
            disabled={!activeNote}
            onClick={() => setScope('current')}
            className={`rounded py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 ${
              scope === 'current'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Active Note
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {messages.length === 0 ? (
          <div className="pt-4">
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Ask questions, synthesize patterns, or pull action items directly from{' '}
              {scope === 'current' && activeNote
                ? `"${activeNote.title || 'Untitled Note'}"`
                : 'your entire notebook'}
              .
            </p>
            <div className="mt-5 space-y-2">
              <div className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                Try asking
              </div>
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="block w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-left text-xs text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-2">
              <div className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                {msg.role === 'user' ? 'You' : 'Folio AI'}
              </div>
              {msg.role === 'user' ? (
                <p className="text-[13.5px] font-medium leading-relaxed text-zinc-900 dark:text-zinc-100">
                  {msg.text}
                </p>
              ) : msg.error ? (
                <div className="rounded-md border border-red-200 bg-red-50/70 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 space-y-2">
                  <p className="leading-relaxed">{msg.text}</p>
                  {msg.retryPrompt && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                        void sendQuestion(msg.retryPrompt!);
                      }}
                      className="inline-flex items-center gap-1.5 font-medium text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50 dark:text-red-200 dark:hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retry
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="rounded-lg border border-zinc-200/80 bg-white px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
                    <MarkdownRenderer content={msg.text} compact />
                  </div>

                  {/* Grounded note citations */}
                  {msg.citedNoteIds && msg.citedNoteIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      <span>Sources:</span>
                      {msg.citedNoteIds
                        .map((id) => noteMap.get(id))
                        .filter((n): n is Note => Boolean(n))
                        .map((cited, idx) => (
                          <React.Fragment key={cited.id}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <button
                              type="button"
                              onClick={() => onSelectNote(cited.id)}
                              className="font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                            >
                              {cited.title || 'Untitled Note'}
                            </button>
                          </React.Fragment>
                        ))}
                    </div>
                  )}

                  {/* Quick save / insert actions */}
                  <div className="flex flex-wrap items-center gap-3">
                    {onCreateNoteFromAi && (
                      <button
                        type="button"
                        onClick={() => {
                          const title = msg.suggestedNoteTitle || 'AI Generated Note';
                          onCreateNoteFromAi(title, msg.text);
                          setSavedMsgIds((prev) => ({ ...prev, [msg.id]: true }));
                        }}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                      >
                        {savedMsgIds[msg.id] ? (
                          <>
                            <Check className="h-3 w-3" />
                            Saved as note
                          </>
                        ) : (
                          <>
                            <FilePlus2 className="h-3 w-3" />
                            Save as new note
                          </>
                        )}
                      </button>
                    )}

                    {activeNote && !activeNote.trashed && onInsertIntoNote && (
                      <button
                        type="button"
                        onClick={() => onInsertIntoNote(msg.text)}
                        className="text-[11.5px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                      >
                        + Append to active note
                      </button>
                    )}
                  </div>

                  {/* Follow-up prompts */}
                  {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                    <div className="flex flex-col gap-1 pt-1">
                      {msg.suggestedFollowUps.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => void sendQuestion(f)}
                          className="text-left text-xs text-zinc-500 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        >
                          → {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Reading your notes…</span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(input);
        }}
        className="border-t border-zinc-200 p-3 dark:border-zinc-800"
      >
        <div className="flex items-end gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 focus-within:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:focus-within:border-zinc-600">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendQuestion(input);
              }
            }}
            rows={1}
            placeholder="Ask anything about your notes..."
            className="max-h-28 flex-1 resize-none bg-transparent py-1 text-[16px] sm:text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send question"
            className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-md bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-35 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <ArrowUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
}
