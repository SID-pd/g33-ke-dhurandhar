'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookOpen,
  FileText,
  Image as ImageIcon,
  Link2,
  Plus,
  Search,
  Video,
  X,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { buildByokHeaders } from '@/lib/byok';
import { buildRoomieHeaders, type RoomieName } from '@/lib/roomie';
import type { FlashcardItem, NoteItem, QuizItem, SourceType, Subject } from '@/lib/types';

interface NotesLibraryProps {
  subject: Subject;
  notes: NoteItem[];
  flashcards: FlashcardItem[];
  quizzes: QuizItem[];
  roomieName: RoomieName | null;
  onRequireIdentity: () => void;
  onRefresh: () => void;
  selectedNoteId: string | null;
  onSelectNote: (noteId: string | null) => void;
}

const SOURCE_ICON: Record<SourceType, typeof FileText> = {
  text: FileText,
  pdf: BookOpen,
  office: Layers,
  image: ImageIcon,
  youtube: Video,
  link: Link2,
};

export function NotesLibrary({
  subject,
  notes,
  flashcards,
  quizzes,
  roomieName,
  onRequireIdentity,
  onRefresh,
  selectedNoteId,
  onSelectNote,
}: NotesLibraryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<Array<{ note_id: string; note_title: string; content: string }> | null>(null);
  const [searching, setSearching] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [sourceType, setSourceType] = useState<SourceType>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const [subView, setSubView] = useState<'notes' | 'flashcards' | 'quizzes'>('notes');
  const [flippedCard, setFlippedCard] = useState<Record<string, boolean>>({});
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const selectedNote = notes.find((n) => n.id === selectedNoteId) || null;

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchHits(null);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/api/notes/search?q=${encodeURIComponent(searchQuery)}&subjectId=${encodeURIComponent(subject.id)}`,
        { headers: buildByokHeaders() }
      );
      const data = (await res.json()) as {
        results?: Array<{ note_id: string; note_title: string; content: string }>;
      };
      setSearchHits(data.results || []);
    } finally {
      setSearching(false);
    }
  }

  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    if (!roomieName) {
      onRequireIdentity();
      return;
    }
    setUploading(true);
    setUploadErr(null);

    try {
      let res: Response;
      if (sourceType === 'pdf' || sourceType === 'office' || sourceType === 'image') {
        if (!file) throw new Error('Select a file.');
        const fd = new FormData();
        fd.append('subjectId', subject.id);
        fd.append('title', title);
        fd.append('sourceType', sourceType);
        fd.append('authorName', roomieName);
        fd.append('file', file);
        res = await fetch('/api/notes/ingest', {
          method: 'POST',
          headers: {
            ...buildByokHeaders(),
            ...buildRoomieHeaders(roomieName),
          },
          body: fd,
        });
      } else {
        res = await fetch('/api/notes/ingest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildByokHeaders(),
            ...buildRoomieHeaders(roomieName),
          },
          body: JSON.stringify({
            subjectId: subject.id,
            title,
            sourceType,
            authorName: roomieName,
            sourceUrl: sourceType === 'youtube' || sourceType === 'link' ? sourceUrl : undefined,
            content: sourceType === 'text' ? content : undefined,
          }),
        });
      }

      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setShowAdd(false);
      setTitle('');
      setContent('');
      setSourceUrl('');
      setFile(null);
      onRefresh();
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setUploading(false);
    }
  }

  async function handleGenerateQuiz(noteId?: string) {
    if (!roomieName) {
      onRequireIdentity();
      return;
    }
    setGeneratingQuiz(true);
    try {
      const res = await fetch('/api/tutor/quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildByokHeaders(),
          ...buildRoomieHeaders(roomieName),
        },
        body: JSON.stringify({
          subjectId: subject.id,
          noteId,
          count: 5,
          authorName: roomieName,
        }),
      });
      const data = (await res.json()) as { quiz?: QuizItem; error?: string };
      if (!res.ok || !data.quiz) {
        alert(data.error || 'Could not generate quiz');
        return;
      }
      setSubView('quizzes');
      setActiveQuiz(data.quiz);
      setQuizAnswers({});
      onRefresh();
    } finally {
      setGeneratingQuiz(false);
    }
  }

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Control Bar */}
      <div className="spatial-glass flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-2.5">
        <div className="flex items-center gap-1 rounded-xl bg-slate-900/[0.05] p-1 dark:bg-white/[0.04]">
          {(['notes', 'flashcards', 'quizzes'] as const).map((view) => (
            <button
              key={view}
              onClick={() => setSubView(view)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                subView === view
                  ? 'bg-white text-slate-950 shadow-sm dark:bg-white/12 dark:text-white dark:shadow-none'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {view === 'notes' && `Notes (${notes.length})`}
              {view === 'flashcards' && `Cards (${flashcards.length})`}
              {view === 'quizzes' && `Quiz (${quizzes.length})`}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="flex min-w-[200px] max-w-sm flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) setSearchHits(null);
              }}
              placeholder="Search notes..."
              className="w-full rounded-xl border border-slate-900/10 bg-white/70 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/25"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl border border-slate-900/10 bg-white/80 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/10"
          >
            {searching ? '...' : 'Find'}
          </button>
        </form>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleGenerateQuiz()}
            disabled={generatingQuiz || notes.length === 0}
            className="rounded-xl border border-slate-900/10 bg-white/80 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-white disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/10"
          >
            {generatingQuiz ? 'Building...' : 'New Quiz'}
          </button>
          <button
            onClick={() => (roomieName ? setShowAdd(true) : onRequireIdentity())}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* Search Matches */}
      {searchHits && (
        <div className="spatial-glass rounded-2xl p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Matches ({searchHits.length})
            </span>
            <button
              onClick={() => {
                setSearchHits(null);
                setSearchQuery('');
              }}
              className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Clear
            </button>
          </div>
          {searchHits.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No matches.</p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {searchHits.map((hit) => (
                <button
                  key={hit.note_id}
                  onClick={() => onSelectNote(hit.note_id)}
                  className="rounded-xl border border-slate-900/10 bg-white/70 p-2.5 text-left transition hover:border-slate-900/20 hover:bg-white dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25 dark:hover:bg-white/[0.07]"
                >
                  <div className="text-xs font-medium text-slate-900 dark:text-white">
                    {hit.note_title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">
                    {hit.content}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Notes Grid */}
      {subView === 'notes' && (
        <div className="grid gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
          {notes.length === 0 ? (
            <div className="spatial-glass col-span-full flex flex-col items-center justify-center rounded-3xl py-16 text-center">
              <BookOpen className="mb-2.5 h-8 w-8 text-slate-400 dark:text-slate-500" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No notes in #{subject.slug}
              </p>
              <p className="mt-1 text-xs text-slate-500">Add a note, PDF, photo, or link.</p>
            </div>
          ) : (
            notes.map((note) => {
              const Icon = SOURCE_ICON[note.source_type] || FileText;
              return (
                <button
                  key={note.id}
                  onClick={() => onSelectNote(note.id)}
                  className="spatial-glass group flex flex-col justify-between rounded-2xl p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-slate-900/20 dark:hover:border-white/20 dark:hover:bg-white/[0.06]"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">
                        <Icon className="h-3 w-3" />
                        {note.source_type}
                      </span>
                      <span className="text-[11px] text-slate-500">{note.author_name}</span>
                    </div>
                    <h3 className="line-clamp-2 text-sm font-medium text-slate-900 dark:text-white">
                      {note.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {note.cached_summary || note.raw_text}
                    </p>
                  </div>
                  {note.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {note.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-900/[0.05] px-2 py-0.5 text-[10px] text-slate-600 dark:bg-white/[0.05] dark:text-slate-400"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Flashcards */}
      {subView === 'flashcards' && (
        <div className="grid gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {flashcards.length === 0 ? (
            <div className="spatial-glass col-span-full rounded-3xl py-14 text-center text-xs text-slate-500 dark:text-slate-400">
              No flashcards yet.
            </div>
          ) : (
            flashcards.map((card) => {
              const flipped = Boolean(flippedCard[card.id]);
              return (
                <button
                  key={card.id}
                  onClick={() =>
                    setFlippedCard((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                  }
                  className="spatial-glass flex min-h-[150px] flex-col justify-between rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-slate-900/20 dark:hover:border-white/20"
                >
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {flipped ? 'Answer' : 'Question'}
                  </span>
                  <p className="my-2 text-sm font-medium text-slate-900 dark:text-white">
                    {flipped ? card.answer : card.question}
                  </p>
                  <span className="text-[11px] text-slate-500">Click to flip</span>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Quizzes */}
      {subView === 'quizzes' && (
        <div className="flex flex-col gap-3 overflow-y-auto pr-1">
          {activeQuiz ? (
            <div className="spatial-glass rounded-3xl p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {activeQuiz.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeQuiz.author_name}
                  </p>
                </div>
                <button
                  onClick={() => setActiveQuiz(null)}
                  className="rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1.5 text-xs text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/10"
                >
                  Back
                </button>
              </div>
              <div className="space-y-4">
                {activeQuiz.questions.map((q, idx) => {
                  const chosen = quizAnswers[idx];
                  const answered = chosen !== undefined;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-900/10 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {idx + 1}. {q.question}
                      </p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctIndex;
                          const isSelected = chosen === optIdx;
                          let style =
                            'border-slate-900/10 bg-white/80 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.08]';
                          if (answered) {
                            if (isCorrect)
                              style =
                                'border-emerald-500/40 bg-emerald-500/15 text-emerald-900 dark:text-emerald-100';
                            else if (isSelected)
                              style =
                                'border-rose-500/40 bg-rose-500/15 text-rose-900 dark:text-rose-100';
                          }
                          return (
                            <button
                              key={optIdx}
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [idx]: optIdx }))
                              }
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${style}`}
                            >
                              {answered && isCorrect && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
                              )}
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : quizzes.length === 0 ? (
            <div className="spatial-glass rounded-3xl py-14 text-center text-xs text-slate-500 dark:text-slate-400">
              No quizzes yet.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {quizzes.map((qz) => (
                <button
                  key={qz.id}
                  onClick={() => {
                    setActiveQuiz(qz);
                    setQuizAnswers({});
                  }}
                  className="spatial-glass rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-slate-900/20 dark:hover:border-white/20"
                >
                  <h4 className="text-sm font-medium text-slate-900 dark:text-white">{qz.title}</h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {qz.questions.length} questions · {qz.author_name}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Note Detail Modal */}
      {selectedNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md dark:bg-black/75">
          <div className="spatial-glass relative flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl p-6 text-slate-900 dark:text-slate-100">
            <button
              onClick={() => onSelectNote(null)}
              className="absolute right-4 top-4 rounded-full border border-slate-900/10 bg-slate-900/[0.04] p-2 text-slate-500 hover:bg-slate-900/10 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-2 flex flex-wrap items-center gap-2 pr-10 text-xs text-slate-500 dark:text-slate-400">
              <span className="rounded-md bg-slate-900/[0.07] px-2 py-0.5 uppercase text-slate-800 dark:bg-white/[0.08] dark:text-slate-200">
                {selectedNote.source_type}
              </span>
              <span>{selectedNote.author_name}</span>
              {selectedNote.source_url && (
                <a
                  href={selectedNote.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-800 underline dark:text-slate-200"
                >
                  Source
                </a>
              )}
            </div>

            <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-white">
              {selectedNote.title}
            </h2>

            <div className="space-y-4 overflow-y-auto pr-2">
              {selectedNote.cached_summary && (
                <div className="rounded-2xl border border-slate-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Summary
                  </div>
                  <div className="prose prose-sm max-w-none text-slate-700 dark:prose-invert dark:text-slate-200">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {selectedNote.cached_summary}
                    </ReactMarkdown>
                  </div>
                </div>
              )}

              <div>
                <h4 className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Content
                </h4>
                <div className="whitespace-pre-wrap rounded-2xl border border-slate-900/10 bg-white/70 p-4 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-black/30 dark:text-slate-200">
                  {selectedNote.raw_text}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Material Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md dark:bg-black/75">
          <div className="spatial-glass relative w-full max-w-lg rounded-3xl p-6 text-slate-900 dark:text-slate-100">
            <button
              onClick={() => setShowAdd(false)}
              className="absolute right-4 top-4 rounded-full border border-slate-900/10 bg-slate-900/[0.04] p-2 text-slate-500 hover:bg-slate-900/10 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="mb-4 text-lg font-semibold">Add to #{subject.slug}</h2>

            <div className="mb-4 grid grid-cols-5 gap-1 rounded-2xl bg-slate-900/[0.05] p-1 dark:bg-white/[0.04]">
              {(
                [
                  { id: 'text', label: 'Note' },
                  { id: 'pdf', label: 'PDF' },
                  { id: 'office', label: 'Slides' },
                  { id: 'image', label: 'Photo' },
                  { id: 'youtube', label: 'Link' },
                ] as const
              ).map((tab) => {
                const active =
                  sourceType === tab.id || (tab.id === 'youtube' && sourceType === 'link');
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSourceType(tab.id)}
                    className={`rounded-xl py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-slate-950 shadow-sm dark:bg-white/15 dark:text-white dark:shadow-none'
                        : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleIngest} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Topic title"
                  className="w-full rounded-xl border border-slate-900/10 bg-white/70 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/30"
                />
              </div>

              {sourceType === 'text' && (
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                    Content
                  </label>
                  <textarea
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Notes, markdown, or code..."
                    className="w-full rounded-xl border border-slate-900/10 bg-white/70 p-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/30"
                    required
                  />
                </div>
              )}

              {(sourceType === 'pdf' || sourceType === 'office' || sourceType === 'image') && (
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                    File (max 10 MB)
                  </label>
                  <input
                    type="file"
                    accept={
                      sourceType === 'pdf'
                        ? '.pdf'
                        : sourceType === 'office'
                        ? '.docx,.pptx,.xlsx'
                        : 'image/*'
                    }
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="w-full rounded-xl border border-dashed border-slate-900/20 bg-white/60 p-4 text-xs text-slate-600 dark:border-white/20 dark:bg-white/[0.03] dark:text-slate-300"
                    required
                  />
                </div>
              )}

              {(sourceType === 'youtube' || sourceType === 'link') && (
                <div className="space-y-2">
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSourceType('youtube')}
                      className={`rounded-lg px-2.5 py-1 ${
                        sourceType === 'youtube'
                          ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white'
                          : 'bg-slate-900/[0.05] text-slate-600 dark:bg-white/[0.04] dark:text-slate-400'
                      }`}
                    >
                      YouTube
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('link')}
                      className={`rounded-lg px-2.5 py-1 ${
                        sourceType === 'link'
                          ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white'
                          : 'bg-slate-900/[0.05] text-slate-600 dark:bg-white/[0.04] dark:text-slate-400'
                      }`}
                    >
                      Article
                    </button>
                  </div>
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-900/10 bg-white/70 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/30"
                    required
                  />
                </div>
              )}

              {uploadErr && (
                <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                  {uploadErr}
                </p>
              )}

              <button
                type="submit"
                disabled={uploading}
                className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                {uploading ? 'Saving...' : 'Save'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
