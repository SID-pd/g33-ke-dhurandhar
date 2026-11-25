import Groq from 'groq-sdk';
import { GoogleGenAI } from '@google/genai';
import type { ByokKeys } from '@/lib/types';

export type AITaskMode = 'text' | 'vision' | 'json';

export interface AIRequest {
  mode: AITaskMode;
  systemPrompt: string;
  userPrompt: string;
  imageBase64?: { mimeType: string; data: string };
  byok?: ByokKeys;
  temperature?: number;
}

export interface AIResponse {
  text: string;
  providerUsed: 'groq' | 'gemini' | 'openrouter';
  modelUsed: string;
}

export interface AIProviderCandidate {
  provider: 'groq' | 'gemini' | 'openrouter';
  model: string;
  supportsVision: boolean;
}

export const TEXT_WATERFALL: AIProviderCandidate[] = [
  { provider: 'groq', model: 'openai/gpt-oss-120b', supportsVision: false },
  { provider: 'groq', model: 'qwen/qwen3.8-27b', supportsVision: false },
  { provider: 'groq', model: 'openai/gpt-oss-20b', supportsVision: false },
  { provider: 'gemini', model: 'gemini-2.5-flash-lite', supportsVision: true },
  { provider: 'gemini', model: 'gemini-2.5-flash', supportsVision: true },
  { provider: 'openrouter', model: 'meta-llama/llama-3.3-70b-instruct:free', supportsVision: false },
  { provider: 'openrouter', model: 'openrouter/free', supportsVision: false },
];

export const VISION_WATERFALL: AIProviderCandidate[] = [
  { provider: 'gemini', model: 'gemini-2.5-flash', supportsVision: true },
  { provider: 'gemini', model: 'gemini-2.5-flash-lite', supportsVision: true },
  { provider: 'openrouter', model: 'google/gemma-4-26b-a4b-it:free', supportsVision: true },
  { provider: 'openrouter', model: 'nvidia/nemotron-3.5-super-vl:free', supportsVision: true },
  { provider: 'openrouter', model: 'openrouter/free', supportsVision: true },
];

export function extractByokFromHeaders(headers: Headers): ByokKeys {
  const trim = (v: string | null) => (v && v.trim().length > 8 ? v.trim() : undefined);
  return {
    geminiKey: trim(headers.get('x-byok-gemini')),
    groqKey: trim(headers.get('x-byok-groq')),
    openrouterKey: trim(headers.get('x-byok-openrouter')),
  };
}

export function isRetryableProviderError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: number | string; message?: string };
  const status = typeof e.status === 'number' ? e.status : Number(e.code);
  if ([408, 429, 500, 502, 503, 529].includes(status)) return true;

  const msg = (e.message || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('too many requests') ||
    msg.includes('overloaded') ||
    msg.includes('temporarily unavailable')
  );
}

export type ProviderInvoker = (
  candidate: AIProviderCandidate,
  req: AIRequest,
  apiKey: string
) => Promise<string>;

async function defaultInvokeProvider(
  candidate: AIProviderCandidate,
  req: AIRequest,
  apiKey: string
): Promise<string> {
  const temperature = req.temperature ?? (req.mode === 'json' ? 0.2 : 0.5);

  if (candidate.provider === 'groq') {
    const client = new Groq({ apiKey });
    const completion = await client.chat.completions.create({
      model: candidate.model,
      temperature,
      messages: [
        { role: 'system', content: req.systemPrompt },
        { role: 'user', content: req.userPrompt },
      ],
    });
    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) throw new Error('Groq returned empty response');
    return text;
  }

  if (candidate.provider === 'gemini') {
    const ai = new GoogleGenAI({ apiKey });
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: req.userPrompt }];

    if (req.imageBase64) {
      parts.push({
        inlineData: {
          mimeType: req.imageBase64.mimeType,
          data: req.imageBase64.data,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: candidate.model,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: req.systemPrompt,
        temperature,
        ...(req.mode === 'json' ? { responseMimeType: 'application/json' } : {}),
      },
    });
    const text = response.text?.trim();
    if (!text) throw new Error('Gemini returned empty response');
    return text;
  }

  // OpenRouter (OpenAI-compatible REST endpoint)
  const userContent = req.imageBase64
    ? [
        { type: 'text', text: req.userPrompt },
        {
          type: 'image_url',
          image_url: {
            url: `data:${req.imageBase64.mimeType};base64,${req.imageBase64.data}`,
          },
        },
      ]
    : req.userPrompt;

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      'X-Title': 'RoomieStudy',
    },
    body: JSON.stringify({
      model: candidate.model,
      temperature,
      messages: [
        { role: 'system', content: req.systemPrompt },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`OpenRouter HTTP ${res.status}: ${body}`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('OpenRouter returned empty response');
  return text;
}

function resolveApiKey(provider: AIProviderCandidate['provider'], byok?: ByokKeys): string | undefined {
  if (provider === 'groq') return byok?.groqKey || process.env.GROQ_API_KEY;
  if (provider === 'gemini') return byok?.geminiKey || process.env.GEMINI_API_KEY;
  return byok?.openrouterKey || process.env.OPENROUTER_API_KEY;
}

export async function runAIWaterfall(
  req: AIRequest,
  invoker: ProviderInvoker = defaultInvokeProvider
): Promise<AIResponse> {
  const candidates = req.mode === 'vision' || req.imageBase64 ? VISION_WATERFALL : TEXT_WATERFALL;
  const errors: string[] = [];

  for (const candidate of candidates) {
    const apiKey = resolveApiKey(candidate.provider, req.byok);
    if (!apiKey || apiKey.startsWith('your-')) {
      continue;
    }
    try {
      const text = await invoker(candidate, req, apiKey);
      return {
        text,
        providerUsed: candidate.provider,
        modelUsed: candidate.model,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${candidate.provider}/${candidate.model}: ${msg}`);
      if (!isRetryableProviderError(err)) {
        // Non-429 errors (e.g. model deprecated or temporary JSON error) still try next provider
        continue;
      }
    }
  }

  if (errors.length === 0) {
    throw new Error(
      'No AI API keys configured. Add GEMINI_API_KEY or GROQ_API_KEY in .env.local or BYOK Settings.'
    );
  }
  throw new Error(`All AI providers exhausted or failed: ${errors.join(' | ')}`);
}
