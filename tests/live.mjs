// Opt-in network smoke test. Node supplies the transport outside Obsidian.
import assert from 'node:assert/strict';
import { request } from 'node:https';
import { PanoClient } from '../src/pano.ts';
import { boardMarkdown, insertMarkdown, referenceMarkdown } from '../src/markdown.ts';
import { editorAt } from './editor.mjs';

function https({ url, method }) {
  assert.ok(['https://pano.vasa.works', 'https://images.vasa.works'].includes(new URL(url).origin));
  return new Promise((resolve, reject) => {
    const req = request(url, { method, timeout: 15000 }, res => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, text, type: res.headers['content-type'] }));
    });
    req.on('timeout', () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
    req.end();
  });
}

const api = new PanoClient(https);
const link = 'https://pano.vasa.works/b/abstract-colorful-brutalist-629a';
const board = await api.loadBoard(link);
assert.equal(board.url, link);
const md = boardMarkdown(board);
const editor = editorAt('# Research\n\n', 12);
insertMarkdown(editor, md);
assert.equal(editor.getValue(), `# Research\n\n${md}\n`);
assert.equal(editor.changes, 1);
const images = board.items.filter(item => item.image);
const sources = board.items.filter(item => item.source);
assert.ok(images.length > 0);
assert.equal(md.match(/^### /gm)?.length, board.items.length);
assert.equal(md.match(/^!\[/gm)?.length, images.length);
assert.equal(md.match(/^\[Original source\]/gm)?.length ?? 0, sources.length);

for (const item of images) {
  const res = await https({ url: item.image, method: 'HEAD' });
  assert.equal(res.status, 200, item.image);
  assert.match(res.type, /^image\//);
}
console.log(`${board.title}: ${board.items.length} references, ${images.length} images verified, ${sources.length} source links.`);
console.log(md);

const results = await api.search('bauhaus');
assert.ok(results.length > 0);
insertMarkdown(editor, referenceMarkdown(results[0]));
assert.ok(editor.getValue().includes(results[0].url));
assert.equal(editor.changes, 2);
console.log(`\nAnonymous search: ${results.length} results. Inserted "${results[0].title}".`);
