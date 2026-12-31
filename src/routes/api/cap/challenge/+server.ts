import { error } from '@sveltejs/kit';
import { generateChallenge } from 'capjs-core';
import type { RequestHandler } from './$types';
import { isCapEnabled, getCapSecret } from '#lib/server/cap.js';
import { capLimiter } from '#lib/server/rate-limiter.js';

export const prerender = false;

export const POST: RequestHandler = async (event) => {
  if (!isCapEnabled()) {
    error(404, 'Cap is not enabled on this server');
  }

  if (await capLimiter.isLimited(event)) {
    error(429, 'too many requests');
  }

  try {
    const challenge = await generateChallenge(getCapSecret());
    return Response.json(challenge);
  } catch (err) {
    console.error('cap challenge generation failed', err);
    error(500, 'failed to generate challenge');
  }
};
