import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { extractByokFromHeaders, runAIWaterfall } from '@/lib/ai/router';
import type { QuizQuestion } from '@/lib/types';

export const maxDuration = 60;

interface GeneratedQuizPayload {
  title: string;
  questions: QuizQuestion[];
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to generate a quiz.' }, { status: 401 });
    }

    const body = (await req.json()) as {
      subjectId?: string;
      noteId?: string;
      count?: number;
    };

    if (!body.subjectId) {
      return NextResponse.json({ error: 'subjectId is required.' }, { status: 400 });
    }

    const byok = extractByokFromHeaders(req.headers);
    const questionCount = Math.min(Math.max(body.count ?? 5, 3), 10);

    let notesQuery = supabase
      .from('notes')
      .select('id, title, cached_summary, raw_text')
      .eq('subject_id', body.subjectId)
      .order('created_at', { ascending: false })
      .limit(body.noteId ? 1 : 5);

    if (body.noteId) {
      notesQuery = notesQuery.eq('id', body.noteId);
    }

    const { data: notes, error: notesErr } = await notesQuery;
    if (notesErr || !notes || notes.length === 0) {
      return NextResponse.json(
        { error: 'Add at least one note in this subject before generating a quiz.' },
        { status: 400 }
      );
    }

    const material = notes
      .map(
        (n) =>
          `## ${n.title}\nSummary: ${n.cached_summary}\nExcerpt: ${n.raw_text.slice(0, 2200)}`
      )
      .join('\n\n');

    const aiRes = await runAIWaterfall({
      mode: 'json',
      systemPrompt: `Create an exam-prep MCQ quiz from the provided study notes. Return valid JSON ONLY with keys: "title" (string) and "questions" (array of ${questionCount} items, each with "question": string, "options": array of 4 strings, "correctIndex": integer 0-3, "explanation": concise string).`,
      userPrompt: material.slice(0, 14000),
      byok,
    });

    const cleaned = aiRes.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as GeneratedQuizPayload;

    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return NextResponse.json({ error: 'AI returned invalid quiz format.' }, { status: 500 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .maybeSingle();

    const authorName =
      profile?.display_name ||
      (user.user_metadata?.display_name as string | undefined) ||
      user.email?.split('@')[0] ||
      'Roomie';

    const { data: quiz, error: insertErr } = await supabase
      .from('quizzes')
      .insert({
        subject_id: body.subjectId,
        note_id: body.noteId || null,
        title: parsed.title || `${notes[0].title} Practice Quiz`,
        questions: parsed.questions,
        created_by: user.id,
        author_name: authorName,
      })
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    return NextResponse.json({ quiz, providerUsed: aiRes.providerUsed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Quiz generation failed' },
      { status: 500 }
    );
  }
}
