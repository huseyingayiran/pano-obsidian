import { App, ButtonComponent, Modal, Notice, Plugin, TextComponent, requestUrl } from 'obsidian';
import { boardMarkdown, insertMarkdown, referenceMarkdown } from './src/markdown.ts';
import { PanoClient, PanoError, type Reference } from './src/pano.ts';

const commands = [
  { id: 'insert-public-board', name: 'Insert public board' },
  { id: 'search-references', name: 'Search design references' },
] as const;

type Command = typeof commands[number];

export default class PanoPlugin extends Plugin {
  private dialog?: ReferenceModal;

  onload(): void {
    for (const command of commands) {
      this.addCommand({
        ...command,
        editorCallback: (editor, context) => {
          const file = context.file;
          this.dialog?.close();
          this.dialog = new ReferenceModal(this.app, command, markdown => {
            const active = this.app.workspace.activeEditor;
            if (!file || active?.file !== file || active.editor !== editor) {
              new Notice('The active note changed. Open the command in the intended note.');
              return;
            }
            insertMarkdown(editor, markdown);
          }, () => { this.dialog = undefined; });
          this.dialog.open();
        },
      });
    }
  }

  onunload(): void {
    this.dialog?.close();
  }
}

class ReferenceModal extends Modal {
  private readonly client = new PanoClient(requestUrl);
  private closed = false;

  constructor(
    app: App,
    private readonly command: Command,
    private readonly insert: (markdown: string) => void,
    private readonly dismissed: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    const isBoard = this.command.id === 'insert-public-board';
    this.setTitle(this.command.name);
    this.modalEl.addClass('pano-references');

    const form = this.contentEl.createEl('form', { cls: 'pano-form' });
    const field = new TextComponent(form);
    const input = field.inputEl;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', isBoard ? 'Public board link' : 'Search term');
    field.setPlaceholder(isBoard ? 'https://pano.vasa.works/b/…' : 'Try Bauhaus posters');
    const submit = new ButtonComponent(form).setCta().setButtonText(isBoard ? 'Insert board' : 'Search');
    submit.buttonEl.type = 'submit';

    const hint = isBoard
      ? 'Paste a public PANO link to insert all references at the cursor.'
      : 'Search the public PANO library. Choose a result to insert it.';
    const status = this.contentEl.createDiv({ cls: 'pano-status', text: hint, attr: { role: 'status' } });
    const results = this.contentEl.createDiv({ cls: 'pano-results' });

    field.onChange(() => {
      results.empty();
      status.setText(hint);
    });
    const run = async () => {
      if (input.readOnly) return;
      input.readOnly = true;
      submit.setDisabled(true);
      results.empty();
      status.setText(isBoard ? 'Loading board…' : 'Searching…');
      try {
        if (isBoard) {
          const board = await this.client.loadBoard(input.value);
          if (!this.closed) this.finish(boardMarkdown(board));
        } else {
          const items = await this.client.search(input.value);
          if (this.closed) return;
          status.setText(items.length ? 'Choose a reference to insert.' : 'No results. Try another term.');
          this.showResults(results, items);
        }
      } catch (error) {
        if (!this.closed) {
          status.setText(error instanceof PanoError ? error.message : 'Could not insert references. Try again.');
          input.focus();
        }
      } finally {
        input.readOnly = false;
        submit.setDisabled(false);
      }
    };
    form.onsubmit = event => {
      event.preventDefault();
      void run();
    };
    input.focus();
  }

  private showResults(container: HTMLElement, items: Reference[]): void {
    const buttons = items.map(item => {
      const row = container.createEl('button', { cls: 'pano-result', type: 'button' });
      if (item.thumbnail) {
        const image = row.createEl('img', { attr: { alt: '', referrerpolicy: 'no-referrer' } });
        image.onerror = () => {
          if (item.image && image.src !== item.image) image.src = item.image;
          else image.remove();
        };
        image.src = item.thumbnail;
      }
      row.createSpan({ text: item.title });
      row.onclick = () => this.finish(referenceMarkdown(item));
      return row;
    });
    buttons.forEach((button, index) => {
      button.onkeydown = event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        buttons[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
      };
    });
    buttons[0]?.focus();
  }

  private finish(markdown: string): void {
    if (this.closed) return;
    this.shouldRestoreSelection = false;
    this.insert(markdown);
    this.close();
  }

  onClose(): void {
    this.closed = true;
    this.contentEl.empty();
    this.dismissed();
  }
}
