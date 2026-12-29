// Sprint 2 and 5: every request goes through one async wrapper, so error
// handling and aborts behave the same on every page.
const API_BASE = import.meta.env.VITE_API_BASE || '';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { accept: 'application/json', ...(options.body ? { 'content-type': 'application/json' } : {}) },
    signal: options.signal,
    ...options,
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message = payload?.error?.message || `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.details = payload?.error?.details || null;
    throw error;
  }

  return payload;
}

function toQueryString(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function fetchStats(options = {}) {
  return request('/api/stats', options);
}

export function searchLearners(criteria, options = {}) {
  return request(`/api/learners${toQueryString(criteria)}`, options);
}

export function fetchLearner(learnerId, options = {}) {
  return request(`/api/learners/${encodeURIComponent(learnerId)}`, options);
}

export function updateLearnerStatus(learnerId, payload, options = {}) {
  return request(`/api/learners/${encodeURIComponent(learnerId)}/status`, {
    method: 'PUT',
    body: JSON.stringify(payload),
    ...options,
  });
}

export function fetchEmployer(employerId, options = {}) {
  return request(`/api/employers/${encodeURIComponent(employerId)}`, options);
}

export function saveEmployerSettings(employerId, payload, options = {}) {
  return request(`/api/employers/${encodeURIComponent(employerId)}/settings`, {
    method: 'PUT',
    body: JSON.stringify(payload),
    ...options,
  });
}

export function createInterviewRequest(payload, options = {}) {
  return request('/api/interview-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
    ...options,
  });
}
