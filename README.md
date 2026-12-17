# PANO Design References

Bring visual references from [PANO](https://pano.vasa.works) into an Obsidian note. Insert a whole public board or search for one image to add beside your writing. Both commands are free and work without a PANO account, subscription or API key.

## Insert a public board

1. Open a Markdown note in editing mode and place the cursor where the board should go.
2. Run **Insert public board** from the command palette.
3. Paste a public share link such as [Abstract Colorful Brutalist](https://pano.vasa.works/b/abstract-colorful-brutalist-629a) and press **Enter** or **Insert board**.

The board title links to its public page. Each reference keeps its place in the board, with a linked heading, an image when available and an optional original source link. One undo removes the insertion. The Markdown is a snapshot. Later changes to the board or its visibility do not remove text or links from the note.

Only `https://pano.vasa.works/b/…` links work. A private, missing or empty board leaves the note unchanged.

## Search for a reference

Run **Search design references** in an open note. Enter a query like `bauhaus` and press **Enter**. Choose a result with the mouse or use the arrow keys and **Enter**. **Esc** cancels. There are no default hotkeys.

## Network and privacy

- The plugin only contacts PANO when you submit a command. It uses Obsidian's `requestUrl` for anonymous HTTPS requests. Board import sends the board slug to `pano.vasa.works/api/board/{slug}/items`. It discards query strings and fragments. Search sends the entered search terms and result limit to `pano.vasa.works/api/search`.
- Previews and embedded images load from `images.vasa.works`. Obsidian may request them again whenever the note is displayed. Large boards can use significant bandwidth. Images remain remote and may become unavailable offline. Original source links use the item's `source_url` when available. They open only if you follow them.
- No note text, selection, file names or vault paths are sent. The plugin collects no telemetry, stores no credentials, runs no background sync and accesses no files outside the vault. As with other web requests, the service receives your IP address. See [PANO's privacy policy](https://pano.vasa.works/privacy).

## Example Markdown

This is the output of a live import of the public [Abstract Colorful Brutalist](https://pano.vasa.works/b/abstract-colorful-brutalist-629a) board on 17 December 2026.

```markdown
## [Abstract Colorful Brutalist](https://pano.vasa.works/b/abstract-colorful-brutalist-629a)

### [Abstract Hand-Drawn Collage](https://pano.vasa.works/item/graphics/7alU1Hh)

![Abstract Hand-Drawn Collage](https://images.vasa.works/graphics/7alU1Hh.jpeg)

### [Geometric Abstract Composition](https://pano.vasa.works/item/graphics/VsFHWk5)

![Geometric Abstract Composition](https://images.vasa.works/graphics/VsFHWk5.jpeg)

### [Abstract Geometric Collage](https://pano.vasa.works/item/graphics/lPjoICD)

![Abstract Geometric Collage](https://images.vasa.works/graphics/lPjoICD.jpeg)

[Original source](https://ello.co/lucian/post/a_xj9k-xpaq9lqtdwfafkw)

### [Geometric Typographic Collage](https://pano.vasa.works/item/editorial-print/5LygtpD)

![Geometric Typographic Collage](https://images.vasa.works/editorial-print/5LygtpD.jpeg)

[Original source](https://www.behance.net/gallery/65204297/LANCIA-STRATOS)

### [Abstract Geometric Typography Composition](https://pano.vasa.works/item/motion/5Lr1SwV)

![Abstract Geometric Typography Composition](https://images.vasa.works/motion/5Lr1SwV.jpg)
```

## Manual installation

Use Obsidian 1.8.7 or later. Copy `main.js`, `manifest.json` and `styles.css` from the same release or local build into `<vault>/.obsidian/plugins/pano-design-references/`. Reload Obsidian and enable **PANO Design References** in **Settings → Community plugins**.

## Development

Use Node.js 22.18 or later and npm.

```sh
npm ci
npm test
npm run lint
npm run build
```

`npm run dev` watches for changes. `npm test` runs offline. `npm run test:live` uses Node's HTTPS client to exercise the same importer with the example board, check image responses and insert a search result into an in-memory editor. It sends a request for `bauhaus` and prints the imported Markdown.

## License

[MIT](LICENSE) covers the plugin code. Images and linked works belong to their respective rights holders.
