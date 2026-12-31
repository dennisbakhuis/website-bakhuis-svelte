import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { runDir } from './paths.ts';

/** The site routes and API paths asked for between two moments, from the gateway's log. */
export function requestsBetween(from: number, to: number): string[] {
  const paths = new Set<string>();
  for (const name of ['browser.log', 'site.log']) {
    const file = path.join(runDir(), 'logs', name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      if (!line) continue;
      const entry = JSON.parse(line) as { ts: number; request?: { uri: string } };
      const at = entry.ts * 1000;
      if (at < from || at > to || !entry.request) continue;
      const asked = entry.request.uri.split('?')[0]!;
      if (!asked.startsWith('/_app/')) paths.add(asked);
    }
  }
  return [...paths].sort();
}
