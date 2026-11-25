'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { loadByokKeys, saveByokKeys } from '@/lib/byok';

interface ByokSettingsModalProps {
  onClose: () => void;
}

export function ByokSettingsModal({ onClose }: ByokSettingsModalProps) {
  const [geminiKey, setGeminiKey] = useState(() => loadByokKeys().geminiKey || '');
  const [groqKey, setGroqKey] = useState(() => loadByokKeys().groqKey || '');
  const [openrouterKey, setOpenrouterKey] = useState(() => loadByokKeys().openrouterKey || '');
  const [saved, setSaved] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveByokKeys({
      geminiKey: geminiKey.trim() || undefined,
      groqKey: groqKey.trim() || undefined,
      openrouterKey: openrouterKey.trim() || undefined,
    });
    setSaved(true);
    setTimeout(() => onClose(), 550);
  }

  function handleClear() {
    saveByokKeys({});
    setGeminiKey('');
    setGroqKey('');
    setOpenrouterKey('');
    setSaved(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md dark:bg-black/70">
      <div className="spatial-glass relative w-full max-w-md rounded-3xl p-6 text-slate-900 dark:text-slate-100">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full border border-slate-900/10 bg-slate-900/[0.04] p-2 text-slate-500 transition hover:bg-slate-900/10 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-lg font-semibold">API Keys</h2>
        <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-slate-400">
          Optional. Stored only in your browser.
        </p>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">Groq Key</label>
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_..."
              className="w-full rounded-xl border border-slate-900/10 bg-white/70 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/30"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">Gemini Key</label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIza..."
              className="w-full rounded-xl border border-slate-900/10 bg-white/70 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/30"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">OpenRouter Key</label>
            <input
              type="password"
              value={openrouterKey}
              onChange={(e) => setOpenrouterKey(e.target.value)}
              placeholder="sk-or-..."
              className="w-full rounded-xl border border-slate-900/10 bg-white/70 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-white/30"
            />
          </div>

          {saved && <p className="text-xs text-emerald-600 dark:text-emerald-300">Saved locally.</p>}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleClear}
              className="rounded-xl border border-slate-900/10 bg-white/70 px-4 py-2 text-xs text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10"
            >
              Clear
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
