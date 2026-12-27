/** This site's dive log bound to its backend; server only. */
import { BACKEND_URL } from '$app/env/private';
import { createDivelog } from '@divelog/kit/server';
import { divelogConfig } from '#lib/divelog-config.js';

export const divelog = createDivelog({
  backendUrl: () => BACKEND_URL ?? 'http://localhost:8300',
  config: divelogConfig,
});
