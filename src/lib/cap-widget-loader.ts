import powUrl from '@cap.js/wasm/browser/cap_wasm_bg.wasm?url';
import hashwxUrl from '@cap.js/wasm/browser/hashwx.wasm?url';

/**
 * Serve cap-widget's WASM solvers from this site rather than letting the widget
 * fetch them from cdn.jsdelivr.net at runtime. The CSP blocks that CDN, so a
 * solver without a local URL means a contact form nobody can submit. Taking
 * both files from the installed package keeps them in step with the widget when
 * it is upgraded.
 *
 * Call from a client-only context (onMount) before rendering `<cap-widget>`.
 * The import is dynamic so this module is safe to import from an SSR'd
 * component.
 */
export async function loadCapWidget(): Promise<void> {
  window.CAP_CUSTOM_WASM_URL = powUrl;
  window.CAP_CUSTOM_HASHWX_URL = hashwxUrl;
  await import('cap-widget');
}
