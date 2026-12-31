import type { Page } from '@playwright/test';

export async function standInForEmail(page: Page) {
  await page.route('**/data/accounts.json', (route) =>
    route.fulfill({ json: { clientId: 'detourtest' } }),
  );
  const actions: string[] = [];
  await page.route(
    'https://cognito-idp.ca-central-1.amazonaws.com/**',
    (route) => {
      const request = route.request();
      const action = request.headers()['x-amz-target']?.split('.').pop() ?? '';
      const answers: Record<string, unknown> = {
        SignUp: { UserConfirmed: false, Session: 'pending-sign-up' },
        ConfirmSignUp: { Session: 'confirmed-sign-up' },
        InitiateAuth: {
          AuthenticationResult: {
            AccessToken: 'test-access',
            ExpiresIn: 3600,
            RefreshToken: 'test-refresh',
          },
        },
        RevokeToken: {},
      };
      if (request.method() === 'OPTIONS')
        return route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'POST',
            'access-control-allow-headers': '*',
          },
        });
      actions.push(action);
      return route.fulfill({
        json: answers[action],
        headers: { 'access-control-allow-origin': '*' },
      });
    },
  );
  return actions;
}
