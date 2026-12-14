/**
 * Sends a standardized success response matching the AgileWise API contract.
 */
function sendSuccess(res, { statusCode = 200, message = 'Success', data = null, meta = undefined } = {}) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

/**
 * Sends a standardized error response matching the AgileWise API contract.
 */
function sendError(res, { statusCode = 500, code = 'INTERNAL_ERROR', message = 'Internal server error', details = [] } = {}) {
  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details,
    },
  });
}

module.exports = { sendSuccess, sendError };
