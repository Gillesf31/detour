import { TestBed } from '@angular/core/testing';
import { FieldError } from './field-error';

it('announces the supplied message with a decorative warning icon', () => {
  const fixture = TestBed.createComponent(FieldError);
  fixture.componentRef.setInput('message', 'Check this field');
  fixture.detectChanges();
  const alert: HTMLElement = fixture.nativeElement;
  expect(alert.getAttribute('role')).toBe('alert');
  expect(alert.textContent?.trim()).toBe('Check this field');
  expect(alert.querySelector('svg[aria-hidden=true]')).toBeTruthy();
});
