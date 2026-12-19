import { ZodError } from 'zod';

export default function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.issues.map(({ path, message }) => ({ path, message }))
    });
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request' });
  }

  const status = Number.isInteger(error.status) ? error.status : 500;
  const message = status >= 500 ? 'Internal server error' : error.message;

  return res.status(status).json({ error: message });
}
