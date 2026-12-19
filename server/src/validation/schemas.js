import { z } from 'zod';

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const createBinSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: slugSchema.optional()
});

export const slugParamsSchema = z.object({
  slug: slugSchema
});

export const eventQuerySchema = z.object({
  method: z.string().trim().min(1).max(20).transform((method) => method.toUpperCase()).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const eventIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid event id')
});

export const replayBodySchema = z.object({
  targetUrl: z.string().url().max(2048).refine((value) => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  }, 'targetUrl must be an HTTP(S) URL without credentials')
});
