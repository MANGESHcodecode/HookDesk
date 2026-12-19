import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import errorHandler from '../src/middleware/errorHandler.js';
import validate from '../src/middleware/validate.js';
import { eventQuerySchema } from '../src/validation/schemas.js';

const app = express();
app.get('/', validate(eventQuerySchema, 'query'), (req, res) => {
  res.json(req.validated.query);
});
app.use(errorHandler);

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}`;

after(() => new Promise((resolve) => server.close(resolve)));

test('query validation applies defaults and transforms without changing Express query accessors', async () => {
  const response = await fetch(`${baseUrl}/?method=post&limit=5`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { method: 'POST', limit: 5 });
});

test('query validation reports invalid limits as a client error', async () => {
  const response = await fetch(`${baseUrl}/?limit=0`);

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'Validation failed');
});
