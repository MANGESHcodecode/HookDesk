import Bin from '../models/Bin.js';
import WebhookEvent from '../models/WebhookEvent.js';
import HttpError from '../utils/httpError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createEventService({ BinModel = Bin, EventModel = WebhookEvent } = {}) {
  return {
    async listForBin(slug, { method, search, limit }) {
      const bin = await BinModel.findOne({ slug });
      if (!bin) {
        throw new HttpError(404, 'Bin not found');
      }

      const query = { binId: bin._id };
      if (method) {
        query.method = method;
      }
      if (search) {
        query.searchText = { $regex: escapeRegex(search), $options: 'i' };
      }

      return EventModel.find(query).sort({ receivedAt: -1 }).limit(limit);
    }
  };
}

export default createEventService();
