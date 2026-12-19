import { Router } from 'express';
import eventController from '../controllers/eventController.js';
import validate from '../middleware/validate.js';
import { eventIdParamsSchema, eventQuerySchema, replayBodySchema, slugParamsSchema } from '../validation/schemas.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/bins/:slug/stats',
  validate(slugParamsSchema, 'params'),
  asyncHandler(eventController.stats)
);
router.get(
  '/bins/:slug/events',
  validate(slugParamsSchema, 'params'),
  validate(eventQuerySchema, 'query'),
  asyncHandler(eventController.listForBin)
);
router.post(
  '/events/:id/replay',
  validate(eventIdParamsSchema, 'params'),
  validate(replayBodySchema),
  asyncHandler(eventController.replay)
);

export default router;
