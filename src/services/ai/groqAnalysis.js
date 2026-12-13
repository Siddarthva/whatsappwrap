import { APP_CONFIG } from '@/config/appConfig';
import { extractAIConversationContext } from '@/engine/insights/contextExtractor';
import { sanitizeAIInsights } from '@/engine/privacy/contentGuard';
import { requestGroqCompletion } from './groqClient';
import { AI_UNAVAILABLE_NOTICE, buildGroqFallbackResult } from './groqFallback';
import { buildGroupGroqPrompts, buildPersonalGroqPrompts } from './groqPrompts';
import { parseAndValidateGroqBatch } from './groqSchemas';

function restoreNames(text, nameMap) {
  let out = String(text || '');
  for (const [alias, original] of Object.entries(nameMap)) {
    if (alias !== original) {
      out = out.split(alias).join(original);
    }
  }
  return out;
}

function hydrateAggregateInsights(validatedBatch, context) {
  const map = {};
  for (const raw of validatedBatch.insights) {
    let restoredExtra = raw.extra || {};
    try {
      restoredExtra = JSON.parse(restoreNames(JSON.stringify(raw.extra || {}), context.nameMap));
    } catch {
      // Keep original object
    }

    map[raw.cardId] = {
      cardId: raw.cardId,
      headline: restoreNames(raw.headline, context.nameMap),
      interpretation: restoreNames(raw.interpretation, context.nameMap),
      highlightedParticipant: raw.highlightedParticipant
        ? context.nameMap[raw.highlightedParticipant] || raw.highlightedParticipant
        : null,
      confidence: raw.confidence,
      extra: restoredExtra,
    };
  }
  return map;
}

async function runBatchWithSafeRetry({ systemPrompt, userPrompt, context }) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await requestGroqCompletion({ systemPrompt, userPrompt });
      const parsed = parseAndValidateGroqBatch(completion.content);
      return hydrateAggregateInsights(parsed, context);
    } catch (err) {
      lastError = err;
      if (
        err?.code === 'GROQ_NOT_CONFIGURED' ||
        err?.code === 'GROQ_INVALID_KEY' ||
        err?.code === 'GROQ_FORBIDDEN' ||
        err?.code === 'GROQ_MODEL_NOT_FOUND' ||
        err?.code === 'GROQ_BAD_REQUEST' ||
        err?.code === 'GROQ_RATE_LIMIT' ||
        [400, 401, 403, 404, 413, 429].includes(err?.status)
      ) {
        break;
      }
    }
  }
  throw lastError || new Error('Groq batch processing failed.');
}

export async function runGroqAnalysis({
  conversation,
  analytics,
  aiConsentGranted = false,
  onProgress,
}) {
  if (!APP_CONFIG.groq.enabled) {
    return { enabled: false, usedFallback: false, insightsByCardId: {}, warnings: [] };
  }

  if (APP_CONFIG.groq.requireConsent && !aiConsentGranted) {
    return { enabled: false, usedFallback: false, insightsByCardId: {}, warnings: [] };
  }

  const context = extractAIConversationContext(conversation, analytics, {
    anonymize: APP_CONFIG.groq.anonymizeParticipants,
  });

  if (!analytics || analytics.totalMessages === 0) {
    return buildGroqFallbackResult('Insufficient conversation statistics for analysis.');
  }

  const { systemPrompt, batch1UserPrompt, batch2UserPrompt } =
    conversation.mode === 'group'
      ? buildGroupGroqPrompts(context, analytics, APP_CONFIG.groq.roastIntensity)
      : buildPersonalGroqPrompts(context, analytics, APP_CONFIG.groq.roastIntensity);

  const rawInsightsByCardId = {};
  const warnings = [];
  let anyBatchSucceeded = false;

  for (const [idx, userPrompt] of [batch1UserPrompt, batch2UserPrompt].entries()) {
    const batchNum = idx + 1;
    onProgress?.(`Running Groq AI interpretation (batch ${batchNum}/2)...`);
    try {
      const batchInsights = await runBatchWithSafeRetry({ systemPrompt, userPrompt, context });
      Object.assign(rawInsightsByCardId, batchInsights);
      anyBatchSucceeded = true;
    } catch (err) {
      warnings.push(err?.message || `Groq batch ${batchNum} failed.`);
    }
  }

  if (!anyBatchSucceeded) {
    return buildGroqFallbackResult(warnings[0]);
  }

  // Enforce strict contentGuard sanitization on all AI outputs before returning
  const { insights: sanitizedInsights } = sanitizeAIInsights(
    rawInsightsByCardId,
    conversation.messages || []
  );

  return {
    enabled: true,
    usedFallback: warnings.length > 0,
    insightsByCardId: sanitizedInsights,
    warnings: warnings.length > 0 ? [AI_UNAVAILABLE_NOTICE] : [],
  };
}
