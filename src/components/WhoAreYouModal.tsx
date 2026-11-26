'use client';

import { useState } from 'react';
import { ArrowRight, Check, User, X } from 'lucide-react';
import { ROOMIE_OPTIONS, type RoomieName } from '@/lib/roomie';

interface WhoAreYouModalProps {
  open: boolean;
  currentName: RoomieName | null;
  canClose?: boolean;
  onClose?: () => void;
  onSelect: (name: RoomieName) => void;
}

export function WhoAreYouModal({
  open,
  currentName,
  canClose = false,
  onClose,
  onSelect,
}: WhoAreYouModalProps) {
  const [selected, setSelected] = useState<RoomieName | null>(currentName);

  if (!open) return null;

  const activeChoice = selected ?? currentName;

  function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChoice) return;
    onSelect(activeChoice);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md dark:bg-black/70">
      <div className="spatial-glass relative w-full max-w-md rounded-3xl p-6 text-slate-900 dark:text-slate-100">
        {canClose && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full border border-slate-900/10 bg-slate-900/[0.04] p-2 text-slate-500 transition hover:bg-slate-900/10 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="mb-5">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900/[0.06] text-slate-800 ring-1 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/10">
            <User className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold tracking-tight">Who are you?</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Select your name to continue to G-33 Ke Dhurandhar.
          </p>
        </div>

        <form onSubmit={handleContinue} className="space-y-3">
          <div className="space-y-2" role="radiogroup" aria-label="Who are you?">
            {ROOMIE_OPTIONS.map((name) => {
              const isSelected = activeChoice === name;
              return (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelected(name)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-slate-950'
                      : 'border-slate-900/10 bg-white/70 text-slate-800 hover:border-slate-900/25 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-semibold ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-950'
                          : 'bg-slate-900/[0.07] text-slate-700 dark:bg-white/10 dark:text-slate-200'
                      }`}
                    >
                      {name[0]}
                    </span>
                    <span className="text-sm font-medium">{name}</span>
                  </div>

                  {isSelected && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={!activeChoice}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
