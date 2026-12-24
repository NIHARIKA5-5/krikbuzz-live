export class HttpError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    return res.status(409).json({
      error: `Duplicate ${field} already exists.`,
    });
  }

  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      error: err.message,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid identifier for ${err.path}.`,
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[Error]', err);
  }

  return res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : err.message || 'Request failed.',
  });
}
