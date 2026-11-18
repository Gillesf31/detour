/**
 * jsdom's `<dialog>` has only its `open` attribute. This gives it
 * `showModal()`, a fresh spy that opens it, and `close()`, which closes it
 * and fires `close` as a browser does. Call it before each test.
 */
export function stubModalDialogs(): void {
  const prototype = HTMLDialogElement.prototype;
  prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  prototype.close = vi.fn(function (this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event('close'));
  });
}
