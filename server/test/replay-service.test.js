import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPublicAddress, createReplayService } from '../src/services/replayService.js';
import { replayBodySchema } from '../src/validation/schemas.js';

test('replay target validation accepts HTTP(S) URLs and rejects unsupported schemes or credentials', () => {
  assert.equal(replayBodySchema.safeParse({ targetUrl: 'https://example.com/hook' }).success, true);
  assert.equal(replayBodySchema.safeParse({ targetUrl: 'file:///etc/passwd' }).success, false);
  assert.equal(replayBodySchema.safeParse({ targetUrl: 'http://user:pass@example.com' }).success, false);
});

test('public address validation blocks private and reserved destinations', () => {
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('127.0.0.1'), false);
  assert.equal(isPublicAddress('169.254.169.254'), false);
  assert.equal(isPublicAddress('::1'), false);
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
});

test('replay records successful outcomes in event history', async () => {
  const event = {
    headers: { 'content-type': 'application/json' },
    method: 'POST',
    body: { ok: true },
    replayHistory: []
  };
  let update;
  const service = createReplayService({
    EventModel: {
      findById: async () => event,
      updateOne: async (filter, updateDoc) => {
        update = { filter, updateDoc };
        return { matchedCount: 1 };
      }
    },
    resolveAddress: async () => ({ address: '8.8.8.8', family: 4 }),
    forward: async () => ({ statusCode: 204, success: true })
  });

  const result = await service.replay('event-id', 'https://example.com/hook');

  assert.equal(result.success, true);
  assert.equal(result.statusCode, 204);
  assert.deepEqual(update.filter, { _id: 'event-id' });
  assert.deepEqual(update.updateDoc.$push.replayHistory, {
    $each: [result],
    $slice: -50
  });
});

test('replay records failures rather than losing unsuccessful attempts', async () => {
  const event = {
    headers: {},
    method: 'POST',
    body: null,
    replayHistory: []
  };
  let savedUpdate;
  const service = createReplayService({
    EventModel: {
      findById: async () => event,
      updateOne: async (_filter, updateDoc) => {
        savedUpdate = updateDoc;
        return { matchedCount: 1 };
      }
    },
    resolveAddress: async () => {
      const error = new Error('Replay target resolves to a non-public address');
      error.status = 400;
      throw error;
    },
    forward: async () => assert.fail('unsafe target must not be forwarded')
  });

  const result = await service.replay('event-id', 'http://127.0.0.1/hook');

  assert.equal(result.success, false);
  assert.equal(result.failureStatus, 400);
  assert.match(result.error, /non-public/);
  assert.deepEqual(savedUpdate.$push.replayHistory.$each, [result]);
});

test('replay has an absolute timeout even when DNS resolution stalls', async () => {
  let savedUpdate;
  const service = createReplayService({
    EventModel: {
      findById: async () => ({ method: 'POST', headers: {}, body: null }),
      updateOne: async (_filter, updateDoc) => {
        savedUpdate = updateDoc;
        return { matchedCount: 1 };
      }
    },
    resolveAddress: () => new Promise(() => {}),
    timeoutMs: 10
  });

  const result = await service.replay('event-id', 'https://example.com/hook');

  assert.equal(result.failureStatus, 504);
  assert.match(result.error, /timed out/);
  assert.deepEqual(savedUpdate.$push.replayHistory.$each, [result]);
});
