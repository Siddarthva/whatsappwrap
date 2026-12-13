const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const MAX_PAYLOAD_BYTES = 120 * 1024;
const REQUEST_TIMEOUT_MS = 35000;

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sanitizeMessage(msg, apiKey) {
  let clean = String(msg || 'Unexpected AI service error.');
  if (apiKey && apiKey.length > 4) {
    clean = clean.split(apiKey).join('[REDACTED]');
  }
  return clean.slice(0, 240);
}

async function readRequestBody(req) {
  if (req.body && typeof req.body === 'object') {
    const serialized = JSON.stringify(req.body);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
      throw Object.assign(new Error('Request payload exceeds 120 KB limit.'), { statusCode: 413 });
    }
    return req.body;
  }

  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > MAX_PAYLOAD_BYTES) {
      throw Object.assign(new Error('Request payload exceeds 120 KB limit.'), { statusCode: 413 });
    }
    return JSON.parse(req.body || '{}');
  }

  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_PAYLOAD_BYTES) {
      throw Object.assign(new Error('Request payload exceeds 120 KB limit.'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function validateAnalysisPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object.';
  }
  if (body.action === 'health') {
    return null;
  }
  if (typeof body.systemPrompt !== 'string' || body.systemPrompt.trim().length < 10) {
    return 'Missing or invalid systemPrompt.';
  }
  if (body.systemPrompt.length > 8000) {
    return 'systemPrompt exceeds maximum length.';
  }
  if (typeof body.userPrompt !== 'string' || body.userPrompt.trim().length < 10) {
    return 'Missing or invalid userPrompt.';
  }
  if (body.userPrompt.length > 100000) {
    return 'userPrompt exceeds maximum length.';
  }
  return null;
}

export default async function handler(req, res) {
  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  const model = (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim() || DEFAULT_GROQ_MODEL;

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.end();
  }

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      ok: Boolean(apiKey),
      configured: Boolean(apiKey),
      hasKey: Boolean(apiKey),
      hasModel: Boolean(model),
      model,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return sendJson(res, 405, {
      error: 'METHOD_NOT_ALLOWED',
      message: 'Only GET, POST, and OPTIONS requests are supported.',
    });
  }

  let body;
  try {
    body = await readRequestBody(req);
  } catch (err) {
    const status = err?.statusCode === 413 ? 413 : 400;
    return sendJson(res, status, {
      error: status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON',
      message: sanitizeMessage(err?.message || 'Malformed JSON request.', apiKey),
    });
  }

  const validationError = validateAnalysisPayload(body);
  if (validationError) {
    return sendJson(res, 400, {
      error: 'VALIDATION_ERROR',
      message: validationError,
    });
  }

  if (!apiKey) {
    return sendJson(res, 503, {
      error: 'GROQ_NOT_CONFIGURED',
      message: 'GROQ_API_KEY is not configured on the server.',
    });
  }

  const isHealthProbe = body.action === 'health';
  const systemPrompt = isHealthProbe
    ? 'Respond only with valid JSON: {"status":"ok"}'
    : body.systemPrompt;
  const userPrompt = isHealthProbe ? 'Respond with JSON status ok.' : body.userPrompt;

  const controller = new AbortController();
  const timeoutMs = isHealthProbe ? 12000 : REQUEST_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const upstream = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: isHealthProbe ? 0 : 0.45,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!upstream.ok) {
      const errBody = await upstream.json().catch(() => ({}));
      const upstreamMessage = sanitizeMessage(errBody?.error?.message || '', apiKey);

      if (upstream.status === 401) {
        return sendJson(res, 401, {
          error: 'GROQ_INVALID_KEY',
          message: upstreamMessage || 'Invalid Groq API key. Verify GROQ_API_KEY.',
        });
      }
      if (upstream.status === 403) {
        return sendJson(res, 403, {
          error: 'GROQ_FORBIDDEN',
          message: upstreamMessage || 'Groq permission or access issue for this key/model.',
        });
      }
      if (upstream.status === 404 || errBody?.error?.code === 'model_not_found') {
        return sendJson(res, 404, {
          error: 'GROQ_MODEL_NOT_FOUND',
          message: upstreamMessage || `Model "${model}" is unavailable on Groq.`,
        });
      }
      if (upstream.status === 400) {
        return sendJson(res, 400, {
          error: 'GROQ_BAD_REQUEST',
          message: upstreamMessage || 'Groq rejected the request payload or model.',
        });
      }
      if (upstream.status === 429) {
        return sendJson(res, 429, {
          error: 'GROQ_RATE_LIMIT',
          message: upstreamMessage || 'Groq rate limit reached. Please retry in a moment.',
        });
      }
      return sendJson(res, 503, {
        error: 'GROQ_UNAVAILABLE',
        message: upstreamMessage || `Groq service unavailable (HTTP ${upstream.status}).`,
      });
    }

    const data = await upstream.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return sendJson(res, 500, {
        error: 'GROQ_EMPTY_RESPONSE',
        message: 'Groq returned an empty response payload.',
      });
    }

    return sendJson(res, 200, {
      ok: true,
      model: data.model || model,
      content,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      return sendJson(res, 503, {
        error: 'GROQ_TIMEOUT',
        message: 'Groq request timed out.',
      });
    }
    return sendJson(res, 503, {
      error: 'GROQ_NETWORK_ERROR',
      message: sanitizeMessage(err?.message || 'Could not reach Groq API.', apiKey),
    });
  } finally {
    clearTimeout(timer);
  }
}
