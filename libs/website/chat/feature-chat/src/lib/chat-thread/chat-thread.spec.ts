import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import type { Conversation } from '@detour/website/chat/application';
import { placeFixtures } from '@detour/website/places/adapters/testing';
import { ChatThread } from './chat-thread';

async function render(conversation: Conversation) {
  await TestBed.configureTestingModule({
    imports: [ChatThread],
    providers: [provideI18nTesting('en'), provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(ChatThread);
  fixture.componentRef.setInput('conversation', conversation);
  fixture.componentRef.setInput('places', placeFixtures);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

/** The texts of `element`, one space apart, in the order the page shows them. */
function textsOf(element: Element): string {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) {
    texts.push(
      walker.currentNode.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    );
  }
  return texts.filter(Boolean).join(' ');
}

/** Each exchange as the page shows it, oldest first. */
function exchanges(element: HTMLElement): string[] {
  return [...element.querySelectorAll('article')].map(textsOf);
}

describe('ChatThread', () => {
  it('shows each message with its answer under it, the newest last', async () => {
    const element = await render([
      {
        question: 'a walk',
        reply: { sentence: 'Climb for the view.', stops: ['test-lookout'] },
      },
      {
        question: 'and a swim',
        reply: { sentence: 'Then cool off.', stops: ['test-beach'] },
      },
    ]);

    expect(exchanges(element)).toEqual([
      'a walk Climb for the view. 1 Test lookout A view to test.',
      'and a swim Then cool off. 1 Test beach Sand for testing.',
    ]);
  });

  it("shows the visitor's message as they typed it, never as markup", async () => {
    const element = await render([
      { question: '<b>a walk</b>', reply: { stops: [] } },
    ]);

    expect(element.querySelector('b')).toBeNull();
    expect(exchanges(element)[0]).toContain('<b>a walk</b>');
  });
});
