import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({
      configured: false,
      subjects: [],
      activeSubjectId: null,
      notes: [],
      flashcards: [],
      quizzes: [],
      tutorMessages: [],
      roomMessages: [],
    });
  }

  try {
    const supabase = createServiceClient();
    const { searchParams } = new URL(req.url);
    const requestedSubjectId = searchParams.get('subjectId');

    const { data: subjects, error: subErr } = await supabase
      .from('subjects')
      .select('*')
      .order('created_at', { ascending: true });

    if (subErr) {
      return NextResponse.json({ error: subErr.message }, { status: 500 });
    }

    const subjectList = subjects || [];
    const matchedSubject =
      subjectList.find((s) => s.id === requestedSubjectId) || subjectList[0] || null;

    if (!matchedSubject) {
      return NextResponse.json({
        configured: true,
        subjects: [],
        activeSubjectId: null,
        notes: [],
        flashcards: [],
        quizzes: [],
        tutorMessages: [],
        roomMessages: [],
      });
    }

    const [notesRes, cardsRes, quizRes, tutorRes, roomRes] = await Promise.all([
      supabase
        .from('notes')
        .select('*')
        .eq('subject_id', matchedSubject.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('flashcards')
        .select('*')
        .eq('subject_id', matchedSubject.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('quizzes')
        .select('*')
        .eq('subject_id', matchedSubject.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('tutor_messages')
        .select('*')
        .eq('subject_id', matchedSubject.id)
        .order('created_at', { ascending: true }),
      supabase
        .from('room_messages')
        .select('*')
        .eq('subject_id', matchedSubject.id)
        .order('created_at', { ascending: true }),
    ]);

    return NextResponse.json({
      configured: true,
      subjects: subjectList,
      activeSubjectId: matchedSubject.id,
      notes: notesRes.data || [],
      flashcards: cardsRes.data || [],
      quizzes: quizRes.data || [],
      tutorMessages: tutorRes.data || [],
      roomMessages: roomRes.data || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load workspace' },
      { status: 500 }
    );
  }
}
