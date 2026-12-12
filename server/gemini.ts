import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const MODEL = 'gemini-4-hydrogen';
type Polarity = 'positive' | 'neutral' | 'negative';

export async function analyzeTextWithGemini(comments: string[]) {
  const cleaned = comments.map((comment) => comment.trim()).filter(Boolean).slice(0, 60);
  if (!cleaned.length) throw new Error('Provide at least one non-empty comment.');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured. Add it to your server environment to enable Gemini analysis.');

  const ai = new GoogleGenAI({ apiKey });
  const numbered = cleaned.map((comment, index) => `[${index + 1}] ${comment.slice(0, 1500)}`).join('\n');
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `Analyze each numbered YouTube comment. Account for sarcasm, slang, emojis, mixed sentiment and multilingual expressions.\n\n${numbered}`,
    config: {
      systemInstruction: 'You are a careful sentiment analyst. Return valid JSON matching the schema. Classify only from the supplied text; do not invent evidence.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          audience_takeaway: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                sentiment: { type: Type.STRING, enum: ['positive', 'neutral', 'negative'] },
                compound_estimate: { type: Type.NUMBER },
                confidence: { type: Type.NUMBER },
                nuance_flag: { type: Type.BOOLEAN },
                nuance_note: { type: Type.STRING },
                topic: { type: Type.STRING },
              },
              required: ['index', 'sentiment', 'compound_estimate', 'confidence', 'nuance_flag', 'nuance_note', 'topic'],
            },
          },
        },
        required: ['audience_takeaway', 'items'],
      },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as {
    audience_takeaway?: string;
    items?: Array<{ index: number; sentiment: string; compound_estimate: number; confidence: number; nuance_flag: boolean; nuance_note: string; topic: string }>;
  };
  const byIndex = new Map((parsed.items || []).map((item) => [item.index, item]));
  const results = cleaned.map((comment, index) => {
    const item = byIndex.get(index + 1);
    const sentiment: Polarity = item?.sentiment === 'positive' || item?.sentiment === 'negative' ? item.sentiment : 'neutral';
    const compound = Math.max(-1, Math.min(1, Number(item?.compound_estimate) || 0));
    return {
      index: index + 1, comment, sentiment, compound: Number(compound.toFixed(4)),
      positive: sentiment === 'positive' ? Math.max(0.5, Math.abs(compound)) : 0.05,
      neutral: sentiment === 'neutral' ? 0.9 : Number((1 - Math.abs(compound) * 0.8).toFixed(3)),
      negative: sentiment === 'negative' ? Math.max(0.5, Math.abs(compound)) : 0.05,
      confidence: Math.max(0, Math.min(1, Number(item?.confidence) || 0.5)),
      nuance_flag: Boolean(item?.nuance_flag), nuance_note: item?.nuance_note || '', topic: item?.topic || 'General',
    };
  });
  const counts = { positive: 0, neutral: 0, negative: 0 };
  let totalCompound = 0;
  for (const row of results) { counts[row.sentiment] += 1; totalCompound += row.compound; }
  const total = results.length;
  const summary = {
    total_comments: total,
    sentiment_counts: counts,
    sentiment_percentages: {
      positive: Number((counts.positive / total * 100).toFixed(2)),
      neutral: Number((counts.neutral / total * 100).toFixed(2)),
      negative: Number((counts.negative / total * 100).toFixed(2)),
    },
    average_compound: Number((totalCompound / total).toFixed(4)),
    skipped_chunks: 0,
    engine: `Gemini (${MODEL})`,
    language_note: 'Contextual LLM estimates can interpret sarcasm, idioms and multilingual phrasing, but may still be wrong. Review individual comments before drawing conclusions.',
  };
  return {
    summary, results,
    audience_takeaway: parsed.audience_takeaway || 'Contextual sentiment analysis completed.',
    model: MODEL,
  };
}
