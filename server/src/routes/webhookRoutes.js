import { Router } from 'express';
import webhookController from '../controllers/webhookController.js';
import validate from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { slugParamsSchema } from '../validation/schemas.js';

const router = Router();

router.all('/:slug', validate(slugParamsSchema, 'params'), asyncHandler(webhookController.capture));

export default router;
