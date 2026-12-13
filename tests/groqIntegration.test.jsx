import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import handler from '../api/groq.js';
import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';
import { extractAIConversationContext } from '@/engine/insights/contextExtractor';
import { PrivacyModal } from '@/components/common/PrivacyModal';
import { runGroqAnalysis } from '@/services/ai/groqAnalysis';
import { testGroqConnection } from '@/services/ai/groqClient';
import { AI_UNAVAILABLE_NOTICE } from '@/services/ai/groqFallback';
import { buildGroupGroqPrompts, buildPersonalGroqPrompts } from '@/services/ai/groqPrompts';
import { parseAndValidateGroqBatch } from '@/services/ai/groqSchemas';
import { DEMO_GROUP_CHAT, DEMO_PERSONAL_CHAT } from '@/utils/demoData';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: '',
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(chunk) {
      this.body = chunk || '';
    },
  };
}

describe('Groq-Only Serverless Proxy & AI Integration', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = '';
    process.env.GROQ_MODEL = '';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it('defaults GROQ_MODEL to openai/gpt-oss-120b and reports missing key on GET', async () => {
    const res = createMockRes();
    await handler({ method: 'GET' }, res);
    expect(res.statusCode).toBe(200);
    const parsed = JSON.parse(res.body);
    expect(parsed.configured).toBe(false);
    expect(parsed.hasKey).toBe(false);
    expect(parsed.model).toBe('openai/gpt-oss-120b');
  });

  it('handles OPTIONS preflight requests with 204', async () => {
    const res = createMockRes();
    await handler({ method: 'OPTIONS' }, res);
    expect(res.statusCode).toBe(204);
    expect(res.headers.Allow).toContain('POST');
    expect(res.headers['Access-Control-Allow-Methods']).toContain('OPTIONS');
  });

  it('returns 503 on POST when GROQ_API_KEY is missing, even with default model', async () => {
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        body: { systemPrompt: 'System prompt text', userPrompt: 'User prompt text' },
      },
      res
    );
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).error).toBe('GROQ_NOT_CONFIGURED');
  });

  it('rejects malformed, invalid, and oversized payloads with 400 and 413', async () => {
    process.env.GROQ_API_KEY = 'gsk_test_secret_12345';

    const malformedRes = createMockRes();
    await handler({ method: 'POST', body: '{bad-json' }, malformedRes);
    expect(malformedRes.statusCode).toBe(400);
    expect(JSON.parse(malformedRes.body).error).toBe('INVALID_JSON');

    const badRes = createMockRes();
    await handler({ method: 'POST', body: { systemPrompt: 'short', userPrompt: '' } }, badRes);
    expect(badRes.statusCode).toBe(400);

    const bigRes = createMockRes();
    await handler(
      {
        method: 'POST',
        body: { systemPrompt: 'System prompt valid', userPrompt: 'x'.repeat(130000) },
      },
      bigRes
    );
    expect(bigRes.statusCode).toBe(413);
  });

  it('preserves Groq 401, 403, 404, 429, and timeout errors without leaking GROQ_API_KEY', async () => {
    process.env.GROQ_API_KEY = 'gsk_super_secret_token_999';
    process.env.GROQ_MODEL = 'openai/gpt-oss-120b';

    // 401 Invalid key
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'Invalid API Key gsk_super_secret_token_999' } }),
    }));
    const authRes = createMockRes();
    await handler({ method: 'POST', body: { action: 'health' } }, authRes);
    expect(authRes.statusCode).toBe(401);
    expect(authRes.body).not.toContain('gsk_super_secret_token_999');
    expect(authRes.body).toContain('[REDACTED]');

    // 403 Permission
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: 'Forbidden' } }),
    }));
    const forbRes = createMockRes();
    await handler({ method: 'POST', body: { action: 'health' } }, forbRes);
    expect(forbRes.statusCode).toBe(403);

    // 404 Invalid model
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 404,
      json: async () => ({ error: { code: 'model_not_found', message: 'Model does not exist' } }),
    }));
    const modelRes = createMockRes();
    await handler({ method: 'POST', body: { action: 'health' } }, modelRes);
    expect(modelRes.statusCode).toBe(404);

    // 429 Rate limit
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Rate limit exceeded' } }),
    }));
    const rateRes = createMockRes();
    await handler({ method: 'POST', body: { action: 'health' } }, rateRes);
    expect(rateRes.statusCode).toBe(429);

    // Timeout
    globalThis.fetch = vi.fn(async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    });
    const timeoutRes = createMockRes();
    await handler({ method: 'POST', body: { action: 'health' } }, timeoutRes);
    expect(timeoutRes.statusCode).toBe(503);
    expect(JSON.parse(timeoutRes.body).error).toBe('GROQ_TIMEOUT');
  });

  it('forwards valid requests to Groq API using default or configured model and returns 200', async () => {
    process.env.GROQ_API_KEY = 'gsk_super_secret_token_999';

    globalThis.fetch = vi.fn(async (url, init) => {
      expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
      const sentBody = JSON.parse(init.body);
      expect(sentBody.model).toBe('openai/gpt-oss-120b');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: 'openai/gpt-oss-120b',
          choices: [{ message: { content: '{"insights":[]}' } }],
        }),
      };
    });

    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        body: { systemPrompt: 'System prompt text', userPrompt: 'User prompt text' },
      },
      res
    );
    expect(res.statusCode).toBe(200);
    const json = JSON.parse(res.body);
    expect(json.ok).toBe(true);
    expect(json.model).toBe('openai/gpt-oss-120b');
    expect(res.body).not.toContain('gsk_super_secret_token_999');
  });

  it('distinguishes invalid keys, rate limits, network errors, and success in testGroqConnection & PrivacyModal', async () => {
    // 401 invalid key
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: 'GROQ_INVALID_KEY', message: 'Invalid API Key' }),
    }));
    const r401 = await testGroqConnection();
    expect(r401.ok).toBe(false);
    expect(r401.message).toContain('Invalid Groq API key');

    // 429 rate limit
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: 'GROQ_RATE_LIMIT', message: 'Too many requests' }),
    }));
    const r429 = await testGroqConnection();
    expect(r429.ok).toBe(false);
    expect(r429.message).toContain('rate limit');

    // Network failure
    globalThis.fetch = vi.fn(async () => {
      throw new Error('Failed to fetch');
    });
    const rNet = await testGroqConnection();
    expect(rNet.ok).toBe(false);
    expect(rNet.message).toContain('Network error');

    // PrivacyModal diagnostic check button
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        model: 'openai/gpt-oss-120b',
        content: '{"status":"ok"}',
      }),
    }));

    render(
      <MemoryRouter>
        <PrivacyModal open onClose={vi.fn()} />
      </MemoryRouter>
    );

    const testBtn = screen.getByRole('button', { name: /Check Connection/i });
    fireEvent.click(testBtn);
    await waitFor(() => {
      expect(
        screen.getByText(/Connected to Groq successfully \(model: openai\/gpt-oss-120b\)/i)
      ).toBeInTheDocument();
    });
  });

  it('keeps Personal and Group Groq prompts separate, enforces PRIVACY RULE, and sends zero message text', async () => {
    const pConv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const pStats = computeConversationAnalytics(pConv);
    const gConv = parseWhatsAppChat(DEMO_GROUP_CHAT);
    const gStats = computeConversationAnalytics(gConv);

    const pCtx = extractAIConversationContext(pConv, pStats, { anonymize: true });
    const gCtx = extractAIConversationContext(gConv, gStats, { anonymize: true });
    expect(pCtx.snippets).toBeUndefined();
    expect(pCtx.validMessageLookup).toBeUndefined();

    const pPrompts = buildPersonalGroqPrompts(pCtx, pStats, 'medium');
    const gPrompts = buildGroupGroqPrompts(gCtx, gStats, 'medium');
    expect(pPrompts.systemPrompt).toContain('PRIVACY RULE: You are strictly prohibited from reproducing');
    expect(gPrompts.systemPrompt).toContain('PRIVACY RULE: You are strictly prohibited from reproducing');
    expect(pPrompts.batch1UserPrompt).toContain('"mode":"personal"');
    expect(gPrompts.batch1UserPrompt).toContain('"mode":"group"');
    // Verify original chat text does not leak into AI prompts
    expect(pPrompts.batch1UserPrompt).not.toContain('debating whether cereal is soup');
    expect(gPrompts.batch1UserPrompt).not.toContain('performance art');

    const parsed = parseAndValidateGroqBatch(
      '```json\n{"insights":[{"cardId":"personal-13","headline":"Steady Listener","interpretation":"Always shows up."}]}\n```'
    );
    expect(parsed.insights[0].cardId).toBe('personal-13');

    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({ error: 'GROQ_NOT_CONFIGURED', message: 'GROQ_API_KEY is not configured.' }),
    }));

    const fallback = await runGroqAnalysis({
      conversation: pConv,
      analytics: pStats,
      aiConsentGranted: true,
    });
    expect(fallback.usedFallback).toBe(true);
    expect(fallback.warnings[0]).toContain(AI_UNAVAILABLE_NOTICE);

    // Mock Groq attempting to leak a quote/message fragment — contentGuard must block & sanitize it
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        model: 'openai/gpt-oss-120b',
        content: JSON.stringify({
          insights: [
            {
              cardId: 'personal-13',
              headline: 'Person A is the steady anchor',
              interpretation: 'Person A consistently provides supportive check-ins.',
              highlightedParticipant: 'Person A',
              confidence: 0.85,
            },
            {
              cardId: 'personal-15',
              headline: 'Playful Banter',
              interpretation: 'Person B joked "debating whether cereal is soup" late at night.',
              highlightedParticipant: 'Person B',
              confidence: 0.75,
            },
          ],
        }),
      }),
    }));

    const verified = await runGroqAnalysis({
      conversation: pConv,
      analytics: pStats,
      aiConsentGranted: true,
    });
    expect(verified.insightsByCardId['personal-13'].headline).toContain('Maya');
    expect(verified.insightsByCardId['personal-15'].interpretation).not.toContain('cereal is soup');
  });

  it('configures vercel.json so /api/* routes are excluded from SPA fallback rewrites', () => {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')
    );
    expect(vercelConfig.rewrites).toEqual([
      { source: '/((?!api/).*)', destination: '/index.html' },
    ]);
  });
});
