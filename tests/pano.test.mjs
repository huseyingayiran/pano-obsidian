import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PanoClient, PanoError } from '../src/pano.ts';
import { boardMarkdown, referenceMarkdown } from '../src/markdown.ts';

const link = 'https://pano.vasa.works/b/posters-12af';
const row = {
  id: 'editorial-print/fold/1',
  title: 'Paper study',
  has_image: true,
  image_ext: 'jpg',
  source_url: 'https://example.org/studio',
};
const data = {
  ok: true,
  board: { slug: 'posters-12af', title: 'Posters', is_public: true },
  items: [row],
};
const response = body => ({ status: 200, text: JSON.stringify(body) });
const client = body => new PanoClient(async () => response(body));

test('share URL becomes a single anonymous GET, stripping tracking parameters and anchors', async () => {
  const calls = [];
  const api = new PanoClient(async options => {
    calls.push(options);
    return response(data);
  });
  const result = await api.loadBoard(`  ${link}/?token=something#section  `);
  assert.deepEqual(calls, [{ method: 'GET', url: 'https://pano.vasa.works/api/board/posters-12af/items', throw: false }]);
  assert.equal(result.url, link);
});

test('rejects other origins and non-share paths before contacting the service', async () => {
  let calls = 0;
  const api = new PanoClient(async () => { calls++; return response(data); });
  for (const bad of ['', '/b/posters-12af', link.replace('https:', 'http:'),
    link.replace('.works', '.works.example.org'), link.replace('.works', '.works@other.test'),
    link.replace('/b/', '/account/boards/'), link.replace('/b/', ':8081/b/'),
    link + '/more', link + '%2Fmore', link + '/../../b/posters-12af',
    link.replace('posters-12af', 'brd_private')]) {
    await assert.rejects(api.loadBoard(bad), PanoError);
  }
  assert.equal(calls, 0);
});

test('requires a matching public board and an explicit success flag, including HTTP 200', async () => {
  for (const bad of [false, null, 1, 'true', undefined]) {
    const board = { ...data.board, title: 'SECRET', is_public: bad };
    await assert.rejects(client({ ...data, board }).loadBoard(link), error =>
      error.message.includes('Public board unavailable') && !error.message.includes('SECRET'));
  }
  for (const invalid of [{ ok: false }, { board: null }, { board: { ...data.board, slug: 'another' } }]) {
    await assert.rejects(client({ ...data, ...invalid }).loadBoard(link), /Public board unavailable/);
  }
});

test('private and missing boards produce identical, non-revealing messages', async () => {
  const messages = new Set();
  for (const status of [401, 403, 404]) {
    const api = new PanoClient(async () => ({ status, text: 'SECRET' }));
    await assert.rejects(api.loadBoard(link), error => {
      messages.add(error.message);
      return error instanceof PanoError && !error.message.includes('SECRET');
    });
  }
  assert.equal(messages.size, 1);
});

test('private and ambiguous media paths reject the whole response in both commands', async () => {
  for (const id of ['x/person/1', 'up/media/1', 'ar/set/1', 'UP/media', 'bad', 'up%2fother/file',
    'art/../up/1', 'art/%2e%2e/up/1', 'art//1', 'art/..\\x/1', 'art/\n/1']) {
    const items = [row, { ...row, id, title: 'SECRET' }];
    await assert.rejects(client({ ...data, items }).loadBoard(link), /Unexpected response/);
    await assert.rejects(client({ results: items }).search('print'), /Unexpected response/);
  }
});

test('makes one Markdown block in board order and only uses approved fields', async () => {
  const board = await client({
    ...data,
    board: { ...data.board, curator: { displayName: 'HIDDEN' }, description: 'HIDDEN' },
    items: [{ ...row, gallery_url: 'https://hidden.test/', source_image_url: 'HIDDEN', body: 'HIDDEN' },
      { id: 'graphics/card', title: 'Card', has_image: false, image_ext: 'jpg', source_url: '' }],
  }).loadBoard(link);
  assert.equal(boardMarkdown(board), [
    `## [Posters](${link})`,
    '### [Paper study](https://pano.vasa.works/item/editorial-print/fold/1)',
    '![Paper study](https://images.vasa.works/editorial-print/fold/1.jpg)',
    '[Original source](https://example.org/studio)',
    '### [Card](https://pano.vasa.works/item/graphics/card)',
  ].join('\n\n'));
  assert.doesNotMatch(JSON.stringify(board), /hidden/i);
});

test('treats Markdown, embeds, HTML and line breaks in titles as plain text', async () => {
  const board = await client({
    ...data,
    board: { ...data.board, title: 'Hi]\n\n![[private]]' },
    items: [{ ...row, title: 'A](evil)\r\n<img> *bold*', source_url: 'https://example.org/a(b)' }],
  }).loadBoard(link);
  const md = boardMarkdown(board);
  assert.ok(md.startsWith('## [Hi\\] \\!\\[\\[private\\]\\]]('));
  assert.ok(md.includes('A\\](evil) \\<img\\> \\*bold\\*'));
  assert.ok(md.endsWith('(https://example.org/a%28b%29)'));
  assert.doesNotMatch(md, /!\[\[|<img>/);
});

test('ignores malformed or unsafe source links and unsupported media', async () => {
  for (const source_url of [null, '', '/path', 'data:text/html,test', 'javascript:open()',
    'https://name:password@example.org/', 'obsidian://open', 'https://[broken']) {
    const [item] = await client({ results: [{ ...row, source_url, image_ext: 'mp4' }] }).search('print');
    assert.equal(referenceMarkdown(item), '### [Paper study](https://pano.vasa.works/item/editorial-print/fold/1)');
  }
});

test('forms CDN paths from encoded segments and only applies valid revisions', async () => {
  const [first, second] = await client({ results: [
    { ...row, id: 'graphics/Fold (I)', image_revision: 'f0123456abcd' },
    { ...row, image_ext: 'gif', image_revision: '../../secret' },
  ] }).search('fold');
  assert.equal(first.thumbnail, 'https://images.vasa.works/_t/graphics/Fold%20(I).f0123456abcd.webp');
  assert.ok(referenceMarkdown(first).includes('/graphics/Fold%20%28I%29.f0123456abcd.jpg)'));
  assert.equal(second.thumbnail, second.image);
  assert.equal(second.image, 'https://images.vasa.works/editorial-print/fold/1.gif');
});

test('search only sends the submitted query and limit, without credentials', async () => {
  const calls = [];
  const api = new PanoClient(async options => {
    calls.push(options);
    return response({ results: [row] });
  });
  await assert.rejects(api.search('  '), /search term/);
  const [item] = await api.search('  black & white #1  ');
  assert.equal(item.title, row.title);
  assert.deepEqual(calls, [{
    method: 'GET', url: 'https://pano.vasa.works/api/search?q=black+%26+white+%231&limit=12', throw: false,
  }]);
  assert.deepEqual(await client({ results: [] }).search('missing'), []);
});

test('handles empty boards, malformed data, rate limits and connection failures', async () => {
  for (const items of [[], null, [null], [{}], [{ ...row, title: '' }]]) {
    await assert.rejects(client({ ...data, items }).loadBoard(link), PanoError);
  }
  for (const [status, message] of [[200, /Unexpected/], [429, /minute/], [500, /unavailable/]]) {
    const api = new PanoClient(async () => ({ status, text: '<html>error</html>' }));
    await assert.rejects(api.search('poster'), message);
  }
  const offline = new PanoClient(async () => { throw new Error('SECRET'); });
  await assert.rejects(offline.loadBoard(link), /Check your connection/);
});
