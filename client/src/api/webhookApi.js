const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw new ApiError('Could not reach the API. Check that the server is running.', 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || `Request failed with status ${response.status}`, response.status);
  }

  return data;
}

export async function listBins() {
  const { bins } = await request('/api/bins');
  return bins;
}

export async function createBin(name) {
  const { bin } = await request('/api/bins', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name })
  });
  return bin;
}

export async function listEvents(slug, { search = '', method = '', signal } = {}) {
  const query = new URLSearchParams();
  if (search.trim()) query.set('search', search.trim());
  if (method) query.set('method', method);

  const suffix = query.size ? `?${query}` : '';
  const { events } = await request(`/api/bins/${encodeURIComponent(slug)}/events${suffix}`, { signal });
  return events;
}

export function getWebhookUrl(slug) {
  return `${API_BASE_URL}/hook/${encodeURIComponent(slug)}`;
}

export async function sendSampleWebhook(slug) {
  const response = await fetch(getWebhookUrl(slug), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      source: 'webhook-inspector',
      message: 'Hello from your sample webhook',
      sentAt: new Date().toISOString()
    })
  }).catch(() => {
    throw new ApiError('Could not reach the API. Check that the server is running.', 0);
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || `Sample request failed with status ${response.status}`, response.status);
  }
  return data;
}

export async function replayEvent(id, targetUrl) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/events/${encodeURIComponent(id)}/replay`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ targetUrl })
    });
  } catch {
    throw new ApiError('Could not reach the API. Check that the server is running.', 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok && !data.replay) {
    throw new ApiError(data.error || `Replay failed with status ${response.status}`, response.status);
  }
  return data.replay;
}
