import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBinService } from '../src/services/binService.js';

test('bin service generates a URL-safe slug from the bin name', async () => {
  let inserted;
  const service = createBinService({
    create: async (data) => {
      inserted = data;
      return data;
    }
  });

  await service.create({ name: 'My Café Hooks' });

  assert.deepEqual(inserted, { name: 'My Café Hooks', slug: 'my-cafe-hooks' });
});

test('bin service maps duplicate slugs to a conflict', async () => {
  const service = createBinService({
    create: async () => {
      const error = new Error('duplicate');
      error.code = 11000;
      throw error;
    }
  });

  await assert.rejects(service.create({ name: 'Hooks', slug: 'hooks' }), {
    status: 409,
    message: 'A bin with this slug already exists'
  });
});
