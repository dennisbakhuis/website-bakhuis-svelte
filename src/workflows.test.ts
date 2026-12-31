/** What the GitHub workflows are allowed to do. */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = '.github/workflows';
const workflows = readdirSync(DIR).map(
  (name) => [name, readFileSync(`${DIR}/${name}`, 'utf8')] as const,
);
const read = (name: string) => readFileSync(`${DIR}/${name}`, 'utf8');

/** The text of one job, up to the next one. */
function job(workflow: string, name: string): string {
  const after = workflow.split(`\n  ${name}:\n`)[1];
  return after.split(/\n {2}[\w-]+:\n/)[0];
}

describe.each(workflows)('%s', (_name, text) => {
  it('pins every action to a commit', () => {
    const uses = [...text.matchAll(/^\s*(?:- )?uses: (.*)$/gm)].map((match) => match[1]);
    for (const use of uses) expect(use).toMatch(/^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  });

  it('pipes no download into a shell', () => {
    expect(text.replace(/\\\n/g, ' ')).not.toMatch(/(curl|wget)[^\n]*\|\s*(sudo\s+)?(ba)?sh\b/);
  });

  it('states what its token may do', () => {
    expect(text).toMatch(/^permissions:/m);
  });
});

describe('docker-publish.yml', () => {
  const text = read('docker-publish.yml');

  it('lets only the build write packages', () => {
    expect(text).toContain('\npermissions: {}\n');
    expect(job(text, 'build-and-push')).toContain('packages: write');
    expect(job(text, 'deploy')).toContain('    permissions: {}\n');
  });

  it('caches no builder layers', () => {
    expect(text).toContain('cache-to: type=gha,mode=min');
  });

  it('checks the NetBird release before installing it', () => {
    const deploy = job(text, 'deploy');
    expect(deploy).toMatch(/NETBIRD_SHA256: [0-9a-f]{64}\n/);
    expect(deploy.indexOf('sha256sum --check')).toBeGreaterThan(-1);
    expect(deploy.indexOf('sha256sum --check')).toBeLessThan(deploy.indexOf('dpkg -i'));
  });
});

describe('pr-source-gate.yml', () => {
  const script = job(read('pr-source-gate.yml'), 'guard').split('run: |\n')[1];

  const passes = (ref: string, repo: string) => {
    try {
      execFileSync('bash', ['-e', '-c', script], {
        env: {
          PATH: process.env.PATH,
          HEAD_REF: ref,
          HEAD_REPO: repo,
          GITHUB_REPOSITORY: 'owner/site',
        },
        stdio: 'ignore',
      });
      return true;
    } catch {
      return false;
    }
  };

  it('passes only the dev branch of this repository', () => {
    expect(passes('dev', 'owner/site')).toBe(true);
    expect(passes('dev', 'someone/site')).toBe(false);
    expect(passes('dev', '')).toBe(false);
    expect(passes('feature/x', 'owner/site')).toBe(false);
  });
});
