import { GroqHealthSchema, GroqProxySuccessSchema } from './groqSchemas';

const GROQ_PROXY_ENDPOINT = '/api/groq';
const DEFAULT_CLIENT_TIMEOUT_MS = 38000;

function formatHttpErrorMessage(status, json, fallbackPrefix) {
  const serverMsg = typeof json?.message === 'string' ? json.message.trim() : '';
  const code = json?.error || '';

  if (status === 503 && code === 'GROQ_NOT_CONFIGURED') {
    return serverMsg || 'GROQ_API_KEY is not configured on the server.';
  }
  if (status === 401 || code === 'GROQ_INVALID_KEY') {
    return `Invalid Groq API key (HTTP 401). ${serverMsg || 'Verify GROQ_API_KEY.'}`;
  }
  if (status === 403 || code === 'GROQ_FORBIDDEN') {
    return `Permission denied by Groq (HTTP 403). ${serverMsg}`;
  }
  if (status === 404 || code === 'GROQ_MODEL_NOT_FOUND') {
    return `Unavailable Groq model or endpoint (HTTP 404). ${serverMsg}`;
  }
  if (status === 429 || code === 'GROQ_RATE_LIMIT') {
    return `Groq rate limit exceeded (HTTP 429). ${serverMsg || 'Please retry shortly.'}`;
  }
  if (status === 400) {
    return `Invalid request (HTTP 400). ${serverMsg}`;
  }
  return serverMsg || `${fallbackPrefix} (HTTP ${status}).`;
}

export async function getGroqServerStatus() {
  try {
    const res = await fetch(GROQ_PROXY_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, configured: false, hasKey: false, hasModel: false, model: null };
    }
    const json = await res.json();
    return GroqHealthSchema.parse(json);
  } catch {
    return { ok: false, configured: false, hasKey: false, hasModel: false, model: null };
  }
}

export async function testGroqConnection() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(GROQ_PROXY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ action: 'health' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        code: json?.error || `HTTP_${res.status}`,
        message: formatHttpErrorMessage(res.status, json, 'Groq connection check failed'),
      };
    }
    const validated = GroqProxySuccessSchema.safeParse(json);
    if (!validated.success || !validated.data.content.trim()) {
      return {
        ok: false,
        status: res.status,
        code: 'INVALID_RESPONSE',
        message: 'Unexpected or empty response format from /api/groq.',
      };
    }
    return {
      ok: true,
      status: 200,
      model: validated.data.model,
      message: `Connected to Groq successfully (model: ${validated.data.model}).`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      code: err?.name === 'AbortError' ? 'GROQ_TIMEOUT' : 'NETWORK_ERROR',
      message:
        err?.name === 'AbortError'
          ? 'Groq connection test timed out.'
          : 'Network error: could not reach /api/groq.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function requestGroqCompletion({
  systemPrompt,
  userPrompt,
  timeoutMs = DEFAULT_CLIENT_TIMEOUT_MS,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(GROQ_PROXY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ systemPrompt, userPrompt }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(formatHttpErrorMessage(res.status, json, 'Groq proxy failed'));
      err.code = json?.error || `HTTP_${res.status}`;
      err.status = res.status;
      throw err;
    }

    return GroqProxySuccessSchema.parse(json);
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('Groq request timed out.');
      timeoutErr.code = 'GROQ_TIMEOUT';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
