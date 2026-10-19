import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Shell } from './shell';

@Component({ template: 'Routed page' })
class RoutedPage {}

describe('Shell', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [Shell],
      providers: [provideRouter([{ path: '', component: RoutedPage }])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Shell);
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the site title', async () => {
    const element = await render();

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(
      'Discover Places in Brome-Missisquoi',
    );
  });

  it('shows the page the route points to', async () => {
    const element = await render();

    expect(element.textContent).toContain('Routed page');
  });
});
