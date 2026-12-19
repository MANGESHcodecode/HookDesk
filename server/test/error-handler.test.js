import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import errorHandler from '../src/middleware/errorHandler.js';

const app = express();
app.use(express.json());
app.post('/test', (req, res) => res.json({ ok: true }));
app.use(errorHandler);

const server = app.listen(0);
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}`;

after(() => new Promise((resolve) => server.close(resolve)));

test('global error handler returns a client error for malformed JSON', async () => {
  const response = await fetch(`${baseUrl}/test`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"broken":'
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'Malformed JSON request');
});
