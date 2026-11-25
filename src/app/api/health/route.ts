import { NextResponse } from 'next/server';
import { createServiceClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ ok: true, supabase: 'unconfigured' });
  }

  try {
    const supabase = createServiceClient();
    const { count, error } = await supabase
      .from('subjects')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, supabase: 'active', subjects: count ?? 0 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Health check failed' },
      { status: 500 }
    );
  }
}
