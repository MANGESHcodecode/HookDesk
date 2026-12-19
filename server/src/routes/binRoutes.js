import { Router } from 'express';
import binController from '../controllers/binController.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';
import { createBinSchema } from '../validation/schemas.js';

const router = Router();

router.post('/', validate(createBinSchema), asyncHandler(binController.create));
router.get('/', asyncHandler(binController.list));

export default router;
