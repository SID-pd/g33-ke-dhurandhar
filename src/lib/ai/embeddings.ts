import { GoogleGenAI } from '@google/genai';

const EMBEDDING_MODEL = 'gemini-embedding-001';
const EMBEDDING_DIMS = 768;

export async function generateEmbedding(
  text: string,
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY',
  byokGeminiKey?: string
): Promise<number[] | null> {
  const apiKey = byokGeminiKey || process.env.GEMINI_API_KEY;
  const trimmed = text.trim();
  if (!apiKey || apiKey.startsWith('your-') || !trimmed) {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: trimmed.slice(0, 8000),
      config: {
        outputDimensionality: EMBEDDING_DIMS,
        taskType,
      },
    });
    const values = response.embeddings?.[0]?.values;
    if (!values || values.length !== EMBEDDING_DIMS) return null;
    return values;
  } catch {
    // Graceful fallback: hybrid_search_chunks still works via Postgres FTS
    return null;
  }
}

export async function generateEmbeddingsBatch(
  chunks: string[],
  byokGeminiKey?: string
): Promise<Array<number[] | null>> {
  const results: Array<number[] | null> = [];
  for (const chunk of chunks) {
    results.push(await generateEmbedding(chunk, 'RETRIEVAL_DOCUMENT', byokGeminiKey));
  }
  return results;
}
