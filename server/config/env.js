const path = require('path');
const dotenv = require('dotenv');
const AppError = require('../utils/AppError');

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });
}

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'agilewise-test-jwt-secret' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin:
    process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS) || 30000,
};

/**
 * Validates that core database and auth environment variables are present before booting.
 */
function validateEnv() {
  const missing = [];
  if (!env.mongoUri) missing.push('MONGO_URI');
  if (!env.jwtSecret) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (
    env.nodeEnv !== 'test' &&
    (!env.geminiApiKey || env.geminiApiKey.startsWith('replace_with_'))
  ) {
    console.warn(
      'Warning: GEMINI_API_KEY is not configured. AI Requirement Analysis endpoints will return 503 until set.'
    );
  }
}

/**
 * Validates that Gemini API credentials and model are configured before invoking AI calls.
 */
function validateGeminiConfig() {
  if (!env.geminiApiKey || env.geminiApiKey.startsWith('replace_with_')) {
    throw new AppError(
      'Google Gemini API is not configured on the server',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  if (!env.geminiModel) {
    throw new AppError(
      'Gemini model configuration is missing',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
}

module.exports = { env, validateEnv, validateGeminiConfig };
