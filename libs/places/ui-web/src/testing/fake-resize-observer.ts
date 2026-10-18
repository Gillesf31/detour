/**
 * jsdom has no ResizeObserver. This fake records what is observed, and
 * `resize(element)` calls back every observer of that element.
 */
export class FakeResizeObserver implements ResizeObserver {
  private static readonly observers = new Set<FakeResizeObserver>();
  private readonly targets = new Set<Element>();

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.observers.add(this);
  }

  static resize(element: Element): void {
    for (const observer of FakeResizeObserver.observers) {
      if (observer.targets.has(element)) {
        observer.callback(
          [{ target: element } as ResizeObserverEntry],
          observer,
        );
      }
    }
  }

  observe(target: Element): void {
    this.targets.add(target);
  }

  unobserve(target: Element): void {
    this.targets.delete(target);
  }

  disconnect(): void {
    this.targets.clear();
    FakeResizeObserver.observers.delete(this);
  }
}
