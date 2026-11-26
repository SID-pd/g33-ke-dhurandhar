-- Open Roomie Access Migration (Removes Supabase Auth requirement for G-33 Ke Dhurandhar)
-- Run this in Supabase SQL Editor if upgrading from 001_initial_schema.sql

-- Subjects
DROP POLICY IF EXISTS "subjects_auth_insert" ON public.subjects;
CREATE POLICY "subjects_public_insert" ON public.subjects FOR INSERT WITH CHECK (TRUE);

-- Notes
DROP POLICY IF EXISTS "notes_auth_insert" ON public.notes;
DROP POLICY IF EXISTS "notes_author_update" ON public.notes;
DROP POLICY IF EXISTS "notes_author_delete" ON public.notes;
CREATE POLICY "notes_public_insert" ON public.notes FOR INSERT WITH CHECK (TRUE);

-- Note Chunks
DROP POLICY IF EXISTS "note_chunks_auth_insert" ON public.note_chunks;
DROP POLICY IF EXISTS "note_chunks_auth_delete" ON public.note_chunks;
CREATE POLICY "note_chunks_public_insert" ON public.note_chunks FOR INSERT WITH CHECK (TRUE);

-- Flashcards
DROP POLICY IF EXISTS "flashcards_auth_insert" ON public.flashcards;
CREATE POLICY "flashcards_public_insert" ON public.flashcards FOR INSERT WITH CHECK (TRUE);

-- Quizzes
DROP POLICY IF EXISTS "quizzes_auth_insert" ON public.quizzes;
CREATE POLICY "quizzes_public_insert" ON public.quizzes FOR INSERT WITH CHECK (TRUE);

-- Shared AI Tutor
DROP POLICY IF EXISTS "tutor_messages_auth_read" ON public.tutor_messages;
DROP POLICY IF EXISTS "tutor_messages_auth_insert" ON public.tutor_messages;
CREATE POLICY "tutor_messages_public_read" ON public.tutor_messages FOR SELECT USING (TRUE);
CREATE POLICY "tutor_messages_public_insert" ON public.tutor_messages FOR INSERT WITH CHECK (TRUE);

-- Roomie Realtime Chat
DROP POLICY IF EXISTS "room_messages_auth_read" ON public.room_messages;
DROP POLICY IF EXISTS "room_messages_auth_insert" ON public.room_messages;
CREATE POLICY "room_messages_public_read" ON public.room_messages FOR SELECT USING (TRUE);
CREATE POLICY "room_messages_public_insert" ON public.room_messages FOR INSERT WITH CHECK (TRUE);

-- Storage uploads
DROP POLICY IF EXISTS "study_uploads_auth_upload" ON storage.objects;
DROP POLICY IF EXISTS "study_uploads_owner_delete" ON storage.objects;
CREATE POLICY "study_uploads_public_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'study-uploads');
