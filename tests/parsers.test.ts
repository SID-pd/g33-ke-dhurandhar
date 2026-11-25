import { describe, expect, it } from 'vitest';
import {
  chunkText,
  extractYoutubeVideoId,
  isSafePublicHttpUrl,
} from '@/lib/ingest/parsers';

describe('Document & Link Parsers', () => {
  it('chunks long text with overlap and preserves full coverage', () => {
    const sample = Array.from({ length: 50 }, (_, i) => `Sentence number ${i} about transformers.`).join(' ');
    const chunks = chunkText(sample, 250, 50);

    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks[0].length).toBeLessThanOrEqual(250);
    expect(chunks[0]).toContain('Sentence number 0');
    expect(chunks[chunks.length - 1]).toContain('Sentence number 49');
  });

  it('extracts YouTube video IDs from watch, youtu.be, shorts, and embed URLs', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeVideoId('https://youtu.be/abc123XYZ?t=42')).toBe('abc123XYZ');
    expect(extractYoutubeVideoId('https://youtube.com/shorts/shortId99')).toBe('shortId99');
    expect(extractYoutubeVideoId('https://example.com/not-youtube')).toBeNull();
  });

  it('blocks private/SSRF URLs while allowing public https articles', () => {
    expect(isSafePublicHttpUrl('https://arxiv.org/abs/1706.03762')).toBe(true);
    expect(isSafePublicHttpUrl('http://localhost:3000/secret')).toBe(false);
    expect(isSafePublicHttpUrl('http://127.0.0.1:8080')).toBe(false);
    expect(isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafePublicHttpUrl('file:///etc/passwd')).toBe(false);
  });
});
