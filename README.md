# RoomieStudy — Spatial AI Study Vault & Roomie Chat (100% Free Stack)

A spatial-glassmorphic study platform built for roommates:
- **Open-Source Public Notes Library**: Anyone can browse, read, and search notes, cached summaries, flashcards, and quizzes.
- **Shared AI Tutor (Hybrid RAG)**: Authenticated roommates ask doubts in Hinglish/English or upload question photos; answers cite saved notes and stay visible to all roommates.
- **Real-Time Roomie Chat**: Subject channels powered by Supabase Realtime with live presence, automatic note upload alerts, and 1-click **Save to Library**.
- **Anti-Exhaustion Free AI Waterfall**: Routes text to **Groq** first (`llama-3.3-70b-versatile` / `llama-3.1-8b-instant`), falls back on `429` to **Google Gemini** (`gemini-2.5-flash-lite` / `gemini-2.5-flash`), and then **OpenRouter `:free`**. Uses Gemini Vision for handwritten note OCR and `gemini-embedding-001` (`768` dims) + Postgres FTS.

## 100% Free Setup (No Credit Card Needed)

1. **Create a free Supabase project** at [supabase.com](https://supabase.com):
   - Open **SQL Editor** and run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql).
2. **Get free AI API keys**:
   - **Groq** (`GROQ_API_KEY`): [console.groq.com/keys](https://console.groq.com/keys)
   - **Google AI Studio** (`GEMINI_API_KEY`): [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
   - **OpenRouter** (optional 3rd fallback `OPENROUTER_API_KEY`): [openrouter.ai/keys](https://openrouter.ai/keys)
3. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase and AI keys in `.env.local`.
4. **Run locally**:
   ```bash
   npm install
   npm run dev
   ```
   Open `http://localhost:3000` (Spatial Homepage with **Start Studying** button) -> `/workspace`.
5. **Deploy free on Vercel**:
   Push to GitHub and import into Vercel Hobby; add the `.env.local` variables in Vercel Project Settings. `vercel.json` pings `/api/health` every 3 days so your free Supabase project stays active.
