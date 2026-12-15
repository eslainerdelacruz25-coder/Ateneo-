const API_BASE = '/api';

async function request(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error('No se pudo conectar con la API. Verifica que el servidor esté ejecutándose (npm run dev:api).');
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new Error(data?.error || `Error ${response.status} al comunicarse con la API.`);
  }

  return data;
}

export const healthApi = {
  get: () => request('/health'),
};

export const settingsApi = {
  get: () => request('/settings'),
  update: (payload) =>
    request('/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export const categoriesApi = {
  list: (search = '') => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return request(`/categories${qs ? `?${qs}` : ''}`);
  },
  create: (payload) =>
    request('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/categories/${id}`, {
      method: 'DELETE',
    }),
};

export const booksApi = {
  list: ({
    search = '',
    category_id = '',
    available = '',
    language = '',
    featured = '',
    reading_status = '',
    sort = 'id',
    order = 'desc',
    page = 1,
    limit = 12,
  } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category_id) params.set('category_id', String(category_id));
    if (available) params.set('available', available);
    if (language) params.set('language', language);
    if (featured) params.set('featured', featured);
    if (reading_status) params.set('reading_status', reading_status);
    if (sort) params.set('sort', sort);
    if (order) params.set('order', order);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return request(`/books?${params.toString()}`);
  },
  create: (payload) =>
    request('/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateStock: (id, payload) =>
    request(`/books/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggleFeatured: (id, is_featured) =>
    request(`/books/${id}/featured`, {
      method: 'PATCH',
      body: JSON.stringify(is_featured !== undefined ? { is_featured } : {}),
    }),
  updateReading: (id, payload) =>
    request(`/books/${id}/reading`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listNotes: (id) => request(`/books/${id}/notes`),
  createNote: (id, payload) =>
    request(`/books/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteNote: (id, noteId) =>
    request(`/books/${id}/notes/${noteId}`, {
      method: 'DELETE',
    }),
  getDetails: (id) => request(`/books/${id}/details`),
  getContent: (id, page = 1, preferOnline = false) => {
    const params = new URLSearchParams({ page: String(page) });
    if (preferOnline) params.set('prefer_online', 'true');
    return request(`/books/${id}/content?${params.toString()}`);
  },
  saveContent: (id, payload) =>
    request(`/books/${id}/content`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/books/${id}`, {
      method: 'DELETE',
    }),
};

export const exploreApi = {
  search: ({ q, source = 'all', language = '' }) => {
    const params = new URLSearchParams({ q, source });
    if (language) params.set('language', language);
    return request(`/explore/search?${params.toString()}`);
  },
  getDetails: ({ title = '', author = '', cover_url = '', source = '', id = '' }) => {
    const params = new URLSearchParams();
    if (title) params.set('title', title);
    if (author) params.set('author', author);
    if (cover_url) params.set('cover_url', cover_url);
    if (source) params.set('source', source);
    if (id) params.set('id', id);
    return request(`/explore/details?${params.toString()}`);
  },
  getContent: ({ source = '', id = '', text_url = '', reader_url = '', title = '', author = '', page = 1 }) => {
    const params = new URLSearchParams({ page: String(page) });
    if (source) params.set('source', source);
    if (id) params.set('id', id);
    if (text_url) params.set('text_url', text_url);
    if (reader_url) params.set('reader_url', reader_url);
    if (title) params.set('title', title);
    if (author) params.set('author', author);
    return request(`/explore/content?${params.toString()}`);
  },
};
