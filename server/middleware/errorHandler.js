// Sprint 4 (Node and Express): a single error funnel. Every route throws or calls
// next(err) with an ApiError, and this middleware is the only place that turns an
// error into a response, so no stack trace reaches the client.
class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, details);
  }

  static notFound(message, details) {
    return new ApiError(404, message, details);
  }

  static conflict(message, details) {
    return new ApiError(409, message, details);
  }
}

function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`No route matches ${req.method} ${req.originalUrl}`));
}

function errorHandler(logger = console) {
  return function handle(err, req, res, next) {
    if (res.headersSent) {
      return next(err);
    }

    const status = err.status && Number.isInteger(err.status) ? err.status : 500;
    const isServerError = status >= 500;

    if (isServerError) {
      logger.error(
        `${new Date().toISOString()} ${req.method} ${req.originalUrl} failed: ${err.stack || err.message}`
      );
    }

    const body = {
      error: {
        message: isServerError ? 'Internal server error' : err.message,
        status,
        requestId: req.requestId || null,
      },
    };

    if (err.details) body.error.details = err.details;

    res.status(status).json(body);
  };
}

module.exports = { ApiError, errorHandler, notFoundHandler };
