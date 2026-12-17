import type { Editor } from 'obsidian';
import type { Board, Reference } from './pano.ts';

// Public titles are text, including when they look like Markdown or Obsidian embeds.
function label(title: string): string {
  return title.replace(/[\\[\]`*_~<>!#|^$%&{}]/g, '\\$&');
}

function destination(url: string): string {
  return url.replace(/[()[\]|]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());
}

export function referenceMarkdown(item: Reference): string {
  const title = label(item.title);
  const blocks = [`### [${title}](${destination(item.url)})`];
  if (item.image) blocks.push(`![${title}](${destination(item.image)})`);
  if (item.source) blocks.push(`[Original source](${destination(item.source)})`);
  return blocks.join('\n\n');
}

export function boardMarkdown(board: Board): string {
  const heading = `## [${label(board.title)}](${board.url})`;
  return [heading, ...board.items.map(referenceMarkdown)].join('\n\n');
}

// Keep selected text. Write once so that a single undo removes the whole import.
export function insertMarkdown(editor: Editor, markdown: string): void {
  const at = editor.getCursor('to');
  const before = at.ch > 0 ? '\n\n' : at.line > 0 && editor.getLine(at.line - 1) ? '\n' : '';
  const after = at.ch < editor.getLine(at.line).length ? '\n\n' : '\n';
  const text = before + markdown + after;
  const offset = editor.posToOffset(at);
  editor.replaceRange(text, at);
  editor.setCursor(editor.offsetToPos(offset + text.length));
}
