import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { insertMarkdown } from '../src/markdown.ts';
import { editorAt } from './editor.mjs';

const block = '## Board\n\n### Item';
test('inserts a block as a single edit and leaves surrounding text intact', () => {
  const editor = editorAt('BeforeAfter', 6);
  insertMarkdown(editor, block);
  assert.equal(editor.getValue(), `Before\n\n${block}\n\nAfter`);
  assert.equal(editor.changes, 1);
  assert.deepEqual(editor.getCursor(), { line: 6, ch: 0 });
});

test('allows repeated imports in a new note without leading blank lines or merged headings', () => {
  const editor = editorAt('', 0);
  insertMarkdown(editor, block);
  insertMarkdown(editor, block);
  assert.equal(editor.getValue(), `${block}\n\n${block}\n`);
});

test('reuses blank lines around the cursor', () => {
  const editor = editorAt('Top\n\n\nEnd', 5);
  insertMarkdown(editor, block);
  assert.equal(editor.getValue(), `Top\n\n${block}\n\nEnd`);
});

test('release metadata agrees and points to PANO', async () => {
  const files = ['manifest.json', 'versions.json', 'package.json'];
  const [manifest, versions, pkg] = await Promise.all(files.map(async name =>
    JSON.parse(await readFile(new URL('../' + name, import.meta.url), 'utf8'))));
  assert.equal(manifest.id, pkg.name);
  assert.equal(manifest.version, pkg.version);
  assert.equal(versions[manifest.version], manifest.minAppVersion);
  assert.equal(manifest.authorUrl, 'https://pano.vasa.works');
  assert.equal(manifest.isDesktopOnly, false);
  assert.equal(pkg.license, 'MIT');
});
