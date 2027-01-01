import { TestBed } from '@angular/core/testing';
import { EmailField } from './email-field';

function render() {
  const fixture = TestBed.createComponent(EmailField);
  fixture.componentRef.setInput('fieldId', 'reply');
  fixture.componentRef.setInput('label', 'Email');
  fixture.componentRef.setInput('hint', 'Used for replies');
  fixture.detectChanges();
  const page: HTMLElement = fixture.nativeElement;
  const field = page.querySelector('input');
  if (!field) throw new Error('Missing email input');
  return { fixture, page, field };
}
describe('EmailField', () => {
  it('displays the supplied email and reports edits without trimming or validating', () => {
    const { fixture, field, page } = render();
    fixture.componentRef.setInput('value', 'me@example.ca');
    fixture.detectChanges();
    expect(field.type).toBe('email');
    expect(field.autocomplete).toBe('email');
    expect(field.required).toBe(true);
    expect(field.labels?.[0].textContent).toContain('Email');
    expect(field.value).toBe('me@example.ca');
    const changed = vi.fn();
    fixture.componentInstance.valueChange.subscribe(changed);
    field.value = 'Marie@';
    field.dispatchEvent(new Event('input'));
    expect(changed).toHaveBeenCalledWith('Marie@');
    expect(page.querySelector('[role=alert]')).toBeNull();
  });
  it('connects the error and hint to this field and removes only the error on correction', () => {
    const { fixture, page, field } = render();
    fixture.componentRef.setInput('error', 'Check your address');
    fixture.detectChanges();
    fixture.componentInstance.focus();
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe(
      'reply-error reply-hint',
    );
    expect(page.querySelector('#reply-error')?.textContent).toContain(
      'Check your address',
    );
    expect(page.querySelector('#reply-hint')?.textContent).toContain(
      'Used for replies',
    );
    fixture.componentRef.setInput('error', null);
    fixture.detectChanges();
    expect(field.getAttribute('aria-describedby')).toBe('reply-hint');
    expect(page.querySelector('[role=alert]')).toBeNull();
  });
});
