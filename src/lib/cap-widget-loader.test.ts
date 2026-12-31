import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { atWidgetEvaluation } = vi.hoisted(() => ({
  atWidgetEvaluation: { pow: undefined as unknown, hashwx: undefined as unknown },
}));

vi.mock('cap-widget', () => {
  atWidgetEvaluation.pow = window.CAP_CUSTOM_WASM_URL;
  atWidgetEvaluation.hashwx = window.CAP_CUSTOM_HASHWX_URL;
  return {};
});

import { loadCapWidget } from './cap-widget-loader.js';

function clearGlobals() {
  Reflect.deleteProperty(window, 'CAP_CUSTOM_WASM_URL');
  Reflect.deleteProperty(window, 'CAP_CUSTOM_HASHWX_URL');
}

beforeEach(clearGlobals);
afterEach(clearGlobals);

describe('loadCapWidget', () => {
  it('points the widget at the self-hosted wasm files before it is evaluated', async () => {
    await loadCapWidget();

    expect(atWidgetEvaluation.pow).toMatch(/^\/.*cap_wasm_bg.*\.wasm/);
    expect(atWidgetEvaluation.hashwx).toMatch(/^\/.*hashwx.*\.wasm/);
  });
});

describe('installed widget', () => {
  const widget = readFileSync('node_modules/cap-widget/src/cap.js', 'utf8');

  it('asks for no wasm file the loader does not serve', () => {
    const asked = [...widget.matchAll(/"([\w.]+\.wasm)", "(\w+)"/g)].map((m) => [m[1], m[2]]);
    expect(asked.sort()).toEqual([
      ['cap_wasm_bg.wasm', 'CAP_CUSTOM_WASM_URL'],
      ['hashwx.wasm', 'CAP_CUSTOM_HASHWX_URL'],
    ]);
    expect(widget.match(/[\w.]+\.wasm\b/g)).toHaveLength(asked.length);
  });

  it('expects the wasm version that is installed', () => {
    const { version } = JSON.parse(readFileSync('node_modules/@cap.js/wasm/package.json', 'utf8'));
    expect(widget).toContain(`WASM_VERSION = "${version}"`);
  });
});
