import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../../src/app.js';
import Bin from '../../src/models/Bin.js';
import WebhookEvent from '../../src/models/WebhookEvent.js';

let mongo;

async function createBin(name = 'Integration bin') {
  const response = await request(app)
    .post('/api/bins')
    .send({ name })
    .expect(201);
  return response.body.bin;
}

describe('webhook API integration', () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await Promise.all([Bin.init(), WebhookEvent.init()]);
  }, 180_000);

  beforeEach(async () => {
    await Promise.all([Bin.deleteMany({}), WebhookEvent.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) {
      await mongo.stop();
    }
  });

  it('creates a bin', async () => {
    const response = await request(app)
      .post('/api/bins')
      .send({ name: 'Checkout notifications' })
      .expect(201);

    expect(response.body.bin).toMatchObject({
      name: 'Checkout notifications',
      slug: 'checkout-notifications'
    });
    expect(response.body.bin._id).toBeTruthy();
  });

  it('captures and persists an incoming webhook', async () => {
    const bin = await createBin();
    const payload = { orderId: 'order-42', state: 'paid' };

    const response = await request(app)
      .post(`/hook/${bin.slug}`)
      .set('x-test-source', 'integration')
      .send(payload)
      .expect(202);

    const event = await WebhookEvent.findById(response.body.eventId);
    expect(event).not.toBeNull();
    expect(event.binId.toString()).toBe(bin._id);
    expect(event.method).toBe('POST');
    expect(event.headers['x-test-source']).toBe('integration');
    expect(event.body).toEqual(payload);
  });

  it('rejects a replay URL resolving to a private address with 400', async () => {
    const bin = await createBin();
    const captured = await request(app)
      .post(`/hook/${bin.slug}`)
      .send({ event: 'replay-test' })
      .expect(202);

    const response = await request(app)
      .post(`/api/events/${captured.body.eventId}/replay`)
      .send({ targetUrl: 'http://127.0.0.1:8080/receive' })
      .expect(400);

    expect(response.body.replay.success).toBe(false);
    expect(response.body.replay.failureStatus).toBe(400);
  });

  it('returns 404 for an unknown bin slug', async () => {
    const response = await request(app)
      .get('/api/bins/missing-bin/events')
      .expect(404);

    expect(response.body.error).toBe('Bin not found');
  });

  it('returns empty totals and no average latency for an empty bin', async () => {
    const bin = await createBin();

    const response = await request(app)
      .get(`/api/bins/${bin.slug}/stats`)
      .expect(200);

    expect(response.body.stats).toEqual({
      totalEvents: 0,
      methodBreakdown: [],
      averageReplayLatencyMs: null
    });
  });

  it('aggregates method counts and average replay latency', async () => {
    const bin = await createBin();
    await request(app).post(`/hook/${bin.slug}`).send({ event: 1 }).expect(202);
    await request(app).get(`/hook/${bin.slug}`).expect(202);

    const events = await WebhookEvent.find({ binId: bin._id }).sort({ method: 1 });
    await Promise.all(events.map((event, index) => WebhookEvent.updateOne(
      { _id: event._id },
      { $set: { replayHistory: [{ durationMs: index === 0 ? 10 : 30 }] } }
    )));

    const response = await request(app)
      .get(`/api/bins/${bin.slug}/stats`)
      .expect(200);

    expect(response.body.stats).toEqual({
      totalEvents: 2,
      methodBreakdown: [
        { method: 'GET', count: 1 },
        { method: 'POST', count: 1 }
      ],
      averageReplayLatencyMs: 20
    });
  });
});
