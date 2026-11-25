import Link from 'next/link';
import { ArrowRight, BookOpen, Bot, MessageSquare } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function HomePage() {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden px-5 py-7 sm:px-10">
      {/* Top Minimal Spatial Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="spatial-glass flex items-center gap-2.5 rounded-full px-4 py-2">
          <span className="h-2 w-2 rounded-full bg-slate-800 dark:bg-slate-200" />
          <span className="text-sm font-medium tracking-tight text-slate-900 dark:text-white">
            G-33 Ke Dhurandhar
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/workspace"
            className="spatial-glass flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-slate-700 transition duration-200 hover:border-slate-900/20 hover:text-slate-950 dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
          >
            <span>Library</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Center Spatial Stage */}
      <main className="mx-auto my-12 flex w-full max-w-5xl flex-col items-center">
        <section className="spatial-hero-plane w-full max-w-2xl rounded-[2rem] p-8 text-center sm:p-12">
          <h1 className="bg-gradient-to-b from-slate-950 to-slate-600 bg-clip-text text-4xl font-semibold tracking-tight text-transparent dark:from-white dark:to-slate-300 sm:text-5xl">
            Study together,
            <br />
            in one shared space.
          </h1>

          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Shared notes, group tutor, and G-33 chat.
          </p>

          <div className="mt-8 flex items-center justify-center gap-3">
            <Link
              href="/workspace"
              className="group inline-flex items-center gap-2.5 rounded-2xl bg-slate-900 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition duration-200 hover:-translate-y-0.5 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:shadow-black/30 dark:hover:bg-white"
            >
              <span>Start</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/workspace"
              className="spatial-glass inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-medium text-slate-700 transition duration-200 hover:-translate-y-0.5 hover:border-slate-900/20 hover:text-slate-950 dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
            >
              <span>Browse Notes</span>
            </Link>
          </div>
        </section>

        {/* Minimal Floating Module Cards */}
        <section className="mt-8 grid w-full max-w-4xl gap-4 md:grid-cols-3">
          <Link
            href="/workspace"
            className="spatial-glass spatial-float-slow group rounded-3xl p-5 transition duration-300 hover:-translate-y-1.5 hover:border-slate-900/20 dark:hover:border-white/20"
          >
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/[0.06] text-slate-800 ring-1 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/10">
              <BookOpen className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-medium text-slate-900 dark:text-white">Notes</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Store PDFs, photos, links, and code.
            </p>
          </Link>

          <Link
            href="/workspace"
            className="spatial-glass spatial-float-delayed group rounded-3xl p-5 transition duration-300 hover:-translate-y-1.5 hover:border-slate-900/20 dark:hover:border-white/20"
          >
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/[0.06] text-slate-800 ring-1 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/10">
              <Bot className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-medium text-slate-900 dark:text-white">Tutor</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Ask doubts from your saved notes.
            </p>
          </Link>

          <Link
            href="/workspace"
            className="spatial-glass spatial-float-slow group rounded-3xl p-5 transition duration-300 hover:-translate-y-1.5 hover:border-slate-900/20 dark:hover:border-white/20"
          >
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/[0.06] text-slate-800 ring-1 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/10">
              <MessageSquare className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-medium text-slate-900 dark:text-white">Chat</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Subject channels for G-33.
            </p>
          </Link>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between text-[11px] text-slate-500">
        <span>G-33 Ke Dhurandhar</span>
        <span>Open Library</span>
      </footer>
    </div>
  );
}
