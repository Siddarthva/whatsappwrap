import { z } from 'zod';

export const GroqHealthSchema = z.object({
  ok: z.boolean(),
  configured: z.boolean(),
  hasKey: z.boolean().optional(),
  hasModel: z.boolean().optional(),
  model: z.string().nullable().optional(),
});

export const GroqProxySuccessSchema = z.object({
  ok: z.literal(true),
  model: z.string().min(1),
  content: z.string().min(1),
});

export const GroqInsightItemSchema = z.object({
  cardId: z.string().min(1),
  headline: z.string().min(1).max(180),
  interpretation: z.string().min(1).max(1200),
  highlightedParticipant: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).optional().default(0.65),
  extra: z.record(z.any()).optional().default({}),
});

export const GroqBatchInsightsSchema = z.object({
  insights: z.array(GroqInsightItemSchema),
});

export function extractJsonObjectString(rawText) {
  const trimmed = String(rawText || '').trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) return trimmed.slice(first, last + 1);
  return trimmed;
}

export function parseAndValidateGroqBatch(rawContent) {
  const jsonString = extractJsonObjectString(rawContent);
  const parsed = JSON.parse(jsonString);
  return GroqBatchInsightsSchema.parse(parsed);
}
