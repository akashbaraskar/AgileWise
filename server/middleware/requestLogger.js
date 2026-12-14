const { env } = require('../config/env');

/**
 * Production-safe structured request logger.
 * Excludes authorization headers, cookies, tokens, passwords, and query secrets.
 */
function requestLogger(req, res, next) {
  if (env.nodeEnv === 'test') {
    return next();
  }

  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const entry = {
      ts: new Date().toISOString(),
      method: req.method,
      path: req.baseUrl ? `${req.baseUrl}${req.path}` : req.path,
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
      userId: req.user?._id ? String(req.user._id) : null,
    };
    if (res.statusCode >= 500) {
      console.error('[HTTP_ERROR]', JSON.stringify(entry));
    } else if (res.statusCode >= 400) {
      console.warn('[HTTP_WARN]', JSON.stringify(entry));
    } else {
      console.log('[HTTP]', JSON.stringify(entry));
    }
  });

  return next();
}

module.exports = { requestLogger };
