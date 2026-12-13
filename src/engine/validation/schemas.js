import { z } from 'zod';

export const ImportFileSchema = z.object({
  name: z
    .string()
    .min(1, 'File name is required')
    .refine((n) => n.toLowerCase().endsWith('.txt'), 'Only WhatsApp .txt chat exports are supported'),
  size: z
    .number()
    .positive('The selected file appears to be empty')
    .max(50 * 1024 * 1024, 'File exceeds the 50 MB browser safety limit'),
});

export const CardSchema = z
  .object({
    id: z.string().min(1),
    number: z.number().int().min(1).max(30),
    act: z.number().int().min(1).max(5),
    actTitle: z.string().min(1),
    mode: z.enum(['personal', 'group']),
    template: z.enum(['big-number', 'ranking', 'comparison', 'timeline', 'personality', 'quote']),
    layout: z.enum([
      'editorial-poster',
      'collectible-profile',
      'leaderboard-poster',
      'split-showdown',
      'editorial-timeline',
      'quote-poster',
      'cinematic-feature',
      'award-finale',
    ]),
    themeVariant: z.enum([
      'forest-mint',
      'emerald-dark',
      'pale-forest',
      'obsidian-vivid',
      'gradient-cinematic',
      'white-editorial',
    ]),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    engine: z.enum(['JS', 'LLM', 'HYBRID']),
    availability: z.enum(['available', 'partial', 'unavailable']),
    confidence: z.number().min(0).max(1),
    mainStat: z.object({
      value: z.string(),
      label: z.string(),
    }),
    highlightedParticipant: z.string().nullable().optional(),
    supportingMetrics: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
        sublabel: z.string().optional(),
        percentage: z.number().optional(),
      })
    ),
    chartType: z.enum(['none', 'bar', 'hourly', 'monthly', 'comparison', 'eras']),
    chartData: z.array(z.record(z.any())).optional(),
    interpretation: z.string(),
    calculationBasis: z.string(),
    isSpeculative: z.boolean().optional(),
    extra: z.record(z.any()).optional(),
  })
  .strict();

export const AIBatchResponseSchema = z.object({
  insights: z.array(
    z.object({
      cardId: z.string().min(1),
      title: z.string().optional(),
      headline: z.string().min(1).max(180),
      interpretation: z.string().min(1).max(1200),
      highlightedParticipant: z.string().nullable().optional(),
      confidence: z.number().min(0).max(1).optional().default(0.65),
      extra: z.record(z.any()).optional().default({}),
    })
  ),
});

export function validateDeckCards(cards) {
  if (!Array.isArray(cards) || cards.length !== 30) return false;
  return cards.every((c) => CardSchema.safeParse(c).success);
}
