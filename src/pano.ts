const SITE = 'https://pano.vasa.works';
const MEDIA = 'https://images.vasa.works';
const BOARD_URL = /^https:\/\/pano\.vasa\.works\/b\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?(?:[?#]\S*)?$/;
const PRIVATE_ID = /^(?:up|x|ar)\//i;
const SEARCH_LIMIT = 12;

export interface Reference {
  title: string;
  url: string;
  image?: string;
  thumbnail?: string;
  source?: string;
}

export interface Board {
  title: string;
  url: string;
  items: Reference[];
}

// Only send a GET to a path built here. The pasted URL is never requested directly.
type Request = (options: { url: string; method: 'GET'; throw: false }) =>
  Promise<{ status: number; text: string }>;

export class PanoError extends Error {}

const UNAVAILABLE = 'Public board unavailable. Check the link and sharing settings.';
const INVALID = 'Unexpected response from PANO. Try again later.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function singleLine(value: unknown): string {
  if (typeof value !== 'string') throw new PanoError(INVALID);
  const title = value.replace(/[\s\p{Cc}]+/gu, ' ').trim();
  if (!title) throw new PanoError(INVALID);
  return title;
}

function sourceUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return url.href;
  } catch {
    // An invalid optional credit should not prevent importing the reference.
  }
  return undefined;
}

function reference(item: unknown): Reference {
  if (!isRecord(item) || typeof item.id !== 'string') throw new PanoError(INVALID);
  const parts = item.id.split('/');
  if (PRIVATE_ID.test(item.id) || parts.length < 2 || !/^[a-z0-9-]+$/.test(parts[0] ?? '') ||
      parts.some(part => !part || part === '.' || part === '..' || /[\\%\p{Cc}]/u.test(part))) {
    throw new PanoError(INVALID);
  }

  const key = parts.map(encodeURIComponent).join('/');
  const result: Reference = {
    title: singleLine(item.title),
    url: `${SITE}/item/${key}`,
    source: sourceUrl(item.source_url),
  };

  if (item.has_image === true && typeof item.image_ext === 'string' &&
      /^(?:avif|gif|jpe?g|png|webp)$/.test(item.image_ext)) {
    const revision = typeof item.image_revision === 'string' && /^[a-f0-9]{12}$/.test(item.image_revision)
      ? `.${item.image_revision}` : '';
    result.image = `${MEDIA}/${key}${revision}.${item.image_ext}`;
    result.thumbnail = item.image_ext === 'gif' ? result.image : `${MEDIA}/_t/${key}${revision}.webp`;
  }
  return result;
}

export class PanoClient {
  private readonly request: Request;

  constructor(request: Request) {
    this.request = request;
  }

  private async get(path: string): Promise<Record<string, unknown>> {
    let response;
    try {
      response = await this.request({ url: SITE + path, method: 'GET', throw: false });
    } catch {
      throw new PanoError('Could not reach PANO. Check your connection and try again.');
    }

    if (response.status === 429) throw new PanoError('Too many requests. Try again in a minute.');
    if (path.startsWith('/api/board/') && [401, 403, 404].includes(response.status)) {
      throw new PanoError(UNAVAILABLE);
    }
    if (response.status !== 200) throw new PanoError('PANO is unavailable. Try again later.');

    let data: unknown;
    try {
      data = JSON.parse(response.text);
    } catch {
      throw new PanoError(INVALID);
    }
    if (!isRecord(data)) throw new PanoError(INVALID);
    return data;
  }

  async loadBoard(link: string): Promise<Board> {
    const slug = BOARD_URL.exec(link.trim())?.[1];
    if (!slug || slug.length > 160) {
      throw new PanoError('Paste a public link in the form https://pano.vasa.works/b/board-name.');
    }

    const { ok, board, items } = await this.get(`/api/board/${slug}/items`);
    // The endpoint can also serve a signed-in owner. Fail closed even on HTTP 200.
    if (ok !== true || !isRecord(board) || board.is_public !== true || board.slug !== slug) {
      throw new PanoError(UNAVAILABLE);
    }
    if (!Array.isArray(items)) throw new PanoError(INVALID);
    if (!items.length) throw new PanoError('This board has no references to insert.');
    return { title: singleLine(board.title), url: `${SITE}/b/${slug}`, items: items.map(reference) };
  }

  async search(input: string): Promise<Reference[]> {
    const query = input.trim();
    if (!query) throw new PanoError('Enter a search term.');
    const params = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT) });
    const { results } = await this.get(`/api/search?${params.toString()}`);
    if (!Array.isArray(results)) throw new PanoError(INVALID);
    return results.slice(0, SEARCH_LIMIT).map(reference);
  }
}
