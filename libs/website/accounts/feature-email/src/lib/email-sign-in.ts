import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { FieldError } from '@detour/shared/ui-web';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  InvalidCode,
  NewCodeRequired,
  type VerifyCode,
} from '@detour/website/accounts/application';
import { CurrentVisitor, SESSION } from '@detour/website/accounts/data-access';

@Component({
  selector: 'dt-email-sign-in',
  imports: [FieldError, TranslocoPipe],
  templateUrl: './email-sign-in.html',
})
export class EmailSignIn {
  readonly context = input<'menu' | 'suggestion' | 'chat'>('suggestion');
  protected readonly visitor = inject(CurrentVisitor);
  private readonly session = inject(SESSION);
  private readonly injector = inject(Injector);
  private readonly destroyed = inject(DestroyRef);
  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly indicator = viewChild<ElementRef<HTMLElement>>('indicator');
  private readonly field =
    viewChild.required<ElementRef<HTMLInputElement>>('field');
  protected readonly supportsPasskeys =
    typeof PublicKeyCredential !== 'undefined' &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === 'function' &&
    typeof PublicKeyCredential.prototype.toJSON === 'function' &&
    typeof navigator.credentials?.get === 'function';
  protected get invitation() {
    if (this.context() === 'menu') return 'accounts.menu';
    return this.supportsPasskeys
      ? 'accounts.continueWithPasskey'
      : 'accounts.continue';
  }
  protected readonly email = signal('');
  protected readonly verify = signal<VerifyCode | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<
    'passkey' | 'email' | 'code' | 'restart' | 'unavailable' | null
  >(null);
  private attempt = 0;

  protected startedOutside = false;

  // The native backdrop and the dialog's padding share the same event target.
  protected onBackdrop(event: MouseEvent): boolean {
    const dialog = this.dialog().nativeElement;
    if (event.button !== 0 || event.target !== dialog) return false;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return (
      event.clientX < left ||
      event.clientX >= right ||
      event.clientY < top ||
      event.clientY >= bottom
    );
  }

  protected dismissFromBackdrop(event: MouseEvent) {
    const dismiss = this.startedOutside && this.onBackdrop(event);
    this.startedOutside = false;
    if (dismiss) this.cancel();
  }

  protected open() {
    this.dialog().nativeElement.showModal();
    this.field().nativeElement.focus();
  }

  protected cancel() {
    // A late response must not sign someone in after they cancelled.
    this.attempt++;
    this.dialog().nativeElement.close();
    this.field().nativeElement.value = '';
    this.email.set('');
    this.verify.set(null);
    this.error.set(null);
    this.busy.set(false);
  }

  protected async submit(event: Event, passkey = false) {
    event.preventDefault();
    if (this.busy()) return;
    const field = this.field().nativeElement;
    const value = field.value.trim();
    field.value = value;
    const verify = this.verify();
    if (!value || !field.validity.valid) {
      this.error.set(verify ? 'code' : 'email');
      field.focus();
      return;
    }
    if (!verify) {
      this.email.set(value);
      if (!passkey) return this.sendCode();
    }

    const attempt = ++this.attempt;
    this.busy.set(true);
    this.error.set(null);
    try {
      const visitor = verify
        ? await verify(value)
        : await this.usePasskey(value, attempt);
      if (this.destroyed.destroyed || attempt !== this.attempt) {
        void visitor.revoke().catch(() => undefined);
        return;
      }
      this.cancel();
      this.visitor.signIn(visitor);
      // The button that opened the dialog is gone. Focus the sign-in confirmation.
      afterNextRender(() => this.indicator()?.nativeElement.focus(), {
        injector: this.injector,
      });
    } catch (error) {
      if (this.destroyed.destroyed || attempt !== this.attempt) return;
      this.busy.set(false);
      if (error instanceof NewCodeRequired) {
        this.verify.set(null);
        field.value = this.email();
        this.error.set('restart');
        afterNextRender(() => this.field().nativeElement.focus(), {
          injector: this.injector,
        });
        return;
      }
      this.error.set(
        passkey
          ? 'passkey'
          : error instanceof InvalidCode
            ? 'code'
            : 'unavailable',
      );
      field.select();
    }
  }

  private async usePasskey(email: string, attempt: number) {
    const session = await this.session;
    if (!session || this.destroyed.destroyed || attempt !== this.attempt)
      throw new Error('Sign-in unavailable');
    return session.usePasskey(email);
  }

  protected async sendCode() {
    if (this.busy()) return;
    const attempt = ++this.attempt;
    this.busy.set(true);
    this.error.set(null);
    try {
      const session = await this.session;
      if (!session || this.destroyed.destroyed || attempt !== this.attempt)
        return;
      const verify = await session.requestCode(this.email());
      if (this.destroyed.destroyed || attempt !== this.attempt) return;
      this.field().nativeElement.value = '';
      this.verify.set(verify);
      afterNextRender(() => this.field().nativeElement.focus(), {
        injector: this.injector,
      });
    } catch {
      if (attempt === this.attempt) this.error.set('unavailable');
    } finally {
      if (attempt === this.attempt) this.busy.set(false);
    }
  }
}
