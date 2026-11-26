'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Bot,
  Home,
  KeyRound,
  MessageSquare,
  Plus,
  User,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  loadSavedRoomie,
  saveRoomie,
  subscribeRoomie,
  type RoomieName,
} from '@/lib/roomie';
import { WhoAreYouModal } from '@/components/WhoAreYouModal';
import { ByokSettingsModal } from '@/components/ByokSettingsModal';
import { NotesLibrary } from '@/components/NotesLibrary';
import { AITutorTab } from '@/components/AITutorTab';
import { RoomieChatTab } from '@/components/RoomieChatTab';
import { ThemeToggle } from '@/components/ThemeToggle';
import type {
  FlashcardItem,
  NoteItem,
  QuizItem,
  RoomMessage,
  Subject,
  TutorMessage,
} from '@/lib/types';

const FALLBACK_SUBJECTS: Subject[] = [
  {
    id: 'demo-general',
    slug: 'general',
    name: 'General',
    description: 'General notes',
    created_by: null,
    created_at: '',
  },
  {
    id: 'demo-ai-ml',
    slug: 'ai-ml',
    name: 'AI & ML',
    description: 'ML notes',
    created_by: null,
    created_at: '',
  },
  {
    id: 'demo-dsa',
    slug: 'dsa',
    name: 'DSA',
    description: 'Coding & algorithms',
    created_by: null,
    created_at: '',
  },
];

interface WorkspaceResponse {
  configured: boolean;
  subjects: Subject[];
  activeSubjectId: string | null;
  notes: NoteItem[];
  flashcards: FlashcardItem[];
  quizzes: QuizItem[];
  tutorMessages: TutorMessage[];
  roomMessages: RoomMessage[];
}

const emptySubscribe = () => () => {};

export function WorkspaceShell() {
  const [activeTab, setActiveTab] = useState<'library' | 'tutor' | 'chat'>('library');
  const [subjects, setSubjects] = useState<Subject[]>(FALLBACK_SUBJECTS);
  const [activeSubjectId, setActiveSubjectId] = useState<string>(FALLBACK_SUBJECTS[0].id);

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [roomMessages, setRoomMessages] = useState<RoomMessage[]>([]);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const roomieName = useSyncExternalStore(
    subscribeRoomie,
    loadSavedRoomie,
    () => null
  );

  const [pickerOpen, setPickerOpen] = useState(false);
  const [byokOpen, setByokOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [creatingSubject, setCreatingSubject] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const configured = isSupabaseConfigured();
  const activeSubject =
    subjects.find((s) => s.id === activeSubjectId) || subjects[0] || FALLBACK_SUBJECTS[0];

  const handleSelectRoomie = useCallback((name: RoomieName) => {
    saveRoomie(name);
    setPickerOpen(false);
  }, []);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    (async () => {
      try {
        const querySubject = activeSubjectId.startsWith('demo-') ? '' : activeSubjectId;
        const url = querySubject
          ? `/api/workspace?subjectId=${encodeURIComponent(querySubject)}`
          : '/api/workspace';
        const res = await fetch(url);
        if (!res.ok) return;
        const data = (await res.json()) as WorkspaceResponse;
        if (cancelled || !data.configured) return;

        if (data.subjects.length > 0) {
          setSubjects(data.subjects);
          if (data.activeSubjectId && data.activeSubjectId !== activeSubjectId) {
            setActiveSubjectId(data.activeSubjectId);
          }
        }
        setNotes(data.notes || []);
        setFlashcards(data.flashcards || []);
        setQuizzes(data.quizzes || []);
        setTutorMessages(data.tutorMessages || []);
        setRoomMessages(data.roomMessages || []);
      } catch {
        // Ignore transient network errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [configured, activeSubjectId, refreshTick]);

  const triggerSubjectRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!roomieName) {
      setPickerOpen(true);
      return;
    }
    const clean = newSubjectName.trim();
    if (!clean) return;
    setCreatingSubject(true);
    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean }),
      });
      const data = (await res.json()) as { subject?: Subject };
      if (res.ok && data.subject) {
        setSubjects((prev) => [...prev, data.subject!]);
        setActiveSubjectId(data.subject.id);
        setNewSubjectName('');
      }
    } finally {
      setCreatingSubject(false);
    }
  }

  return (
    <div className="mx-auto flex h-screen max-w-[1400px] flex-col gap-3 p-3 md:p-5">
      {/* Top Floating Bar */}
      <header className="spatial-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Home</span>
          </Link>
          <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
            G-33 Ke Dhurandhar
          </span>
        </div>

        {/* 3-Tab Switcher */}
        <nav className="flex items-center gap-1 rounded-xl bg-slate-900/[0.05] p-1 dark:bg-white/[0.04]">
          <button
            onClick={() => setActiveTab('library')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'library'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-white/12 dark:text-white dark:shadow-none'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Notes
          </button>
          <button
            onClick={() => setActiveTab('tutor')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'tutor'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-white/12 dark:text-white dark:shadow-none'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            Tutor
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'chat'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-white/12 dark:text-white dark:shadow-none'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          <button
            onClick={() => setByokOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Keys</span>
          </button>

          <button
            onClick={() => setPickerOpen(true)}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              roomieName
                ? 'border border-slate-900/10 bg-white/70 text-slate-800 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white'
            }`}
            title="Switch member"
          >
            <User className="h-3.5 w-3.5" />
            <span>{roomieName || 'Who are you?'}</span>
          </button>
        </div>
      </header>

      {!configured && (
        <div className="rounded-2xl border border-slate-900/10 bg-white/60 px-4 py-2 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
          Preview mode — connect Supabase in <code>.env.local</code> to sync notes and chat.
        </div>
      )}

      {/* Main Spatial Canvas */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
        <aside className="spatial-glass flex w-full shrink-0 flex-col justify-between rounded-3xl p-3 md:w-56">
          <div>
            <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Subjects
            </p>
            <div className="flex gap-1 overflow-x-auto md:flex-col">
              {subjects.map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => setActiveSubjectId(sub.id)}
                  className={`flex shrink-0 items-center rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                    sub.id === activeSubject.id
                      ? 'bg-slate-900/[0.08] text-slate-950 dark:bg-white/12 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white'
                  }`}
                >
                  <span># {sub.name}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateSubject} className="mt-3 hidden gap-1.5 md:flex">
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="New subject..."
              className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-white/70 px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/25"
            />
            <button
              type="submit"
              disabled={creatingSubject}
              className="rounded-xl border border-slate-900/10 bg-white/80 p-1.5 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/10"
              aria-label="Add subject"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </aside>

        <main className="min-h-0 flex-1">
          {activeTab === 'library' && (
            <NotesLibrary
              subject={activeSubject}
              notes={notes}
              flashcards={flashcards}
              quizzes={quizzes}
              roomieName={roomieName}
              onRequireIdentity={() => setPickerOpen(true)}
              onRefresh={triggerSubjectRefresh}
              selectedNoteId={selectedNoteId}
              onSelectNote={setSelectedNoteId}
            />
          )}

          {activeTab === 'tutor' && (
            <AITutorTab
              subject={activeSubject}
              messages={tutorMessages}
              roomieName={roomieName}
              onSelectRoomie={handleSelectRoomie}
              onMessagesChange={setTutorMessages}
              onOpenCitation={(noteId) => {
                setActiveTab('library');
                setSelectedNoteId(noteId);
              }}
            />
          )}

          {activeTab === 'chat' && (
            <RoomieChatTab
              subject={activeSubject}
              messages={roomMessages}
              onMessagesChange={setRoomMessages}
              roomieName={roomieName}
              onSelectRoomie={handleSelectRoomie}
              onOpenNote={(noteId) => {
                setActiveTab('library');
                setSelectedNoteId(noteId);
              }}
              onNoteSaved={triggerSubjectRefresh}
            />
          )}
        </main>
      </div>

      {isHydrated && (
        <WhoAreYouModal
          open={pickerOpen || !roomieName}
          currentName={roomieName}
          canClose={Boolean(roomieName)}
          onClose={() => setPickerOpen(false)}
          onSelect={handleSelectRoomie}
        />
      )}
      {byokOpen && <ByokSettingsModal onClose={() => setByokOpen(false)} />}
    </div>
  );
}
