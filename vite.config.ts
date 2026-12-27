import { BLOG_EXTENSIONS, blogMarkdown } from '@blog/kit/config';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { CONTENT_DIR, CONTENT_KINDS } from './content.config.js';
import { crosslinks } from './src/lib/crosslinks.ts';

const APP_VERSION = readFileSync(new URL('VERSION', import.meta.url), 'utf8').trim();

/**
 * The posts come from outside this tree (CONTENT_DIR): refuse to start or
 * build without them rather than ship an empty blog, and watch the directory
 * so a new post shows up in `pnpm dev`.
 */
function content(): Plugin {
  return {
    name: 'site-content',
    configResolved() {
      const missing = CONTENT_KINDS.filter((kind) => !existsSync(join(CONTENT_DIR, kind)));
      const posts = CONTENT_KINDS.flatMap((kind) =>
        missing.includes(kind)
          ? []
          : readdirSync(join(CONTENT_DIR, kind)).filter((f) => f.endsWith('.md')),
      );
      if (missing.length === 0 && posts.length > 0) return;
      throw new Error(
        `No blog content in ${CONTENT_DIR} (${
          missing.length ? `missing ${missing.map((k) => `${k}/`).join(', ')}` : 'no posts'
        }). Check out the content repository next to this one ` +
          `(../website-bakhuis-content) or point CONTENT_DIR at its posts/ directory.`,
      );
    },
    configureServer(server) {
      server.watcher.add(CONTENT_DIR);
    },
  };
}

// In development the SvelteKit dev server fronts the FastAPI backend the same
// way Caddy does in production, so `/api/*` and `/media/*` are same-origin and
// the admin session cookie works without CORS.
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8300';

export default defineConfig({
  plugins: [
    content(),
    blogMarkdown({ crosslinks }),
    sveltekit({
      extensions: ['.svelte', ...BLOG_EXTENSIONS],
      preprocess: vitePreprocess(),
      adapter: adapter(),
      version: { name: APP_VERSION, pollInterval: 0 },
      // CSP: `mode: 'auto'` hashes SvelteKit's own inline bootstrap script in
      // production builds. Everything else, the map tiles included, is
      // first-party.
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          'script-src': ['self', 'wasm-unsafe-eval'],
          'worker-src': ['self', 'blob:'],
          'style-src': ['self', 'unsafe-inline'],
          'img-src': ['self', 'data:', 'blob:'],
          'connect-src': ['self'],
          'font-src': ['self'],
          'object-src': ['none'],
          'base-uri': ['self'],
          'form-action': ['self'],
          'frame-ancestors': ['none'],
        },
      },
    }),
  ],
  server: {
    port: 5373,
    strictPort: true,
    fs: { allow: [CONTENT_DIR] },
    proxy: {
      '/api/v1': { target: BACKEND_URL, changeOrigin: false },
      '/media': { target: BACKEND_URL, changeOrigin: false },
    },
  },
  preview: {
    port: 4373,
    strictPort: true,
  },
  // The CSP allows fonts and fetches from 'self' only, so a small font subset
  // or wasm file must stay a file rather than be inlined as a data: URI the
  // browser then refuses.
  build: {
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf|wasm)$/.test(file) ? false : undefined),
  },
  // Component tests mount Svelte in jsdom, which needs the browser build of
  // the runtime rather than the server one Vitest resolves by default.
  // Dedupe keeps one copy of these when the kits are linked from local
  // checkouts (pnpm overrides to link:../divelog, link:../blog): a second
  // @sveltejs/kit turns redirects into 500s, a second maplibre-gl breaks the
  // worker's class registry.
  resolve: {
    alias: { $content: CONTENT_DIR },
    dedupe: ['@sveltejs/kit', 'svelte', 'maplibre-gl'],
    ...(process.env.VITEST ? { conditions: ['browser'] } : {}),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.{test,spec}.{js,ts}'],
    setupFiles: ['src/test-setup.ts'],
    // Vite's SSR transform of the kit drops the JSON import attribute, so
    // world-atlas must go through Vite too instead of Node's own loader.
    server: { deps: { inline: ['world-atlas'] } },
    passWithNoTests: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      // Coverage is measured on the logic modules; Svelte components and
      // route glue (load functions, redirects, feeds) are exercised in the
      // browser and by E2E, not by unit tests.
      include: ['src/lib/**/*.ts'],
      exclude: [
        'src/**/*.{test,spec}.{ts,js}',
        'src/**/*.d.ts',
        'src/lib/paraglide/**',
        'src/lib/anim/**',
        'src/lib/cap-widget-loader.ts',
      ],
      thresholds: {
        'src/lib/**': {
          lines: 85,
          functions: 90,
          branches: 80,
          statements: 85,
        },
      },
    },
  },
});
