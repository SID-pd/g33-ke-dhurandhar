import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { resolveRequestRoomieName } from '@/lib/roomie';

export async function POST(req: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 400 });
  }

  try {
    const body = (await req.json()) as {
      subjectId?: string;
      content?: string;
      authorName?: string;
    };

    const subjectId = body.subjectId;
    const content = (body.content || '').trim();
    if (!subjectId || !content) {
      return NextResponse.json(
        { error: 'subjectId and content are required.' },
        { status: 400 }
      );
    }

    const authorName = resolveRequestRoomieName(req.headers, body.authorName);
    const supabase = createServiceClient();

    const { data: message, error } = await supabase
      .from('room_messages')
      .insert({
        subject_id: subjectId,
        author_id: null,
        author_name: authorName,
        content,
        message_type: 'chat',
      })
      .select()
      .single();

    if (error || !message) {
      return NextResponse.json(
        { error: error?.message || 'Failed to send message' },
        { status: 500 }
      );
    }

    return NextResponse.json({ message });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send message' },
      { status: 500 }
    );
  }
}
