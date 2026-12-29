// Sprint 4 (Node and Express): payload validation middleware. It rejects a body
// that is not JSON, then checks required fields and field types, returning every
// problem at once so the dashboard can show them together.
const { ApiError } = require('./errorHandler');

function requireJsonBody(requiredFields = [], options = {}) {
  const allowedFields = options.allowedFields || null;

  return function validate(req, res, next) {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return next(
        ApiError.badRequest('Request body must be sent as application/json', {
          receivedContentType: contentType || null,
        })
      );
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return next(ApiError.badRequest('Request body must be a JSON object'));
    }

    const problems = [];
    for (const field of requiredFields) {
      const value = body[field];
      if (value === undefined || value === null || value === '') {
        problems.push({ field, problem: 'is required' });
      }
    }

    if (options.enum) {
      for (const [field, allowed] of Object.entries(options.enum)) {
        if (body[field] !== undefined && !allowed.includes(body[field])) {
          problems.push({ field, problem: `must be one of ${allowed.join(', ')}` });
        }
      }
    }

    if (allowedFields) {
      const extra = Object.keys(body).filter((key) => !allowedFields.includes(key));
      if (extra.length > 0) {
        problems.push({ field: extra.join(', '), problem: 'is not an accepted field' });
      }
    }

    if (problems.length > 0) {
      return next(ApiError.badRequest('Request body failed validation', problems));
    }

    return next();
  };
}

module.exports = { requireJsonBody };
