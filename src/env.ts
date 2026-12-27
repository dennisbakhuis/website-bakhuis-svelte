import { defineEnvVars } from '@sveltejs/kit/env';

/*
 * Every variable the site reads, from `$app/env/private` or `$app/env/public`.
 * SvelteKit reads them when the server starts, so one image serves both
 * dennisbakhuis.nl and dev.dennisbakhuis.nl.
 *
 * All of them are optional here on purpose: a fresh clone has to run without a
 * .env, and what production requires depends on the hostname. That check is the
 * boot guard in src/lib/server/cap.ts. What each variable does is described in
 * .env.example.
 */
const optional = (value: string | undefined) => value;

const secret = { schema: optional };
const shared = { public: true, schema: optional };

export const variables = defineEnvVars({
  PUBLIC_SITE_URL: shared,
  BACKEND_URL: secret,

  CAP_ENABLED: secret,
  CAP_SECRET: secret,
  CAP_DUMMY_MODE: secret,
  PUBLIC_CAP_ENABLED: shared,
  PUBLIC_CAP_API_ENDPOINT: shared,

  SMTP_HOST: secret,
  SMTP_PORT: secret,
  SMTP_SECURE: secret,
  SMTP_USERNAME: secret,
  SMTP_PASSWORD: secret,
  SMTP_FROM_EMAIL: secret,
  SMTP_TO_EMAIL: secret,

  UMAMI_API_URL: secret,
  UMAMI_WEBSITE_ID: secret,
  UMAMI_TIMEOUT_MS: secret,
  UMAMI_DEBUG: secret,

  E2E_DISABLE_RATE_LIMITER: secret,
});
