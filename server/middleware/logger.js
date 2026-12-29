// Sprint 4 (Node and Express): request logging middleware. One line per request
// with a correlation id, the status and the wall clock duration.
const { randomUUID } = require('node:crypto');

function requestLogger(options = {}) {
  const sink = options.sink || console;
  const level = options.level || 'info';

  return function logRequest(req, res, next) {
    const startedAt = process.hrtime.bigint();
    req.requestId = req.headers['x-request-id'] || randomUUID();

    res.setHeader('x-request-id', req.requestId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      res.locals.durationMs = durationMs;
      const line = `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(2)}ms id=${req.requestId}`;
      if (level !== 'silent') sink[level] ? sink[level](line) : sink.log(line);
    });

    next();
  };
}

module.exports = { requestLogger };
