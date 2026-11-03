import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHead, showPageHead, type PageInfo } from './page-head';

const beach: PageInfo = {
  title: 'Test beach',
  description: 'Sand for testing.',
  image: 'places/test-beach.webp',
};

@Component({ template: '' })
class PlacePage {
  readonly head = signal<PageInfo>(beach);

  constructor() {
    showPageHead(() => this.head());
  }
}

describe('PageHead', () => {
  it('gives no head of its own until a page shows one', () => {
    expect(TestBed.inject(PageHead).page()).toBeUndefined();
  });

  it('gives the head of the page shown, as it changes', () => {
    const fixture = TestBed.createComponent(PlacePage);
    const pageHead = TestBed.inject(PageHead);

    expect(pageHead.page()).toEqual(beach);

    fixture.componentInstance.head.set({ ...beach, title: 'Plage test' });

    expect(pageHead.page()?.title).toBe('Plage test');
  });

  it('forgets the head once the page is gone', () => {
    TestBed.createComponent(PlacePage).destroy();

    expect(TestBed.inject(PageHead).page()).toBeUndefined();
  });

  it("keeps the next page's head when the last one goes after it", () => {
    const leaving = TestBed.createComponent(PlacePage);
    const next = TestBed.createComponent(PlacePage);
    next.componentInstance.head.set({ ...beach, title: 'Next' });

    leaving.destroy();

    expect(TestBed.inject(PageHead).page()?.title).toBe('Next');
  });
});
