import { TestBed } from '@angular/core/testing';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import {
  InvalidCode,
  NewCodeRequired,
  type SignedInVisitor,
  type VerifyCode,
} from '@detour/website/accounts/application';
import { CurrentVisitor, SESSION } from '@detour/website/accounts/data-access';
import { EmailSignIn } from './email-sign-in';

describe('the optional email invitation', () => {
  const signedIn = () => ({
    accessToken: 'access',
    expiresIn: 3600,
    revoke: vi.fn().mockResolvedValue(undefined),
  });
  async function render(language: 'fr' | 'en' = 'en') {
    const verify = vi.fn<VerifyCode>().mockResolvedValue(signedIn());
    const usePasskey = vi.fn().mockResolvedValue(signedIn());
    const requestCode = vi.fn().mockResolvedValue(verify);
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting(language),
        {
          provide: SESSION,
          useValue: Promise.resolve({ requestCode, usePasskey }),
        },
      ],
    });
    const fixture = TestBed.createComponent(EmailSignIn);
    const root: HTMLElement = fixture.nativeElement;
    const visitor = TestBed.inject(CurrentVisitor);
    await fixture.whenStable();
    const dialog = root.querySelector('dialog');
    if (!dialog) throw new Error('Missing sign-in dialog');
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };
    const button = (label: string) => {
      const match = [...root.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === label,
      );
      if (!match) throw new Error('Missing button ' + label);
      return match;
    };
    const press = async (label: string) => {
      button(label).click();
      await fixture.whenStable();
    };
    const enter = async (value: string) => {
      const field = dialog.querySelector('input');
      if (!field) throw new Error('Missing entry field');
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return {
      root,
      dialog,
      fixture,
      visitor,
      press,
      button,
      enter,
      verify,
      requestCode,
      usePasskey,
    };
  }

  it.each([
    [
      'fr',
      'Créer un compte ou se connecter',
      'Vos suggestions restent anonymes.',
    ],
    ['en', 'Create an account or sign in', 'Your suggestions stay anonymous.'],
  ] as const)(
    'explains menu registration in %s',
    async (language, title, notice) => {
      const { fixture, press, dialog } = await render(language);
      fixture.componentRef.setInput('context', 'menu');
      await fixture.whenStable();
      await press(title);
      expect(dialog.textContent).toContain(notice);
    },
  );

  it.each([
    ['fr', 'Mon compte'],
    ['en', 'My account'],
  ] as const)(
    'shows a lasting account heading in the %s menu',
    async (language, title) => {
      const { fixture, root, visitor } = await render(language);
      fixture.componentRef.setInput('context', 'menu');
      visitor.signIn(signedIn());
      await fixture.whenStable();
      expect(root.querySelector('[role="status"]')?.textContent).toContain(
        title,
      );
    },
  );

  afterEach(() => vi.unstubAllGlobals());

  it('keeps the address and email fallback when the passkey is cancelled', async () => {
    vi.stubGlobal(
      'PublicKeyCredential',
      class {
        static parseRequestOptionsFromJSON = vi.fn();
        static parseCreationOptionsFromJSON = vi.fn();
        toJSON() {
          return {};
        }
      },
    );
    vi.stubGlobal('navigator', {
      credentials: { create: vi.fn(), get: vi.fn() },
    });
    const { press, enter, usePasskey, requestCode, visitor } = await render();
    usePasskey.mockRejectedValueOnce(new Error('cancelled'));
    await press('Continue with email or a passkey');
    await enter('marie@example.com');
    await press('Use a passkey');
    expect(usePasskey).toHaveBeenCalledWith('marie@example.com');
    expect(visitor.signedIn()).toBe(false);
    expect(requestCode).not.toHaveBeenCalled();
    await press('Send code');
    expect(requestCode).toHaveBeenCalledWith('marie@example.com');
  });

  it.each(['fr', 'en'] as const)(
    'keeps suggestion advice out of other invitations in %s',
    async (language) => {
      const { root, fixture, visitor } = await render(language);
      fixture.componentRef.setInput('context', 'chat');
      await fixture.whenStable();
      expect(root.textContent).not.toContain('suggestion');
      visitor.signIn(signedIn());
      visitor.expire('access');
      await fixture.whenStable();
      expect(root.textContent).not.toContain('suggestion');
    },
  );

  it.each([
    [
      'en',
      'Send anonymously now, or sign in to link this suggestion to your account by default.',
    ],
    [
      'fr',
      'Envoyez votre suggestion de façon anonyme ou connectez-vous pour la lier par défaut à votre compte.',
    ],
  ] as const)(
    'explains both choices before sign-in in %s',
    async (language, explanation) => {
      const { root } = await render(language);
      expect(root.textContent).toContain(explanation);
    },
  );

  it.each([
    [
      'en',
      'Continue with email',
      'create an account',
      'Send code',
      'Verify code',
      'Signed in',
      'Sign out',
    ],
    [
      'fr',
      'Continuer par courriel',
      'créer un compte',
      'Envoyer le code',
      'Vérifier le code',
      'Connexion réussie',
      'Se déconnecter',
    ],
  ] as const)(
    'explains the single flow in %s and only shows an indicator after success',
    async (lang, invite, notice, send, confirm, indicator, logout) => {
      const {
        root,
        dialog,
        press,
        enter,
        requestCode,
        verify,
        visitor,
        fixture,
      } = await render(lang);
      await press(invite);
      expect(dialog.textContent).toContain(notice);
      expect(requestCode).not.toHaveBeenCalled();
      await enter('marie@example.com');
      await press(send);
      expect(requestCode).toHaveBeenCalledExactlyOnceWith('marie@example.com');
      await enter(' 123456 ');
      await press(confirm);
      expect(verify).toHaveBeenCalledExactlyOnceWith('123456');
      expect(visitor.signedIn()).toBe(true);
      expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe(
        indicator,
      );
      expect(document.activeElement).toBe(root.querySelector('[role=status]'));
      expect(root.textContent).not.toContain(logout);
      expect(root.textContent).not.toContain(invite);
      visitor.signOut();
      await fixture.whenStable();
      expect(root.textContent).toContain(invite);
    },
  );

  it.each([
    [
      'en',
      'Your session expired. Sign in again to link your suggestion or send it anonymously.',
    ],
    [
      'fr',
      'Votre session a expiré. Reconnectez-vous pour lier votre suggestion à votre compte ou envoyez-la de façon anonyme.',
    ],
  ] as const)(
    'explains both ways to recover from expiry in %s',
    async (language, explanation) => {
      const { root, visitor, fixture } = await render(language);
      visitor.signIn(signedIn());
      visitor.expire('access');
      await fixture.whenStable();
      expect(root.querySelector('[role=alert]')?.textContent?.trim()).toBe(
        explanation,
      );
    },
  );

  it('only dismisses a click that starts and ends outside the dialog', async () => {
    const { dialog } = await render();
    dialog.showModal();
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 300, 400),
    );
    const send = (type: string, x: number) =>
      dialog.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: 50 }));
    send('pointerdown', 30);
    send('click', 10);
    expect(dialog.open).toBe(true);
    send('pointerdown', 10);
    send('click', 30);
    expect(dialog.open).toBe(true);
    send('pointerdown', 10);
    send('click', 10);
    expect(dialog.open).toBe(false);
  });

  it('lets visitors correct the email, retry a code and cancel with the fields cleared', async () => {
    const { dialog, press, enter, requestCode, verify, visitor } =
      await render();
    await press('Continue with email');
    await enter('bad');
    await press('Send code');
    expect(requestCode).not.toHaveBeenCalled();
    expect(dialog.querySelector('[role=alert]')).toBeTruthy();
    await enter('marie@example.com');
    await press('Send code');
    verify.mockRejectedValueOnce(new InvalidCode());
    await enter('888888');
    await press('Verify code');
    expect(dialog.querySelector('[role=alert]')?.textContent).toContain('code');
    expect(visitor.signedIn()).toBe(false);
    await press('Cancel');
    expect(dialog.open).toBe(false);
    await press('Continue with email');
    expect(dialog.querySelector('input')?.value).toBe('');
    expect(dialog.querySelector('[role=alert]')).toBeNull();
  });

  it('allows a fresh code after an interrupted request or an expired code', async () => {
    const { dialog, press, enter, requestCode } = await render();
    requestCode.mockRejectedValueOnce(new Error('offline'));
    await press('Continue with email');
    await enter('marie@example.com');
    await press('Send code');
    expect(dialog.querySelector('[role=alert]')).toBeTruthy();
    await press('Send code');
    await press('Send a new code');
    expect(requestCode).toHaveBeenCalledTimes(3);
  });

  it('keeps the email and offers a new code instead of retrying an expired session', async () => {
    const { dialog, press, enter, requestCode, verify, visitor } =
      await render();
    await press('Continue with email');
    await enter('marie@example.com');
    await press('Send code');
    verify.mockRejectedValueOnce(new NewCodeRequired());
    await enter('123456');
    await press('Verify code');
    expect(visitor.signedIn()).toBe(false);
    expect(dialog.querySelector('[role=alert]')?.textContent).toContain(
      'new code',
    );
    expect(dialog.querySelector('input')?.value).toBe('marie@example.com');
    expect(requestCode).toHaveBeenCalledTimes(1);
    await press('Send code');
    expect(requestCode).toHaveBeenCalledTimes(2);
    await enter('654321');
    await press('Verify code');
    expect(visitor.signedIn()).toBe(true);
  });

  it('ignores a verification that finishes after cancellation', async () => {
    const { fixture, press, enter, verify, visitor } = await render();
    let finish: (visitor: SignedInVisitor) => void = () => {
      throw new Error('Unexpected verification');
    };
    verify.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await press('Continue with email');
    await enter('marie@example.com');
    await press('Send code');
    await enter('123456');
    await press('Verify code');
    await press('Cancel');
    const late = signedIn();
    finish(late);
    await fixture.whenStable();
    expect(visitor.signedIn()).toBe(false);
    expect(late.revoke).toHaveBeenCalledOnce();
  });
});
