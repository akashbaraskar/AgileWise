const AppError = require('../utils/AppError');

/**
 * Strips MongoDB query-operator keys ($-prefixed or containing dots) from user inputs.
 */
function stripMongoOperators(value) {
  if (Array.isArray(value)) {
    return value.map(stripMongoOperators);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      clean[k] = stripMongoOperators(v);
    }
    return clean;
  }
  return value;
}

/**
 * Validates req.body, req.params, and/or req.query using Zod schemas.
 * Supports both `{ params, query, body }` maps and `z.object({ params, query, body })`.
 */
function validateRequest(schemas) {
  const schemaMap =
    schemas && typeof schemas.safeParse === 'function' && schemas.shape
      ? schemas.shape
      : schemas || {};

  return function requestValidator(req, _res, next) {
    const details = [];

    for (const part of ['params', 'query', 'body']) {
      const schema = schemaMap[part];
      if (!schema) continue;

      const sanitizedInput = stripMongoOperators(req[part]);
      const parsed = schema.safeParse(sanitizedInput);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({
            location: part,
            field: issue.path.join('.') || part,
            message: issue.message,
          });
        }
      } else if (part === 'query') {
        for (const key of Object.keys(req.query || {})) {
          delete req.query[key];
        }
        Object.assign(req.query, parsed.data);
      } else {
        req[part] = parsed.data;
      }
    }

    if (details.length > 0) {
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
    }

    return next();
  };
}

module.exports = validateRequest;
