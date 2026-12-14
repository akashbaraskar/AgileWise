const { env } = require('../../config/env');
const {
  createGeminiClient,
  getConfiguredGeminiModel,
  getGeminiAdapterForTests,
  normalizeProviderError,
} = require('../../config/gemini');

const RETRYABLE_ERROR_CODES = new Set([
  'AI_PROVIDER_RATE_LIMIT',
  'AI_NETWORK_ERROR',
  'AI_TIMEOUT',
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function invokeGeminiOnce({
  ai,
  modelName,
  systemInstruction,
  prompt,
  responseSchema,
  temperature,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.geminiTimeoutMs);

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
        temperature,
        abortSignal: controller.signal,
      },
    });

    const usage = response?.usageMetadata || {};
    return {
      rawText: response?.text || '',
      modelName,
      tokenUsage: {
        promptTokens: Number(usage.promptTokenCount) || 0,
        outputTokens: Number(usage.candidatesTokenCount) || 0,
        totalTokens: Number(usage.totalTokenCount) || 0,
      },
    };
  } catch (err) {
    throw normalizeProviderError(err, modelName);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Invokes Google Gemini API strictly on the server with structured JSON schema,
 * timeout protection, bounded retries for transient errors, safe error normalization,
 * and test-adapter support.
 */
async function generateStructuredJson({
  stage,
  systemInstruction,
  prompt,
  responseSchema,
  temperature = 0.2,
  testContext = {},
}) {
  const modelName = getConfiguredGeminiModel();
  const testAdapter = getGeminiAdapterForTests();

  if (typeof testAdapter === 'function') {
    try {
      const mockResult = await testAdapter({
        stage,
        modelName,
        systemInstruction,
        prompt,
        responseSchema,
        ...testContext,
      });
      return {
        rawText: mockResult?.text ?? '',
        modelName: mockResult?.modelName || modelName,
        tokenUsage: mockResult?.tokenUsage || {
          promptTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
        },
      };
    } catch (err) {
      throw normalizeProviderError(err, modelName);
    }
  }

  const ai = createGeminiClient();
  const maxRetries = env.nodeEnv === 'test' ? 0 : 2;
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await invokeGeminiOnce({
        ai,
        modelName,
        systemInstruction,
        prompt,
        responseSchema,
        temperature,
      });
    } catch (err) {
      lastError = err;
      if (!RETRYABLE_ERROR_CODES.has(err.code) || attempt === maxRetries) {
        throw err;
      }
      await sleep(750 * (attempt + 1));
    }
  }

  throw lastError;
}

module.exports = {
  generateStructuredJson,
};
