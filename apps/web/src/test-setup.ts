// jsdom has no ResizeObserver; the map and place card only need it to exist.
globalThis.ResizeObserver ??= class {
  observe(): void {
    // Nothing resizes in jsdom.
  }
  unobserve(): void {
    // Nothing resizes in jsdom.
  }
  disconnect(): void {
    // Nothing resizes in jsdom.
  }
};
