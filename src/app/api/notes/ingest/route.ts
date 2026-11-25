import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { extractByokFromHeaders, runAIWaterfall } from '@/lib/ai/router';
import { generateEmbeddingsBatch } from '@/lib/ai/embeddings';
import {
  chunkText,
  extractImageNotes,
  extractOfficeText,
  extractPdfText,
  extractWebArticle,
  extractYoutubeNotes,
} from '@/lib/ingest/parsers';
import type { SourceType } from '@/lib/types';

export const maxDuration = 60;

interface EnrichmentPayload {
  summary: string;
  tags: string[];
  flashcards: Array<{ question: string; answer: string }>;
}

function parseJsonSafely<T>(raw: string): T | null {
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to add study material.' }, { status: 401 });
    }

    const byok = extractByokFromHeaders(req.headers);
    const contentType = req.headers.get('content-type') || '';

    let subjectId = '';
    let title = '';
    let sourceType: SourceType = 'text';
    let sourceUrl: string | null = null;
    let rawText = '';
    let storagePath: string | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      subjectId = String(formData.get('subjectId') || '');
      title = String(formData.get('title') || '').trim();
      sourceType = (String(formData.get('sourceType') || 'pdf') as SourceType);
      sourceUrl = formData.get('sourceUrl') ? String(formData.get('sourceUrl')).trim() : null;
      const textField = formData.get('content') ? String(formData.get('content')).trim() : '';
      const file = formData.get('file') as File | null;

      if (file) {
        if (file.size > 10 * 1024 * 1024) {
          return NextResponse.json({ error: 'File must be under 10 MB.' }, { status: 400 });
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const uploadPath = `${user.id}/${Date.now()}-${safeName}`;
        const arrayBuf = await file.arrayBuffer();
        const { error: uploadErr } = await supabase.storage
          .from('study-uploads')
          .upload(uploadPath, arrayBuf, { contentType: file.type || 'application/octet-stream' });

        if (uploadErr) {
          return NextResponse.json({ error: `Storage upload failed: ${uploadErr.message}` }, { status: 500 });
        }
        storagePath = uploadPath;
        if (!title) title = file.name.replace(/\.[^.]+$/, '');

        if (sourceType === 'pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          sourceType = 'pdf';
          rawText = await extractPdfText(arrayBuf);
        } else if (
          sourceType === 'office' ||
          /\.(docx|pptx|xlsx)$/i.test(file.name)
        ) {
          sourceType = 'office';
          rawText = await extractOfficeText(Buffer.from(arrayBuf));
        } else if (sourceType === 'image' || file.type.startsWith('image/')) {
          sourceType = 'image';
          const base64 = Buffer.from(arrayBuf).toString('base64');
          rawText = await extractImageNotes(base64, file.type || 'image/jpeg', byok);
        }
      } else {
        rawText = textField;
      }
    } else {
      const body = (await req.json()) as {
        subjectId?: string;
        title?: string;
        sourceType?: SourceType;
        sourceUrl?: string;
        content?: string;
      };
      subjectId = body.subjectId || '';
      title = (body.title || '').trim();
      sourceType = body.sourceType || 'text';
      sourceUrl = body.sourceUrl?.trim() || null;
      rawText = (body.content || '').trim();
    }

    if (!subjectId) {
      return NextResponse.json({ error: 'subjectId is required.' }, { status: 400 });
    }

    if (sourceType === 'youtube' && sourceUrl) {
      const yt = await extractYoutubeNotes(sourceUrl);
      rawText = yt.text;
      if (!title) title = yt.title || 'YouTube Lecture Notes';
    } else if (sourceType === 'link' && sourceUrl) {
      const article = await extractWebArticle(sourceUrl);
      rawText = article.text;
      if (!title) title = article.title || sourceUrl;
    }

    if (!title) {
      title = 'Untitled Study Note';
    }
    if (!rawText.trim()) {
      return NextResponse.json(
        { error: 'Could not extract any readable text from this input.' },
        { status: 400 }
      );
    }

    // One-time AI enrichment (summary + tags + starter flashcards)
    let cachedSummary = rawText.slice(0, 450);
    let tags: string[] = [];
    let flashcards: Array<{ question: string; answer: string }> = [];

    try {
      const aiRes = await runAIWaterfall({
        mode: 'json',
        systemPrompt:
          'You summarize study notes cleanly for college roommates. Return valid JSON with keys: "summary" (concise markdown bullet summary <= 180 words), "tags" (array of 2-5 short lowercase topic tags), and "flashcards" (array of 3-5 objects with "question" and "answer").',
        userPrompt: `Title: ${title}\n\nStudy Material:\n${rawText.slice(0, 12000)}`,
        byok,
      });
      const parsed = parseJsonSafely<EnrichmentPayload>(aiRes.text);
      if (parsed?.summary) cachedSummary = parsed.summary;
      if (Array.isArray(parsed?.tags)) {
        tags = parsed.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 5);
      }
      if (Array.isArray(parsed?.flashcards)) {
        flashcards = parsed.flashcards
          .filter((f) => f?.question && f?.answer)
          .slice(0, 5);
      }
    } catch {
      // Fallback gracefully if AI keys aren't configured or temporarily throttled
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

    const { data: note, error: noteErr } = await supabase
      .from('notes')
      .insert({
        subject_id: subjectId,
        author_id: user.id,
        author_name: authorName,
        title,
        source_type: sourceType,
        source_url: sourceUrl,
        storage_path: storagePath,
        raw_text: rawText.slice(0, 100000),
        cached_summary: cachedSummary,
        tags,
      })
      .select()
      .single();

    if (noteErr || !note) {
      return NextResponse.json(
        { error: noteErr?.message || 'Failed to save note' },
        { status: 500 }
      );
    }

    // Chunk + 768-dim embeddings (limit to 30 chunks per upload to guard free DB & RPM)
    const chunks = chunkText(rawText, 800, 120).slice(0, 30);
    const embeddings = await generateEmbeddingsBatch(chunks, byok.geminiKey);

    if (chunks.length > 0) {
      const chunkRows = chunks.map((content, idx) => ({
        note_id: note.id,
        subject_id: subjectId,
        chunk_index: idx,
        content,
        embedding: embeddings[idx] ? `[${embeddings[idx]!.join(',')}]` : null,
      }));
      await supabase.from('note_chunks').insert(chunkRows);
    }

    if (flashcards.length > 0) {
      await supabase.from('flashcards').insert(
        flashcards.map((fc) => ({
          note_id: note.id,
          subject_id: subjectId,
          question: fc.question,
          answer: fc.answer,
          created_by: user.id,
        }))
      );
    }

    // Notify roommates in the subject's Roomie Chat so nobody feels left out
    await supabase.from('room_messages').insert({
      subject_id: subjectId,
      author_id: user.id,
      author_name: authorName,
      content: `${authorName} added "${title}" (${sourceType.toUpperCase()}) to the Notes Library!`,
      message_type: 'note_alert',
      linked_note_id: note.id,
    });

    return NextResponse.json({
      note,
      chunksIndexed: chunks.length,
      flashcardsCreated: flashcards.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Ingestion failed' },
      { status: 500 }
    );
  }
}
