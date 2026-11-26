import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 400 });
  }

  try {
    const body = (await req.json()) as { name?: string };
    const clean = (body.name || '').trim();
    if (!clean) {
      return NextResponse.json({ error: 'Subject name is required.' }, { status: 400 });
    }

    const slug = clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const supabase = createServiceClient();
    const { data: subject, error } = await supabase
      .from('subjects')
      .insert({
        slug: slug || `topic-${Date.now()}`,
        name: clean,
        created_by: null,
      })
      .select()
      .single();

    if (error || !subject) {
      return NextResponse.json(
        { error: error?.message || 'Failed to create subject' },
        { status: 500 }
      );
    }

    return NextResponse.json({ subject });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create subject' },
      { status: 500 }
    );
  }
}
