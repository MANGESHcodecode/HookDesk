import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEventService } from '../src/services/eventService.js';

test('event service filters by bin, method and escaped search text', async () => {
  let query;
  const chain = {
    sort(value) {
      this.sortValue = value;
      return this;
    },
    limit(value) {
      this.limitValue = value;
      return this;
    }
  };
  const service = createEventService({
    BinModel: { findOne: async () => ({ _id: 'bin-id' }) },
    EventModel: {
      find(value) {
        query = value;
        return chain;
      }
    }
  });

  const result = await service.listForBin('my-bin', { method: 'POST', search: 'a.*b', limit: 25 });

  assert.equal(result, chain);
  assert.equal(query.binId, 'bin-id');
  assert.equal(query.method, 'POST');
  assert.deepEqual(query.searchText, { $regex: 'a\\.\\*b', $options: 'i' });
  assert.deepEqual(chain.sortValue, { receivedAt: -1 });
  assert.equal(chain.limitValue, 25);
});
