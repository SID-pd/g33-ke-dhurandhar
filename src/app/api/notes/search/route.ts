import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { generateEmbedding } from '@/lib/ai/embeddings';
import { extractByokFromHeaders } from '@/lib/ai/router';

export async function GET(req: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ results: [] });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const subjectId = searchParams.get('subjectId') || null;
  const byok = extractByokFromHeaders(req.headers);

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const supabase = createServiceClient();
  const queryEmbedding = await generateEmbedding(q, 'RETRIEVAL_QUERY', byok.geminiKey);

  const { data: chunkHits, error } = await supabase.rpc('hybrid_search_chunks', {
    query_text: q,
    query_embedding: queryEmbedding ? `[${queryEmbedding.join(',')}]` : null,
    filter_subject_id: subjectId,
    match_count: 10,
  });

  if (!error && Array.isArray(chunkHits) && chunkHits.length > 0) {
    const seen = new Set<string>();
    const deduped = chunkHits.filter((hit: { note_id: string }) => {
      if (seen.has(hit.note_id)) return false;
      seen.add(hit.note_id);
      return true;
    });
    return NextResponse.json({ results: deduped });
  }

  // Fallback ilike search if no chunks matched
  let query = supabase
    .from('notes')
    .select('id, title, source_type, subject_id, cached_summary')
    .or(`title.ilike.%${q}%,cached_summary.ilike.%${q}%`)
    .limit(10);

  if (subjectId) {
    query = query.eq('subject_id', subjectId);
  }

  const { data: fallbackNotes } = await query;
  const results = (fallbackNotes || []).map((n) => ({
    note_id: n.id,
    note_title: n.title,
    source_type: n.source_type,
    subject_id: n.subject_id,
    content: n.cached_summary,
    score: 0.5,
  }));

  return NextResponse.json({ results });
}
