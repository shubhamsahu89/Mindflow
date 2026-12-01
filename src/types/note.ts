export interface Note {
  id: string;
  title: string;
  content: string;
  folderId: string;
  tags: string[];
  pinned: boolean;
  trashed: boolean;
  isDaily?: boolean;
  dailyDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
}

export type NavSection = 'all' | 'pinned' | 'daily' | 'tasks' | 'graph' | 'trash' | 'folder' | 'tag';

export type EditorMode = 'write' | 'split' | 'preview';

export type SortOption = 'updated' | 'created' | 'title';

export type AiAction =
  | 'summarize'
  | 'polish'
  | 'extract_tasks'
  | 'continue'
  | 'outline'
  | 'simplify'
  | 'custom';

export interface AiOrganizeResult {
  suggestedTitle: string;
  suggestedFolder: string;
  suggestedTags: string[];
  relatedNoteTitles: string[];
  oneLineSummary: string;
  extractedTasks: string[];
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedNoteTitle?: string;
  citedNoteIds?: string[];
  suggestedFollowUps?: string[];
  error?: boolean;
  retryPrompt?: string;
}

export interface ExtractedTask {
  noteId: string;
  noteTitle: string;
  folderName: string;
  lineIndex: number;
  text: string;
  completed: boolean;
}

export interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  folderId: string;
  tags: string[];
  title: string;
  content: string;
}
