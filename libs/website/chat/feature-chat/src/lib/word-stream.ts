const WORD_INTERVAL_MS = 45;
// Match the final opacity transition in ChatThread before showing the cards.
const FADE_MS = 150;

/** The chat adapter assembles the sentence so far, sometimes several words at once. */
export class WordStream {
  private text = '';
  private shown = 0;
  private fadeUntil = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private complete?: () => void;

  constructor(private readonly display: (text: string) => void) {}

  write(text: string): void {
    this.text = text;
    if (!this.timer) this.advance();
  }

  finish(text: string): Promise<void> {
    return new Promise((resolve) => {
      this.complete = resolve;
      this.write(text.trimEnd());
    });
  }

  stop(): void {
    clearTimeout(this.timer);
  }

  private advance(): void {
    this.timer = undefined;
    const remaining = this.text.slice(this.shown);
    // Hold back a word until whitespace or the final reply confirms its end.
    const next = /^\s*\S+/.exec(remaining)?.[0];
    if (!next || (!this.complete && next.length === remaining.length)) {
      if (this.complete) {
        const left = this.fadeUntil - Date.now();
        if (left > 0) this.timer = setTimeout(this.complete, left);
        else this.complete();
      }
      return;
    }
    this.shown += next.length;
    this.fadeUntil = Date.now() + FADE_MS;
    this.display(this.text.slice(0, this.shown));
    if (this.complete && this.shown === this.text.length) {
      this.timer = setTimeout(this.complete, FADE_MS);
      return;
    }
    this.timer = setTimeout(() => this.advance(), WORD_INTERVAL_MS);
  }
}
