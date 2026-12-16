/**
 * TripWise Fetch API Client
 *
 * Centralizes all HTTP communication between the frontend and Express REST backend.
 * Uses cookies (`credentials: 'include'`) and optional Bearer token fallback.
 */

(function attachApiClient(global) {
  const isLocalHost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const API_BASE_URL =
    window.TRIPWISE_API_URL ||
    (isLocalHost ? `http://${window.location.hostname}:5000/api` : '/api');

  const TOKEN_KEY = 'tripwise_auth_token';

  function getStoredToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_err) {
      return '';
    }
  }

  function setStoredToken(token) {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_err) {
      // Ignore storage failures in restricted browsing contexts
    }
  }

  async function request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    const token = getStoredToken();
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }

    const config = {
      method: options.method || 'GET',
      credentials: 'include',
      headers
    };

    if (options.body !== undefined) {
      config.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    let data = null;
    try {
      data = await response.json();
    } catch (_err) {
      data = { success: false, message: 'Unexpected server response.' };
    }

    if (!response.ok) {
      const error = new Error(data?.message || `Request failed (${response.status})`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  }

  global.TripWiseAPI = {
    baseUrl: API_BASE_URL,
    setToken: setStoredToken,
    getToken: getStoredToken,
    get: (endpoint) => request(endpoint, { method: 'GET' }),
    post: (endpoint, body) => request(endpoint, { method: 'POST', body }),
    put: (endpoint, body) => request(endpoint, { method: 'PUT', body }),
    patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body }),
    delete: (endpoint) => request(endpoint, { method: 'DELETE' })
  };
})(window);
