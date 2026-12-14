const { GoogleGenAI, Type } = require('@google/genai');
const { env, validateGeminiConfig } = require('./env');
const AppError = require('../utils/AppError');

let customAdapterForTests = null;

/**
 * Allows automated tests to inject a deterministic Gemini response adapter without calling live APIs.
 * @param {Function|null} adapterFn
 */
function setGeminiAdapterForTests(adapterFn) {
  customAdapterForTests = adapterFn;
}

function getGeminiAdapterForTests() {
  return customAdapterForTests;
}

function getConfiguredGeminiModel() {
  return env.geminiModel || 'gemini-2.5-flash';
}

function createGeminiClient() {
  validateGeminiConfig();
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

function extractSafeProviderMessage(err) {
  const raw = String(err?.message || '').trim();
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      return String(parsed.error.message).slice(0, 300);
    }
  } catch {
    // Plain text provider error
  }
  return raw.slice(0, 300);
}

function normalizeProviderError(err, modelName) {
  if (err instanceof AppError) return err;

  if (
    err?.name === 'AbortError' ||
    err?.cause?.name === 'AbortError' ||
    /timeout|aborted/i.test(err?.message || '')
  ) {
    return new AppError(
      'AI generation request timed out. Please retry.',
      504,
      'AI_TIMEOUT'
    );
  }

  const status = err?.status || err?.statusCode;
  const providerMessage = extractSafeProviderMessage(err);
  const errorCode = String(err?.cause?.code || err?.code || '');

  if (status === 429) {
    return new AppError(
      'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
      429,
      'AI_PROVIDER_RATE_LIMIT'
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      'Gemini API authentication failed. Verify GEMINI_API_KEY configuration on the server.',
      502,
      'AI_AUTH_ERROR'
    );
  }

  if (status === 404) {
    return new AppError(
      `Configured Gemini model "${modelName}" is unavailable or not found.${providerMessage ? ` (${providerMessage})` : ''}`,
      502,
      'AI_MODEL_NOT_FOUND'
    );
  }

  if (status === 400) {
    return new AppError(
      `Gemini API rejected the generation request.${providerMessage ? ` (${providerMessage})` : ''}`,
      502,
      'AI_INVALID_REQUEST'
    );
  }

  if (
    /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT|UND_ERR_SOCKET|fetch failed|network/i.test(
      `${err?.message || ''} ${errorCode}`
    )
  ) {
    return new AppError(
      'Unable to reach Google Gemini API from the server. Check network connectivity and retry.',
      503,
      'AI_NETWORK_ERROR'
    );
  }

  return new AppError(
    `AI provider error occurred.${providerMessage ? ` (${providerMessage})` : ''}`,
    502,
    'AI_PROVIDER_ERROR'
  );
}

module.exports = {
  Type,
  createGeminiClient,
  getConfiguredGeminiModel,
  setGeminiAdapterForTests,
  getGeminiAdapterForTests,
  normalizeProviderError,
};
