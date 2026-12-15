const CACHE_TTL_MS = 10 * 60 * 1000;
const PAGE_SIZE_CHARS = 5500;

const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  if (cache.size > 120) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

const LANG_NAMES = {
  es: 'Español',
  spa: 'Español',
  en: 'Inglés',
  eng: 'Inglés',
  fr: 'Francés',
  fre: 'Francés',
  fra: 'Francés',
  pt: 'Portugués',
  por: 'Portugués',
  it: 'Italiano',
  ita: 'Italiano',
  de: 'Alemán',
  ger: 'Alemán',
  deu: 'Alemán',
  ja: 'Japonés',
  jpn: 'Japonés',
};

function normalizeLanguage(codes) {
  if (!Array.isArray(codes) || codes.length === 0) return 'Español';
  for (const code of codes) {
    const mapped = LANG_NAMES[String(code).toLowerCase()];
    if (mapped) return mapped;
  }
  return String(codes[0]).toUpperCase();
}

function pickGutenbergTextUrl(formats = {}) {
  const preferredKeys = [
    'text/plain; charset=utf-8',
    'text/plain; charset=us-ascii',
    'text/plain',
  ];
  for (const key of preferredKeys) {
    if (formats[key] && !formats[key].endsWith('.zip')) {
      return formats[key];
    }
  }
  const anyPlain = Object.entries(formats).find(
    ([mime, url]) => mime.startsWith('text/plain') && typeof url === 'string' && !url.endsWith('.zip')
  );
  return anyPlain ? anyPlain[1] : '';
}

function isAllowedGutenbergUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (parsed.hostname === 'www.gutenberg.org' || parsed.hostname === 'gutenberg.org')
    );
  } catch {
    return false;
  }
}

export function cleanGutenbergText(rawText) {
  if (!rawText) return '';
  let text = rawText.replace(/\r\n/g, '\n');

  const startMatch = text.match(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
  if (startMatch) {
    text = text.slice(startMatch.index + startMatch[0].length);
  }

  const endMatch = text.match(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
  if (endMatch) {
    text = text.slice(0, endMatch.index);
  }

  return text.trim();
}

export function paginateText(fullText, page = 1, pageSize = PAGE_SIZE_CHARS) {
  const normalized = String(fullText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {
      content: '',
      page: 1,
      total_pages: 1,
      total_chars: 0,
    };
  }

  const paragraphs = normalized.split(/\n{2,}/);
  const pages = [];
  let current = '';

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    if (!current) {
      if (trimmed.length <= pageSize) {
        current = trimmed;
      } else {
        for (let i = 0; i < trimmed.length; i += pageSize) {
          pages.push(trimmed.slice(i, i + pageSize));
        }
      }
      continue;
    }

    if (current.length + trimmed.length + 2 <= pageSize) {
      current += `\n\n${trimmed}`;
    } else {
      pages.push(current);
      if (trimmed.length <= pageSize) {
        current = trimmed;
      } else {
        current = '';
        for (let i = 0; i < trimmed.length; i += pageSize) {
          pages.push(trimmed.slice(i, i + pageSize));
        }
      }
    }
  }

  if (current) pages.push(current);
  if (pages.length === 0) pages.push(normalized);

  const totalPages = pages.length;
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  return {
    content: pages[safePage - 1],
    page: safePage,
    total_pages: totalPages,
    total_chars: normalized.length,
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 12000) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'AteneoBibliotecaApp/1.0 (Educational Library Manager)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} desde ${new URL(url).hostname}`);
  }
  return res.json();
}

export async function searchGutendex(query, language = '') {
  const params = new URLSearchParams({ search: query });
  if (language) params.set('languages', language);
  const url = `https://gutendex.com/books/?${params.toString()}`;

  const cacheKey = `gutendex:${url}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await fetchJsonWithTimeout(url, 15000);
  const results = (data.results || []).slice(0, 12).map((item) => {
    const author =
      Array.isArray(item.authors) && item.authors.length > 0
        ? item.authors.map((a) => a.name).join('; ')
        : 'Autor desconocido';
    const textUrl = pickGutenbergTextUrl(item.formats);
    const htmlUrl = item.formats?.['text/html'] || '';
    const coverUrl = item.formats?.['image/jpeg'] || '';

    return {
      external_source: 'gutendex',
      external_id: String(item.id),
      title: item.title || 'Sin título',
      author,
      published_year: null,
      publisher: 'Project Gutenberg',
      isbn: null,
      language: normalizeLanguage(item.languages),
      cover_url: coverUrl,
      description:
        Array.isArray(item.summaries) && item.summaries.length > 0
          ? item.summaries[0]
          : Array.isArray(item.subjects) && item.subjects.length > 0
            ? `Temas: ${item.subjects.slice(0, 4).join(' · ')}`
            : 'Obra de dominio público disponible en texto completo.',
      subjects: (item.subjects || []).slice(0, 5),
      has_full_text: Boolean(textUrl),
      text_url: textUrl,
      reader_url: htmlUrl || `https://www.gutenberg.org/ebooks/${item.id}`,
      external_page_url: `https://www.gutenberg.org/ebooks/${item.id}`,
      download_count: item.download_count || 0,
    };
  });

  return setCached(cacheKey, results);
}

export async function searchOpenLibrary(query, limit = 12) {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
    fields: 'key,title,author_name,first_publish_year,publisher,isbn,cover_i,language,ia,first_sentence,subject',
  });
  const url = `https://openlibrary.org/search.json?${params.toString()}`;

  const cacheKey = `openlibrary:${url}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await fetchJsonWithTimeout(url, 10000);
  const results = (data.docs || []).map((doc) => {
    const workKey = doc.key || '';
    const iaId = Array.isArray(doc.ia) && doc.ia.length > 0 ? doc.ia[0] : '';
    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : '';
    const firstSentence = Array.isArray(doc.first_sentence)
      ? doc.first_sentence[0]
      : typeof doc.first_sentence === 'string'
        ? doc.first_sentence
        : '';
    const subjects = Array.isArray(doc.subject) ? doc.subject.slice(0, 5) : [];

    return {
      external_source: 'openlibrary',
      external_id: workKey,
      title: doc.title || 'Sin título',
      author:
        Array.isArray(doc.author_name) && doc.author_name.length > 0
          ? doc.author_name.slice(0, 2).join(', ')
          : 'Autor desconocido',
      published_year: Number.isInteger(doc.first_publish_year) ? doc.first_publish_year : null,
      publisher:
        Array.isArray(doc.publisher) && doc.publisher.length > 0 ? doc.publisher[0] : '',
      isbn: Array.isArray(doc.isbn) && doc.isbn.length > 0 ? doc.isbn[0] : null,
      language: normalizeLanguage(doc.language),
      cover_url: coverUrl,
      description: firstSentence || (subjects.length > 0 ? `Temas: ${subjects.slice(0, 4).join(' · ')}` : ''),
      subjects,
      has_full_text: false,
      text_url: '',
      ia_id: iaId,
      reader_url: iaId
        ? `https://archive.org/embed/${iaId}`
        : workKey
          ? `https://openlibrary.org${workKey}`
          : '',
      external_page_url: workKey ? `https://openlibrary.org${workKey}` : '',
    };
  });

  return setCached(cacheKey, results);
}

export async function searchExternalBooks({ query, source = 'all', language = '' }) {
  const tasks = [];
  const wantGutendex = source === 'all' || source === 'gutendex';
  const wantOpenLibrary = source === 'all' || source === 'openlibrary';

  if (wantGutendex) {
    tasks.push(
      searchGutendex(query, language)
        .then((items) => ({ source: 'gutendex', items, error: null }))
        .catch((err) => ({ source: 'gutendex', items: [], error: err.message }))
    );
  }
  if (wantOpenLibrary) {
    tasks.push(
      searchOpenLibrary(query, source === 'openlibrary' ? 16 : 12)
        .then((items) => ({ source: 'openlibrary', items, error: null }))
        .catch((err) => ({ source: 'openlibrary', items: [], error: err.message }))
    );
  }

  const settled = await Promise.all(tasks);
  const warnings = settled.filter((s) => s.error).map((s) => `${s.source}: ${s.error}`);

  // Place full-text readable Project Gutenberg books first, then Open Library catalog results
  const gutendexItems = settled.find((s) => s.source === 'gutendex')?.items || [];
  const openLibItems = settled.find((s) => s.source === 'openlibrary')?.items || [];

  const combined = [...gutendexItems, ...openLibItems];

  return {
    data: combined,
    counts: {
      total: combined.length,
      gutendex: gutendexItems.length,
      openlibrary: openLibItems.length,
    },
    warnings,
  };
}

export async function fetchGutenbergBookContent({ id, textUrl = '', page = 1 }) {
  let resolvedTextUrl = textUrl;
  let title = '';
  let author = '';
  let externalPageUrl = id ? `https://www.gutenberg.org/ebooks/${id}` : '';

  if (!resolvedTextUrl && id) {
    const metaCacheKey = `gutenberg-meta:${id}`;
    let meta = getCached(metaCacheKey);
    if (!meta) {
      meta = await fetchJsonWithTimeout(`https://gutendex.com/books/${encodeURIComponent(id)}/`, 12000);
      setCached(metaCacheKey, meta);
    }
    title = meta.title || '';
    author = Array.isArray(meta.authors) ? meta.authors.map((a) => a.name).join('; ') : '';
    resolvedTextUrl = pickGutenbergTextUrl(meta.formats);
    externalPageUrl = `https://www.gutenberg.org/ebooks/${meta.id}`;
  }

  if (!resolvedTextUrl || !isAllowedGutenbergUrl(resolvedTextUrl)) {
    throw new Error('No se encontró un enlace válido de texto completo en Project Gutenberg.');
  }

  const textCacheKey = `gutenberg-text:${resolvedTextUrl}`;
  let cleaned = getCached(textCacheKey);
  if (!cleaned) {
    const res = await fetch(resolvedTextUrl, {
      headers: { 'User-Agent': 'AteneoBibliotecaApp/1.0' },
      signal: AbortSignal.timeout(18000),
    });
    if (!res.ok) {
      throw new Error(`No se pudo descargar el texto completo (HTTP ${res.status}).`);
    }
    const raw = await res.text();
    cleaned = cleanGutenbergText(raw);
    setCached(textCacheKey, cleaned);
  }

  const paged = paginateText(cleaned, page);
  return {
    mode: 'full_text',
    source: 'gutendex',
    title,
    author,
    external_page_url: externalPageUrl,
    ...paged,
  };
}

export async function fetchOpenLibraryWorkContent({ workKey, title = '', author = '', readerUrl = '' }) {
  const cleanKey = workKey?.startsWith('/works/') ? workKey : workKey ? `/works/${workKey}` : '';
  let description = '';
  let subjects = [];
  let excerpts = [];
  let resolvedTitle = title;
  let externalPageUrl = cleanKey ? `https://openlibrary.org${cleanKey}` : '';

  if (cleanKey) {
    const cacheKey = `ol-work:${cleanKey}`;
    let work = getCached(cacheKey);
    if (!work) {
      try {
        work = await fetchJsonWithTimeout(`https://openlibrary.org${cleanKey}.json`, 9000);
        setCached(cacheKey, work);
      } catch {
        work = null;
      }
    }

    if (work) {
      resolvedTitle = resolvedTitle || work.title || '';
      if (typeof work.description === 'string') {
        description = work.description;
      } else if (work.description && typeof work.description.value === 'string') {
        description = work.description.value;
      }
      if (Array.isArray(work.subjects)) {
        subjects = work.subjects.slice(0, 8);
      }
      if (Array.isArray(work.excerpts)) {
        excerpts = work.excerpts
          .map((ex) => (typeof ex?.excerpt === 'string' ? ex.excerpt : ''))
          .filter(Boolean)
          .slice(0, 3);
      }
    }
  }

  const embedUrl = readerUrl && readerUrl.includes('archive.org/embed/') ? readerUrl : '';

  return {
    mode: 'preview',
    source: 'openlibrary',
    title: resolvedTitle,
    author,
    description,
    subjects,
    excerpts,
    embed_url: embedUrl,
    external_page_url: externalPageUrl || readerUrl,
  };
}

export async function resolveBookContentByQuery({ title, author = '', page = 1 }) {
  const searchQuery = [title, author].filter(Boolean).join(' ').trim();
  const titleNorm = String(title || '').toLowerCase().trim();

  // Try Gutendex + Open Library in parallel
  const [gutendexList, openLibList] = await Promise.all([
    searchGutendex(searchQuery).catch(() => []),
    searchOpenLibrary(searchQuery, 5).catch(() => []),
  ]);

  // Check if there is a close title match in Project Gutenberg with full text
  const gutenbergMatch = gutendexList.find((item) => {
    const cand = item.title.toLowerCase();
    return item.has_full_text && (cand.includes(titleNorm) || titleNorm.includes(cand));
  });

  if (gutenbergMatch) {
    const full = await fetchGutenbergBookContent({
      id: gutenbergMatch.external_id,
      textUrl: gutenbergMatch.text_url,
      page,
    });
    return {
      ...full,
      title: full.title || gutenbergMatch.title,
      author: full.author || gutenbergMatch.author,
    };
  }

  const olMatch = openLibList[0];
  if (olMatch) {
    const preview = await fetchOpenLibraryWorkContent({
      workKey: olMatch.external_id,
      title: olMatch.title,
      author: olMatch.author,
      readerUrl: olMatch.reader_url,
    });
    return {
      ...preview,
      cover_url: olMatch.cover_url,
      description: preview.description || olMatch.description,
    };
  }

  return {
    mode: 'empty',
    source: 'local',
    title,
    author,
    description: 'No se encontró una edición digital pública automática para esta obra. Puedes añadir o cargar tu propio texto (.txt) abajo.',
    subjects: [],
    excerpts: [],
    embed_url: '',
    external_page_url: '',
  };
}

function upgradeCoverToLarge(url) {
  if (!url) return '';
  if (url.includes('covers.openlibrary.org') && url.endsWith('-M.jpg')) {
    return url.replace(/-M\.jpg$/, '-L.jpg');
  }
  return url;
}

export async function findBestCoverUrl({ isbn = '', title = '', author = '' }) {
  const cleanIsbn = String(isbn || '').replace(/[^0-9Xx]/g, '');
  if (cleanIsbn.length === 10 || cleanIsbn.length === 13) {
    const isbnUrl = `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-L.jpg?default=false`;
    try {
      const res = await fetch(isbnUrl, {
        method: 'HEAD',
        signal: AbortSignal.timeout(3500),
      });
      if (res.ok) return isbnUrl;
    } catch {
      // Fallback to title/author search
    }
  }

  const query = [title, author].filter(Boolean).join(' ').trim();
  if (!query) return '';

  try {
    const docs = await searchOpenLibrary(query, 5);
    const withCover = docs.find((d) => d.cover_url);
    return withCover ? upgradeCoverToLarge(withCover.cover_url) : '';
  } catch {
    return '';
  }
}

export async function fetchAuthorInfo(authorName) {
  const cleanName = String(authorName || '')
    .split(/[;,]/)[0]
    .trim();
  if (!cleanName || cleanName.toLowerCase() === 'autor desconocido') {
    return null;
  }

  const cacheKey = `author:${cleanName.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached !== null) return cached;

  try {
    const searchUrl = `https://openlibrary.org/search/authors.json?q=${encodeURIComponent(cleanName)}&limit=1`;
    const searchData = await fetchJsonWithTimeout(searchUrl, 8000);
    const match = searchData.docs?.[0];

    if (!match?.key) {
      return setCached(cacheKey, {
        name: cleanName,
        birth_date: '',
        death_date: '',
        bio: '',
        top_work: '',
        work_count: null,
        photo_url: '',
        profile_url: '',
      });
    }

    const authorKey = match.key.replace(/^\/authors\//, '');
    let detail = null;
    try {
      detail = await fetchJsonWithTimeout(`https://openlibrary.org/authors/${authorKey}.json`, 8000);
    } catch {
      detail = null;
    }

    let bio = '';
    if (typeof detail?.bio === 'string') {
      bio = detail.bio;
    } else if (detail?.bio && typeof detail.bio.value === 'string') {
      bio = detail.bio.value;
    }

    const hasPhoto = Array.isArray(detail?.photos) && detail.photos.some((p) => Number(p) > 0);
    const photoUrl = hasPhoto
      ? `https://covers.openlibrary.org/a/olid/${authorKey}-M.jpg`
      : '';

    const result = {
      name: detail?.name || match.name || cleanName,
      birth_date: detail?.birth_date || match.birth_date || '',
      death_date: detail?.death_date || match.death_date || '',
      bio: bio.trim(),
      top_work: match.top_work || '',
      work_count: Number.isInteger(match.work_count) ? match.work_count : null,
      photo_url: photoUrl,
      profile_url: `https://openlibrary.org/authors/${authorKey}`,
    };

    return setCached(cacheKey, result);
  } catch {
    return null;
  }
}

export async function fetchBookAndAuthorDetails({
  title = '',
  author = '',
  coverUrl = '',
  description = '',
  externalSource = '',
  externalId = '',
}) {
  const cacheKey = `details:${externalSource}:${externalId}:${title}:${author}`.toLowerCase();
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const workPromise = (async () => {
    try {
      if (externalSource === 'openlibrary' && externalId) {
        return await fetchOpenLibraryWorkContent({
          workKey: externalId,
          title,
          author,
        });
      }
      if (!title) return null;
      const docs = await searchOpenLibrary([title, author].filter(Boolean).join(' '), 3);
      const best = docs[0];
      if (!best) return null;
      const work = best.external_id
        ? await fetchOpenLibraryWorkContent({
            workKey: best.external_id,
            title: best.title,
            author: best.author,
            readerUrl: best.reader_url,
          })
        : null;
      return {
        description: work?.description || best.description || '',
        subjects: work?.subjects?.length ? work.subjects : best.subjects || [],
        excerpts: work?.excerpts || [],
        cover_url: upgradeCoverToLarge(best.cover_url),
        published_year: best.published_year,
        publisher: best.publisher,
        isbn: best.isbn,
        external_page_url: work?.external_page_url || best.external_page_url || '',
      };
    } catch {
      return null;
    }
  })();

  const [workInfo, authorInfo] = await Promise.all([
    workPromise,
    fetchAuthorInfo(author),
  ]);

  const resolvedCover = upgradeCoverToLarge(coverUrl) || workInfo?.cover_url || '';
  const resolvedDescription =
    workInfo?.description && workInfo.description.length > (description || '').length
      ? workInfo.description
      : description || workInfo?.description || '';

  return setCached(cacheKey, {
    cover_url: resolvedCover,
    description: resolvedDescription,
    subjects: workInfo?.subjects || [],
    excerpts: workInfo?.excerpts || [],
    external_page_url: workInfo?.external_page_url || '',
    author_info: authorInfo,
  });
}
