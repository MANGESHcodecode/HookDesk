import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import WebhookEvent from '../models/WebhookEvent.js';
import HttpError from '../utils/httpError.js';

const blockedIpv4Ranges = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4]
];
const replayTimeoutMs = 5000;
const replayHistoryLimit = 50;

function ipv4Number(address) {
  return address.split('.').reduce((result, octet) => ((result << 8) | Number(octet)) >>> 0, 0);
}

function isInIpv4Range(address, network, prefix) {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (ipv4Number(address) & mask) === (ipv4Number(network) & mask);
}

export function isPublicAddress(address) {
  const version = isIP(address);
  if (version === 4) {
    return !blockedIpv4Ranges.some(([network, prefix]) => isInIpv4Range(address, network, prefix));
  }
  if (version !== 6) {
    return false;
  }

  const normalized = address.toLowerCase().split('%')[0];
  const mappedIpv4 = normalized.match(/::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mappedIpv4) {
    return isPublicAddress(mappedIpv4[1]);
  }

  // Only global-unicast IPv6 addresses are eligible; exclude transition and documentation ranges.
  return (
    /^[23]/.test(normalized) &&
    !normalized.startsWith('2001:db8:') &&
    !normalized.startsWith('2001:0000:') &&
    !normalized.startsWith('2002:')
  );
}

async function resolvePublicAddress(target) {
  const addresses = await dns.lookup(target.hostname, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new HttpError(400, 'Replay target resolves to a non-public address');
  }
  return addresses[0];
}

function withAbort(promise, signal) {
  if (signal.aborted) {
    return Promise.reject(signal.reason);
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

function sendRequest(target, event, resolvedAddress, signal) {
  return new Promise((resolve, reject) => {
    const transport = target.protocol === 'https:' ? https : http;
    const headers = {};
    const contentType = event.headers?.['content-type'];
    if (contentType) {
      headers['content-type'] = contentType;
    }

    let payload;
    if (event.body && typeof event.body === 'object' && event.body.encoding === 'base64') {
      payload = Buffer.from(event.body.data, 'base64');
    } else if (typeof event.body === 'string') {
      payload = Buffer.from(event.body);
    } else if (event.body !== null && event.body !== undefined) {
      payload = Buffer.from(JSON.stringify(event.body));
      if (!headers['content-type']) {
        headers['content-type'] = 'application/json';
      }
    }
    if (payload) {
      headers['content-length'] = payload.length;
    }

    const request = transport.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || undefined,
      path: `${target.pathname}${target.search}`,
      method: event.method,
      headers,
      lookup: (hostname, options, callback) => {
        if (options?.all) {
          callback(null, [{ address: resolvedAddress.address, family: resolvedAddress.family }]);
        } else {
          callback(null, resolvedAddress.address, resolvedAddress.family);
        }
      },
      timeout: replayTimeoutMs,
      signal
    }, (response) => {
      response.resume();
      response.on('end', () => resolve({
        statusCode: response.statusCode,
        success: response.statusCode >= 200 && response.statusCode < 300
      }));
    });

    request.setTimeout(replayTimeoutMs, () => request.destroy(new Error('Replay request timed out after 5 seconds')));
    request.on('error', reject);
    if (payload) {
      request.write(payload);
    }
    request.end();
  });
}

export function createReplayService({
  EventModel = WebhookEvent,
  resolveAddress = resolvePublicAddress,
  forward = sendRequest,
  timeoutMs = replayTimeoutMs
} = {}) {
  return {
    async replay(id, targetUrl) {
      const event = await EventModel.findById(id);
      if (!event) {
        throw new HttpError(404, 'Event not found');
      }

      const startedAt = Date.now();
      const result = {
        targetUrl,
        attemptedAt: new Date(startedAt),
        success: false
      };
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort(new Error(`Replay request timed out after ${timeoutMs} milliseconds`));
      }, timeoutMs);

      try {
        const target = new URL(targetUrl);
        const address = await withAbort(resolveAddress(target), controller.signal);
        Object.assign(result, await forward(target, event, address, controller.signal));
      } catch (error) {
        result.error = controller.signal.aborted
          ? `Replay request timed out after ${timeoutMs} milliseconds`
          : error.message;
        result.failureStatus = controller.signal.aborted ? 504 : error.status || 502;
      } finally {
        clearTimeout(timer);
      }

      result.durationMs = Date.now() - startedAt;
      const update = await EventModel.updateOne(
        { _id: id },
        { $push: { replayHistory: { $each: [result], $slice: -replayHistoryLimit } } }
      );
      if (update.matchedCount === 0) {
        throw new HttpError(404, 'Event not found');
      }
      return result;
    }
  };
}

export default createReplayService();
