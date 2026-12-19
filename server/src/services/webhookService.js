import Bin from '../models/Bin.js';
import WebhookEvent from '../models/WebhookEvent.js';
import HttpError from '../utils/httpError.js';

function getStoredBody(body, contentType = '') {
  if (!Buffer.isBuffer(body) || body.length === 0) {
    return null;
  }

  const text = body.toString('utf8');
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  if (contentType.startsWith('text/') || contentType.includes('application/x-www-form-urlencoded')) {
    return text;
  }

  return { encoding: 'base64', data: body.toString('base64') };
}

export function createWebhookService({ BinModel = Bin, EventModel = WebhookEvent } = {}) {
  return {
    async capture(slug, request) {
      const bin = await BinModel.findOne({ slug });
      if (!bin) {
        throw new HttpError(404, 'Bin not found');
      }

      return EventModel.create({
        binId: bin._id,
        method: request.method.toUpperCase(),
        headers: request.headers,
        body: getStoredBody(request.body, request.headers['content-type']),
        searchText: JSON.stringify({
          method: request.method,
          headers: request.headers,
          body: getStoredBody(request.body, request.headers['content-type'])
        }),
        receivedAt: new Date()
      });
    }
  };
}

export default createWebhookService();
