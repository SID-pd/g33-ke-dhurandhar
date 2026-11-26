'use client';

import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, ImagePlus, Send, User, BookMarked } from 'lucide-react';
import { buildByokHeaders } from '@/lib/byok';
import {
  ROOMIE_OPTIONS,
  buildRoomieHeaders,
  type RoomieName,
} from '@/lib/roomie';
import type { Subject, TutorMessage } from '@/lib/types';

interface AITutorTabProps {
  subject: Subject;
  messages: TutorMessage[];
  roomieName: RoomieName | null;
  onSelectRoomie: (name: RoomieName) => void;
  onMessagesChange: (messages: TutorMessage[]) => void;
  onOpenCitation: (noteId: string) => void;
}

export function AITutorTab({
  subject,
  messages,
  roomieName,
  onSelectRoomie,
  onMessagesChange,
  onOpenCitation,
}: AITutorTabProps) {
  const [question, setQuestion] = useState('');
  const [hinglishMode, setHinglishMode] = useState(true);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<{ mimeType: string; data: string; name: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, asking]);

  if (!roomieName) {
    return (
      <div className="spatial-glass flex h-full flex-col items-center justify-center rounded-3xl p-8 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900/[0.06] text-slate-700 ring-1 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10">
          <User className="h-5 w-5" />
        </div>
        <h3 className="text-base font-medium text-slate-900 dark:text-white">Who are you?</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Select your name to continue to the shared Tutor.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {ROOMIE_OPTIONS.map((name) => (
            <button
              key={name}
              onClick={() => onSelectRoomie(name)}
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      setImagePreview({ mimeType: file.type || 'image/jpeg', data: base64, name: file.name });
    };
    reader.readAsDataURL(file);
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() && !imagePreview) return;

    setAsking(true);
    setError(null);
    const qText = question;
    const imgPayload = imagePreview
      ? { mimeType: imagePreview.mimeType, data: imagePreview.data }
      : undefined;

    setQuestion('');
    setImagePreview(null);

    try {
      const res = await fetch('/api/tutor/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildByokHeaders(),
          ...buildRoomieHeaders(roomieName),
        },
        body: JSON.stringify({
          subjectId: subject.id,
          question: qText,
          hinglishMode,
          authorName: roomieName,
          imageBase64: imgPayload,
        }),
      });
      const data = (await res.json()) as {
        userMessage?: TutorMessage;
        assistantMessage?: TutorMessage;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Request failed');
      const next = [...messages];
      if (data.userMessage) next.push(data.userMessage);
      if (data.assistantMessage) next.push(data.assistantMessage);
      onMessagesChange(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="spatial-glass flex h-full flex-col overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between border-b border-slate-900/10 px-4 py-3 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <h3 className="text-sm font-medium text-slate-900 dark:text-white">#{subject.slug}</h3>
        </div>

        <button
          type="button"
          onClick={() => setHinglishMode((v) => !v)}
          className="rounded-lg border border-slate-900/10 bg-white/70 px-2.5 py-1 text-xs text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10"
        >
          {hinglishMode ? 'Hinglish' : 'English'}
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Ask from #{subject.slug}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {['Summarize notes', 'Key formulas', 'Explain simply'].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => setQuestion(prompt)}
                  className="rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1.5 text-xs text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <span className="mb-1 px-1 text-[11px] text-slate-500">
                {msg.role === 'user' ? msg.author_name : 'Tutor'}
              </span>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white dark:bg-white/12 dark:text-white'
                    : 'border border-slate-900/10 bg-white/75 text-slate-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100'
                }`}
              >
                <div
                  className={`prose prose-sm max-w-none ${
                    msg.role === 'user'
                      ? 'prose-invert text-white'
                      : 'text-slate-800 dark:prose-invert dark:text-slate-100'
                  }`}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                </div>

                {msg.role === 'assistant' && Array.isArray(msg.citations) && msg.citations.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-900/10 pt-2 dark:border-white/10">
                    {msg.citations.map((cit) => (
                      <button
                        key={cit.noteId}
                        onClick={() => onOpenCitation(cit.noteId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 bg-white/80 px-2 py-1 text-[11px] text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/10"
                      >
                        <BookMarked className="h-3 w-3" />
                        {cit.noteTitle}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {asking && <div className="text-xs text-slate-500 dark:text-slate-400">Thinking...</div>}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleAsk} className="border-t border-slate-900/10 p-3 dark:border-white/10">
        {error && (
          <p className="mb-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </p>
        )}
        {imagePreview && (
          <div className="mb-2 flex items-center justify-between rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1.5 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
            <span>{imagePreview.name}</span>
            <button
              type="button"
              onClick={() => setImagePreview(null)}
              className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Remove
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <label
            className="cursor-pointer rounded-xl border border-slate-900/10 bg-white/70 p-2.5 text-slate-600 transition hover:bg-white hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            title="Attach image"
          >
            <ImagePlus className="h-4 w-4" />
            <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
          </label>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1 rounded-xl border border-slate-900/10 bg-white/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/25"
          />
          <button
            type="submit"
            disabled={asking}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
