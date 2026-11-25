'use client';

import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Lock, MessageSquare, Send } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { buildByokHeaders } from '@/lib/byok';
import type { RoomMessage, Subject } from '@/lib/types';

interface RoomieChatTabProps {
  subject: Subject;
  messages: RoomMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<RoomMessage[]>>;
  userId: string | null;
  userName: string;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onOpenNote: (noteId: string) => void;
  onNoteSaved: () => void;
}

export function RoomieChatTab({
  subject,
  messages,
  onMessagesChange,
  userId,
  userName,
  isAuthenticated,
  onRequireAuth,
  onOpenNote,
  onNoteSaved,
}: RoomieChatTabProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [onlineMembers, setOnlineMembers] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`room-${subject.id}`, {
        config: { presence: { key: userId || userName } },
      })
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_messages',
          filter: `subject_id=eq.${subject.id}`,
        },
        (payload) => {
          const newMsg = payload.new as RoomMessage;
          onMessagesChange((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
          );
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ name: string }>();
        const names = Object.values(state)
          .flat()
          .map((p) => p.name)
          .filter(Boolean);
        setOnlineMembers(Array.from(new Set(names)));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ name: userName });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, subject.id, userId, userName, onMessagesChange]);

  if (!isAuthenticated) {
    return (
      <div className="spatial-glass flex h-full flex-col items-center justify-center rounded-3xl p-8 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900/[0.06] text-slate-700 ring-1 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="text-base font-medium text-slate-900 dark:text-white">
          G-33 Ke Dhurandhar Chat
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Sign in to join the group chat.
        </p>
        <button
          onClick={onRequireAuth}
          className="mt-5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          Sign in
        </button>
      </div>
    );
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !userId) return;
    setSending(true);
    const text = draft.trim();
    setDraft('');
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from('room_messages')
        .insert({
          subject_id: subject.id,
          author_id: userId,
          author_name: userName,
          content: text,
          message_type: 'chat',
        })
        .select()
        .single();
      if (data) {
        onMessagesChange((prev) =>
          prev.some((m) => m.id === data.id) ? prev : [...prev, data as RoomMessage]
        );
      }
    } finally {
      setSending(false);
    }
  }

  async function handleSaveToLibrary(msg: RoomMessage) {
    setSavingId(msg.id);
    try {
      const res = await fetch('/api/notes/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildByokHeaders(),
        },
        body: JSON.stringify({
          subjectId: subject.id,
          title: `Note by ${msg.author_name}`,
          sourceType: 'text',
          content: msg.content,
        }),
      });
      if (res.ok) {
        onNoteSaved();
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="spatial-glass flex h-full flex-col overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between border-b border-slate-900/10 px-4 py-3 dark:border-white/10">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <h3 className="text-sm font-medium text-slate-900 dark:text-white">#{subject.slug}</h3>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
          <span>{Math.max(onlineMembers.length, 1)} online</span>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            No messages yet.
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.author_id === userId;
            if (msg.message_type === 'note_alert') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl border border-slate-900/10 bg-white/70 px-4 py-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
                >
                  <span>{msg.content}</span>
                  {msg.linked_note_id && (
                    <button
                      onClick={() => onOpenNote(msg.linked_note_id!)}
                      className="shrink-0 rounded-lg bg-slate-900/10 px-2.5 py-1 font-medium text-slate-900 hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                    >
                      Open
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <span className="mb-1 px-1 text-[11px] text-slate-500">{msg.author_name}</span>
                <div className="flex items-end gap-2">
                  <div
                    className={`max-w-md rounded-2xl px-4 py-2.5 text-sm ${
                      isMine
                        ? 'bg-slate-900 text-white dark:bg-white/12 dark:text-white'
                        : 'border border-slate-900/10 bg-white/75 text-slate-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <button
                    onClick={() => handleSaveToLibrary(msg)}
                    disabled={savingId === msg.id}
                    title="Save to Library"
                    className="rounded-lg border border-slate-900/10 bg-white/70 p-1.5 text-slate-500 opacity-0 transition hover:bg-white hover:text-slate-900 group-hover:opacity-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-slate-900/10 p-3 dark:border-white/10"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message..."
          className="flex-1 rounded-xl border border-slate-900/10 bg-white/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/25"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
