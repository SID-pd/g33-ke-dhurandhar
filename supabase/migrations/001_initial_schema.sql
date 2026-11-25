-- RoomieStudy Initial Schema (100% Free Supabase + pgvector + Realtime)
-- Run this in Supabase SQL Editor or via `supabase db push`

CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Profiles (auto-synced from auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#6366f1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  chosen_name TEXT;
  palette TEXT[] := ARRAY['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6'];
BEGIN
  chosen_name := COALESCE(
    NEW.raw_user_meta_data ->> 'display_name',
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'name',
    SPLIT_PART(NEW.email, '@', 1),
    'Roomie'
  );
  INSERT INTO public.profiles (id, display_name, avatar_color)
  VALUES (
    NEW.id,
    chosen_name,
    palette[1 + (ABS(HASHTEXT(NEW.id::TEXT)) % ARRAY_LENGTH(palette, 1))]
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Subjects / Channels
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.subjects (slug, name, description) VALUES
  ('general', 'General', 'Common roomie notes, announcements & random study stuff'),
  ('dsa', 'DSA & Coding', 'Data structures, algorithms, LeetCode & system design'),
  ('ai-ml', 'AI & ML', 'Machine learning, deep learning, transformers & math'),
  ('web-dev', 'Web Dev', 'Full-stack, Next.js, databases & devops'),
  ('exams', 'Exams & PYQs', 'Past year papers, quick cheat sheets & last-night prep')
ON CONFLICT (slug) DO NOTHING;

-- 3. Notes Library (Public Read, Auth Write)
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Roomie',
  title TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('text', 'pdf', 'office', 'image', 'youtube', 'link')),
  source_url TEXT,
  storage_path TEXT,
  raw_text TEXT NOT NULL DEFAULT '',
  cached_summary TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  fts TSVECTOR GENERATED ALWAYS AS (
    TO_TSVECTOR('english', COALESCE(title, '') || ' ' || COALESCE(cached_summary, '') || ' ' || COALESCE(raw_text, ''))
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS notes_fts_idx ON public.notes USING GIN (fts);
CREATE INDEX IF NOT EXISTS notes_subject_created_idx ON public.notes (subject_id, created_at DESC);

-- 4. Note Chunks (768-dim pgvector + FTS for Hybrid RAG)
CREATE TABLE IF NOT EXISTS public.note_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(768),
  fts TSVECTOR GENERATED ALWAYS AS (TO_TSVECTOR('english', content)) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS note_chunks_embedding_hnsw_idx
  ON public.note_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS note_chunks_fts_idx
  ON public.note_chunks USING GIN (fts);
CREATE INDEX IF NOT EXISTS note_chunks_note_idx
  ON public.note_chunks (note_id);

-- 5. Flashcards (Public Read, Auth Write)
CREATE TABLE IF NOT EXISTS public.flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID REFERENCES public.notes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Quizzes (Public Read, Auth Write)
CREATE TABLE IF NOT EXISTS public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Roomie',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Shared AI Tutor History (Auth Read/Write — shared across all logged-in roomies)
CREATE TABLE IF NOT EXISTS public.tutor_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Roomie',
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  citations JSONB NOT NULL DEFAULT '[]'::JSONB,
  provider_used TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tutor_messages_subject_idx
  ON public.tutor_messages (subject_id, created_at ASC);

-- 8. Roomie Realtime Chat (Auth Read/Write)
CREATE TABLE IF NOT EXISTS public.room_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Roomie',
  content TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'chat' CHECK (message_type IN ('chat', 'note_alert')),
  linked_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS room_messages_subject_idx
  ON public.room_messages (subject_id, created_at ASC);

-- 9. Hybrid Search RPC (combines 768-dim cosine similarity + Postgres full-text search)
CREATE OR REPLACE FUNCTION public.hybrid_search_chunks(
  query_text TEXT,
  query_embedding VECTOR(768) DEFAULT NULL,
  filter_subject_id UUID DEFAULT NULL,
  match_count INT DEFAULT 6
)
RETURNS TABLE (
  chunk_id UUID,
  note_id UUID,
  note_title TEXT,
  source_type TEXT,
  subject_id UUID,
  content TEXT,
  score FLOAT8
)
LANGUAGE SQL
STABLE
AS $$
  WITH scored AS (
    SELECT
      nc.id AS chunk_id,
      nc.note_id,
      n.title AS note_title,
      n.source_type,
      nc.subject_id,
      nc.content,
      (
        CASE
          WHEN query_embedding IS NOT NULL AND nc.embedding IS NOT NULL
            THEN (1.0 - (nc.embedding <=> query_embedding)) * 0.72
          ELSE 0.0
        END
        +
        CASE
          WHEN NULLIF(TRIM(query_text), '') IS NOT NULL
            THEN LEAST(TS_RANK_CD(nc.fts, WEBSEARCH_TO_TSQUERY('english', query_text)), 1.0) * 0.28
          ELSE 0.0
        END
      ) AS score,
      (nc.embedding IS NOT NULL AND query_embedding IS NOT NULL) AS has_vec,
      (NULLIF(TRIM(query_text), '') IS NOT NULL AND nc.fts @@ WEBSEARCH_TO_TSQUERY('english', query_text)) AS has_fts
    FROM public.note_chunks nc
    JOIN public.notes n ON n.id = nc.note_id
    WHERE (filter_subject_id IS NULL OR nc.subject_id = filter_subject_id)
  )
  SELECT chunk_id, note_id, note_title, source_type, subject_id, content, score
  FROM scored
  WHERE has_vec OR has_fts
  ORDER BY score DESC
  LIMIT GREATEST(match_count, 1);
$$;

-- 10. Row-Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tutor_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_messages ENABLE ROW LEVEL SECURITY;

-- Profiles: public read (display names), self update
CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (TRUE);
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Public Open-Source Library tables: public read, authenticated write
CREATE POLICY "subjects_public_read" ON public.subjects FOR SELECT USING (TRUE);
CREATE POLICY "subjects_auth_insert" ON public.subjects FOR INSERT TO authenticated WITH CHECK (TRUE);

CREATE POLICY "notes_public_read" ON public.notes FOR SELECT USING (TRUE);
CREATE POLICY "notes_auth_insert" ON public.notes FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "notes_author_update" ON public.notes FOR UPDATE TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "notes_author_delete" ON public.notes FOR DELETE TO authenticated USING (auth.uid() = author_id);

CREATE POLICY "note_chunks_public_read" ON public.note_chunks FOR SELECT USING (TRUE);
CREATE POLICY "note_chunks_auth_insert" ON public.note_chunks FOR INSERT TO authenticated WITH CHECK (TRUE);
CREATE POLICY "note_chunks_auth_delete" ON public.note_chunks FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.notes n WHERE n.id = note_id AND n.author_id = auth.uid())
);

CREATE POLICY "flashcards_public_read" ON public.flashcards FOR SELECT USING (TRUE);
CREATE POLICY "flashcards_auth_insert" ON public.flashcards FOR INSERT TO authenticated WITH CHECK (TRUE);

CREATE POLICY "quizzes_public_read" ON public.quizzes FOR SELECT USING (TRUE);
CREATE POLICY "quizzes_auth_insert" ON public.quizzes FOR INSERT TO authenticated WITH CHECK (TRUE);

-- Shared AI Tutor & Roomie Chat: authenticated users only
CREATE POLICY "tutor_messages_auth_read" ON public.tutor_messages FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "tutor_messages_auth_insert" ON public.tutor_messages FOR INSERT TO authenticated WITH CHECK (TRUE);

CREATE POLICY "room_messages_auth_read" ON public.room_messages FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "room_messages_auth_insert" ON public.room_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

-- 11. Realtime publications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'room_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.room_messages;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tutor_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tutor_messages;
  END IF;
END $$;

-- 12. Storage Bucket for PDFs / Slides / Images (10 MB per file limit)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('study-uploads', 'study-uploads', TRUE, 10485760)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "study_uploads_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'study-uploads');

CREATE POLICY "study_uploads_auth_upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'study-uploads');

CREATE POLICY "study_uploads_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'study-uploads' AND auth.uid() = owner);
