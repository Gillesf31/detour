import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

// The built site, served like a static host (see tools/site/serve.mjs), so
// tests read the prerendered pages crawlers get. BASE_URL can point at a
// deployed copy instead.
const baseURL = process.env['BASE_URL'] || 'http://localhost:4300';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import 'dotenv/config';

/**
 * See https://playwright.dev/docs/test-configuration.
 *
 * Generated as a .mts file so Node forces ESM regardless of workspace
 * `type`. Playwright routes `.mts` through its ESM loader (dynamic import,
 * bypassing the pirates CJS-compile path), and Nx's native TS strip loads
 * `.mts` directly. Playwright's configLoader auto-discovers
 * `playwright.config.mts` via its extension list
 * (.ts/.js/.mts/.mjs/.cts/.cjs).
 */
export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './src' }),
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    baseURL,
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  // CI runners have two CPUs and no GPU: the map is drawn in software, and
  // after a zoom it can take more than the default 5 s to settle. A test
  // that zooms several times needs more than the default 30 s in all.
  expect: { timeout: process.env['CI'] ? 15_000 : 5_000 },
  timeout: process.env['CI'] ? 90_000 : 30_000,
  webServer: {
    command: 'pnpm exec nx run website:serve-static',
    url: 'http://localhost:4300',
    reuseExistingServer: true,
    cwd: workspaceRoot,
  },
  /*
   * An untagged journey runs on a phone and a desktop viewport: keep that for
   * journeys whose layout differs. One that belongs to one layout, or behaves
   * the same on both, is tagged @phone-only (mobile-first) or @desktop-only
   * and left out of the other project, rather than skipped: skipped tests
   * still count when CI splits the tests into shards.
   */
  projects: [
    {
      name: 'phone',
      // The Pixel 7's 2.625× density makes CI draw the map in software at
      // about seven times the pixels, which doubles every phone test. Layout
      // and touch stay the phone's: same viewport, isMobile, hasTouch.
      use: { ...devices['Pixel 7'], deviceScaleFactor: 1 },
      grepInvert: /@desktop-only/,
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
      grepInvert: /@phone-only/,
    },
  ],
});
