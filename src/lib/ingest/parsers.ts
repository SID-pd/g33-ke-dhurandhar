import * as cheerio from 'cheerio';
import { YoutubeTranscript } from 'youtube-transcript';
import { extractText, getDocumentProxy } from 'unpdf';
import { parseOffice } from 'officeparser';
import { runAIWaterfall } from '@/lib/ai/router';
import type { ByokKeys } from '@/lib/types';

export function chunkText(text: string, maxChars = 800, overlap = 120): string[] {
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const chunks: string[] = [];
  let start = 0;
  const safeOverlap = Math.min(overlap, Math.floor(maxChars / 3));

  while (start < clean.length) {
    let end = Math.min(start + maxChars, clean.length);
    if (end < clean.length) {
      const breakIdx = Math.max(
        clean.lastIndexOf('\n\n', end),
        clean.lastIndexOf('. ', end),
        clean.lastIndexOf(' ', end)
      );
      if (breakIdx > start + Math.floor(maxChars * 0.5)) {
        end = breakIdx + 1;
      }
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - safeOverlap, start + 1);
  }
  return chunks;
}

export function extractYoutubeVideoId(inputUrl: string): string | null {
  try {
    const parsed = new URL(inputUrl);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      return parsed.searchParams.get('v');
    }
    return null;
  } catch {
    return null;
  }
}

export function isSafePublicHttpUrl(inputUrl: string): boolean {
  try {
    const parsed = new URL(inputUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.local') ||
      host === '169.254.169.254'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: true });
  return (text || '').trim();
}

export async function extractOfficeText(buffer: Buffer): Promise<string> {
  const ast = await parseOffice(buffer);
  const rendered = await ast.to('text');
  return String(rendered.value || '').trim();
}

export async function extractYoutubeNotes(
  url: string
): Promise<{ title?: string; text: string }> {
  const videoId = extractYoutubeVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }

  let title: string | undefined;
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (oembedRes.ok) {
      const data = (await oembedRes.json()) as { title?: string; author_name?: string };
      title = data.title
        ? `${data.title}${data.author_name ? ` (${data.author_name})` : ''}`
        : undefined;
    }
  } catch {
    // Ignore oEmbed failures
  }

  const transcriptItems = await YoutubeTranscript.fetchTranscript(videoId);
  const text = transcriptItems.map((item) => item.text).join(' ').replace(/\s+/g, ' ').trim();
  if (!text) {
    throw new Error('No captions/transcript available for this YouTube video');
  }
  return { title, text };
}

export async function extractWebArticle(
  url: string
): Promise<{ title?: string; text: string }> {
  if (!isSafePublicHttpUrl(url)) {
    throw new Error('Only public http/https URLs are allowed');
  }
  const res = await fetch(url, {
    headers: { 'User-Agent': 'RoomieStudyBot/1.0' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch URL (HTTP ${res.status})`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);
  $('script, style, nav, footer, header, aside, noscript, iframe').remove();
  const title = $('title').first().text().trim() || $('h1').first().text().trim() || undefined;
  const mainContainer = $('article').length ? $('article') : $('main').length ? $('main') : $('body');
  const text = mainContainer.text().replace(/\s+/g, ' ').trim();
  if (!text) {
    throw new Error('Could not extract readable text from webpage');
  }
  return { title, text: text.slice(0, 40000) };
}

export async function extractImageNotes(
  base64Data: string,
  mimeType: string,
  byok?: ByokKeys
): Promise<string> {
  const result = await runAIWaterfall({
    mode: 'vision',
    systemPrompt:
      'You are an accurate academic OCR and study transcriber. Transcribe all handwritten or printed text, equations (in clean Markdown/LaTeX), code, and describe any diagrams clearly.',
    userPrompt:
      'Extract and organize all study content from this image so roommates can search and study from it.',
    imageBase64: { mimeType, data: base64Data },
    byok,
  });
  return result.text;
}
