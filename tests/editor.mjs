// Minimal implementation of the editor operations used by both commands.
export function editorAt(text, position) {
  function offsetToPos(offset) {
    const lines = text.slice(0, offset).split('\n');
    return { line: lines.length - 1, ch: lines.at(-1).length };
  }
  function posToOffset({ line, ch }) {
    return text.split('\n').slice(0, line).reduce((sum, part) => sum + part.length + 1, ch);
  }
  let cursor = offsetToPos(position);
  return {
    changes: 0,
    getValue: () => text,
    getLine: line => text.split('\n')[line],
    getCursor: () => cursor,
    setCursor: at => { cursor = at; },
    posToOffset, offsetToPos,
    replaceRange(body, at) {
      const offset = posToOffset(at);
      text = text.slice(0, offset) + body + text.slice(offset);
      this.changes++;
    },
  };
}
