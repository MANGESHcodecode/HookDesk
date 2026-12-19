import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWebhookService } from '../src/services/webhookService.js';

test('webhook service records method, headers and parsed JSON body', async () => {
  let stored;
  const bin = { _id: 'bin-id' };
  const service = createWebhookService({
    BinModel: { findOne: async () => bin },
    EventModel: {
      create: async (event) => {
        stored = event;
        return { _id: 'event-id' };
      }
    }
  });

  const event = await service.capture('my-bin', {
    method: 'post',
    headers: { 'content-type': 'application/json' },
    body: Buffer.from('{"ok":true}')
  });

  assert.equal(event._id, 'event-id');
  assert.equal(stored.binId, 'bin-id');
  assert.equal(stored.method, 'POST');
  assert.deepEqual(stored.body, { ok: true });
});

test('webhook service preserves binary request bodies as base64', async () => {
  let stored;
  const service = createWebhookService({
    BinModel: { findOne: async () => ({ _id: 'bin-id' }) },
    EventModel: { create: async (event) => (stored = event) }
  });

  await service.capture('my-bin', {
    method: 'put',
    headers: { 'content-type': 'application/octet-stream' },
    body: Buffer.from([0, 255])
  });

  assert.deepEqual(stored.body, { encoding: 'base64', data: 'AP8=' });
});

test('webhook service rejects unknown bin slugs', async () => {
  const service = createWebhookService({
    BinModel: { findOne: async () => null },
    EventModel: { create: async () => assert.fail('must not save event') }
  });

  await assert.rejects(service.capture('missing', { method: 'GET', headers: {}, body: Buffer.alloc(0) }), {
    status: 404,
    message: 'Bin not found'
  });
});
