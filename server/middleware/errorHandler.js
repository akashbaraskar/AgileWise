const { env } = require('../config/env');
const { sendError } = require('../utils/apiResponse');

/**
 * Handles unknown routes with a standardized 404 JSON error.
 */
function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: 'ROUTE_NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error handler converting Mongoose, JWT, and AppErrors into uniform JSON.
 */
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details || [];

  // Mongoose duplicate key error (E11000)
  if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length > 0
      ? `A record with this ${fields.join(', ')} already exists`
      : 'Duplicate resource conflict';
    details = fields.map((field) => ({ field, message: 'Must be unique' }));
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Database validation failed';
    details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Mongoose invalid ObjectId cast
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_IDENTIFIER';
    message = `Invalid ${err.path || 'identifier'} format`;
  }

  // JWT verification errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'UNAUTHORIZED';
    message = err.name === 'TokenExpiredError' ? 'Authentication token has expired' : 'Invalid authentication token';
  }

  // Log unexpected 500 errors cleanly without exposing JWTs or credentials
  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    console.error('[SERVER_ERROR]', JSON.stringify({
      ts: new Date().toISOString(),
      code,
      statusCode,
      message: err.message,
    }));
  }

  // Suppress internal server error details in production
  if (statusCode === 500 && env.nodeEnv === 'production') {
    message = 'Internal server error';
    details = [];
  }

  return sendError(res, { statusCode, code, message, details });
}

module.exports = { notFoundHandler, errorHandler };
