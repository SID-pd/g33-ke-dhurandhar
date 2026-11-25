import { describe, expect, it, vi } from 'vitest';
import {
  extractByokFromHeaders,
  isRetryableProviderError,
  runAIWaterfall,
} from '@/lib/ai/router';

describe('AI Waterfall Router', () => {
  it('falls back from Groq 429 to Gemini cleanly', async () => {
    process.env.GROQ_API_KEY = 'test-groq-key-123456';
    process.env.GEMINI_API_KEY = 'test-gemini-key-123456';

    const invoker = vi.fn(async (candidate) => {
      if (candidate.provider === 'groq') {
        const err = new Error('429 Too Many Requests') as Error & { status: number };
        err.status = 429;
        throw err;
      }
      return `Answered by ${candidate.provider}:${candidate.model}`;
    });

    const res = await runAIWaterfall(
      {
        mode: 'text',
        systemPrompt: 'sys',
        userPrompt: 'Explain Backpropagation',
      },
      invoker
    );

    expect(res.providerUsed).toBe('gemini');
    expect(res.text).toContain('Answered by gemini:');
    expect(invoker).toHaveBeenCalledTimes(4); // 3 Groq models failed -> 1st Gemini succeeded
  });

  it('routes vision requests directly to Gemini Vision first', async () => {
    process.env.GROQ_API_KEY = 'test-groq-key-123456';
    process.env.GEMINI_API_KEY = 'test-gemini-key-123456';

    const invoker = vi.fn(async (candidate) => `Vision OK: ${candidate.model}`);

    const res = await runAIWaterfall(
      {
        mode: 'vision',
        systemPrompt: 'OCR',
        userPrompt: 'Read handwritten notes',
        imageBase64: { mimeType: 'image/png', data: 'ZmFrZQ==' },
      },
      invoker
    );

    expect(res.providerUsed).toBe('gemini');
    expect(invoker).toHaveBeenCalledTimes(1);
  });

  it('extracts BYOK headers and detects retryable errors', () => {
    const headers = new Headers({
      'x-byok-gemini': 'AIzaSyTestKey12345',
      'x-byok-groq': 'short',
    });
    const byok = extractByokFromHeaders(headers);
    expect(byok.geminiKey).toBe('AIzaSyTestKey12345');
    expect(byok.groqKey).toBeUndefined();

    expect(isRetryableProviderError({ status: 429 })).toBe(true);
    expect(isRetryableProviderError(new Error('RESOURCE_EXHAUSTED quota'))).toBe(true);
    expect(isRetryableProviderError(new Error('Invalid syntax'))).toBe(false);
  });
});
