export type SourceType = 'text' | 'pdf' | 'office' | 'image' | 'youtube' | 'link';

export interface Subject {
  id: string;
  slug: string;
  name: string;
  description: string;
  created_by: string | null;
  created_at: string;
}

export interface NoteItem {
  id: string;
  subject_id: string;
  author_id: string | null;
  author_name: string;
  title: string;
  source_type: SourceType;
  source_url: string | null;
  storage_path: string | null;
  raw_text: string;
  cached_summary: string;
  tags: string[];
  created_at: string;
}

export interface FlashcardItem {
  id: string;
  note_id: string | null;
  subject_id: string;
  question: string;
  answer: string;
  created_at: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizItem {
  id: string;
  subject_id: string;
  note_id: string | null;
  title: string;
  questions: QuizQuestion[];
  author_name: string;
  created_at: string;
}

export interface Citation {
  noteId: string;
  noteTitle: string;
  sourceType: string;
  snippet: string;
}

export interface TutorMessage {
  id: string;
  subject_id: string;
  author_id: string | null;
  author_name: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  provider_used: string | null;
  image_url: string | null;
  created_at: string;
}

export interface RoomMessage {
  id: string;
  subject_id: string;
  author_id: string | null;
  author_name: string;
  content: string;
  message_type: 'chat' | 'note_alert';
  linked_note_id: string | null;
  created_at: string;
}

export interface ByokKeys {
  geminiKey?: string;
  groqKey?: string;
  openrouterKey?: string;
}
