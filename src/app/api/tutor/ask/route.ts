import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { extractByokFromHeaders, runAIWaterfall } from '@/lib/ai/router';
import { generateEmbedding } from '@/lib/ai/embeddings';
import type { Citation } from '@/lib/types';

export const maxDuration = 60;

interface HybridHit {
  chunk_id: string;
  note_id: string;
  note_title: string;
  source_type: string;
  content: string;
  score: number;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to ask the Shared AI Tutor.' }, { status: 401 });
    }

    const body = (await req.json()) as {
      subjectId?: string;
      question?: string;
      hinglishMode?: boolean;
      imageBase64?: { mimeType: string; data: string };
    };

    const subjectId = body.subjectId;
    const question = (body.question || '').trim();
    const hinglishMode = body.hinglishMode ?? true;

    if (!subjectId || (!question && !body.imageBase64)) {
      return NextResponse.json(
        { error: 'subjectId and question (or image) are required.' },
        { status: 400 }
      );
    }

    const byok = extractByokFromHeaders(req.headers);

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

    // Save the user's question in the shared AI Tutor thread
    const { data: userMsg } = await supabase
      .from('tutor_messages')
      .insert({
        subject_id: subjectId,
        author_id: user.id,
        author_name: authorName,
        role: 'user',
        content: question || '[Uploaded a question photo]',
      })
      .select()
      .single();

    // Retrieve grounded context from Notes Library via Hybrid RAG
    const queryEmbedding = question
      ? await generateEmbedding(question, 'RETRIEVAL_QUERY', byok.geminiKey)
      : null;

    let hits: HybridHit[] = [];
    if (question) {
      const { data: subjectHits } = await supabase.rpc('hybrid_search_chunks', {
        query_text: question,
        query_embedding: queryEmbedding ? `[${queryEmbedding.join(',')}]` : null,
        filter_subject_id: subjectId,
        match_count: 6,
      });
      if (Array.isArray(subjectHits) && subjectHits.length > 0) {
        hits = subjectHits as HybridHit[];
      } else {
        // Fallback across all subjects if current subject has no matches yet
        const { data: globalHits } = await supabase.rpc('hybrid_search_chunks', {
          query_text: question,
          query_embedding: queryEmbedding ? `[${queryEmbedding.join(',')}]` : null,
          filter_subject_id: null,
          match_count: 4,
        });
        if (Array.isArray(globalHits)) hits = globalHits as HybridHit[];
      }
    }

    // Recent shared tutor context (last 6 messages)
    const { data: recentHistory } = await supabase
      .from('tutor_messages')
      .select('author_name, role, content')
      .eq('subject_id', subjectId)
      .order('created_at', { ascending: false })
      .limit(6);

    const historyText = (recentHistory || [])
      .reverse()
      .map((m) => `${m.role === 'user' ? m.author_name : 'AI Tutor'}: ${m.content.slice(0, 400)}`)
      .join('\n');

    const contextBlocks = hits
      .map(
        (h, i) =>
          `[Source ${i + 1}: ${h.note_title} (${h.source_type})]\n${h.content}`
      )
      .join('\n\n');

    const langRule = hinglishMode
      ? 'Explain clearly in friendly Hinglish (easy Hindi-English mix like roommates study together) while keeping technical terms, code, and formulas in accurate English.'
      : 'Explain clearly in concise, structured English.';

    const systemPrompt = [
      'You are the study tutor for G-33 Ke Dhurandhar, helping friends study together.',
      langRule,
      'Prioritize facts from the provided Notes Library sources and cite them inline like [Note Title] when used. If the notes do not cover something, answer from general knowledge and explicitly mention that it goes beyond the saved notes.',
      'Format answers cleanly using Markdown, bullet points, and code blocks where helpful.',
    ].join(' ');

    const userPrompt = [
      contextBlocks ? `### Saved Roomie Notes Context:\n${contextBlocks}` : '### Saved Roomie Notes Context:\n(No matching saved notes found for this query.)',
      historyText ? `### Recent Shared Study Thread:\n${historyText}` : '',
      `### ${authorName}'s Question:\n${question || 'Please solve and explain the attached image.'}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const aiResponse = await runAIWaterfall({
      mode: body.imageBase64 ? 'vision' : 'text',
      systemPrompt,
      userPrompt,
      imageBase64: body.imageBase64,
      byok,
    });

    const uniqueCitationsMap = new Map<string, Citation>();
    for (const h of hits) {
      if (!uniqueCitationsMap.has(h.note_id)) {
        uniqueCitationsMap.set(h.note_id, {
          noteId: h.note_id,
          noteTitle: h.note_title,
          sourceType: h.source_type,
          snippet: h.content.slice(0, 180),
        });
      }
    }
    const citations = Array.from(uniqueCitationsMap.values());

    const { data: assistantMsg, error: insertErr } = await supabase
      .from('tutor_messages')
      .insert({
        subject_id: subjectId,
        author_id: user.id,
        author_name: 'G-33 Tutor',
        role: 'assistant',
        content: aiResponse.text,
        citations,
        provider_used: `${aiResponse.providerUsed} (${aiResponse.modelUsed})`,
      })
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    return NextResponse.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI Tutor request failed' },
      { status: 500 }
    );
  }
}
