import { existsSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { runDir } from './paths.ts';
import { compose } from './stack.ts';
import { git, sh } from './shell.ts';

/** The checks that must pass before the server may commit and push (docs/flows/SAFETY.md). */

interface Service {
  environment?: Record<string, string | null>;
  env_file?: unknown;
  volumes?: { type: string; source: string; target: string }[];
  networks?: Record<string, unknown>;
  ports?: { host_ip?: string; published?: string }[];
  extra_hosts?: unknown;
}
interface Config {
  services: Record<string, Service>;
  networks: Record<string, { internal?: boolean }>;
}

const FORBIDDEN_PORTS = new Set(['8300', '8325', '1325', '5373', '8025', '1025']);
const MUST_BE_EMPTY = [
  'UMAMI_API_URL',
  'S3_ENDPOINT',
  'S3_BUCKET',
  'S3_ACCESS_KEY',
  'S3_SECRET_KEY',
];
const ADDRESS = /[^\s<>"']+@[^\s<>"']+\.[a-z]{2,}/gi;

/** Before the start: what compose would mount, open and pass on, and where git would push. */
export function preflight(): string[] {
  const root = realpathSync(runDir());
  const problems: string[] = [];
  const config = JSON.parse(
    compose(['config', '--format', 'json'], { GIT_ENABLED: 'true', COMMONS_GIT_ENABLED: 'true' }),
  ) as Config;

  if (config.networks.closed?.internal !== true)
    problems.push('the closed network is not internal');
  for (const [name, service] of Object.entries(config.services)) {
    if (service.env_file) problems.push(`${name}: loads an env file`);
    if (service.extra_hosts) problems.push(`${name}: maps extra hosts`);
    for (const volume of service.volumes ?? []) {
      const source = existsSync(volume.source) ? realpathSync(volume.source) : volume.source;
      if (volume.type !== 'bind' || !source.startsWith(`${root}${path.sep}`))
        problems.push(`${name}: mounts ${volume.source}, outside the run folder`);
    }
    for (const network of Object.keys(service.networks ?? {}))
      if (network !== 'closed' && name !== 'gateway')
        problems.push(`${name}: is on the network ${network}`);
    for (const port of service.ports ?? []) {
      if (port.host_ip !== '127.0.0.1') problems.push(`${name}: listens beyond this Mac`);
      if (FORBIDDEN_PORTS.has(port.published ?? ''))
        problems.push(`${name}: port ${port.published}`);
    }
    const env = service.environment ?? {};
    for (const key of MUST_BE_EMPTY) if (env[key]) problems.push(`${name}: ${key} is set`);
    for (const [key, value] of Object.entries(env))
      for (const address of value?.match(ADDRESS) ?? [])
        if (!address.endsWith('@example.org'))
          problems.push(`${name}: ${key} holds a real address`);
    if (JSON.stringify(env).includes('dennisbakhuis.nl'))
      problems.push(`${name}: knows the address of the live site`);
  }

  for (const name of ['content', 'commons']) {
    const copy = path.join(root, name);
    const remotes = git(copy, 'remote', '-v').split('\n').filter(Boolean);
    if (!remotes.length) problems.push(`${name}: has no local remote`);
    for (const remote of remotes)
      if (!remote.split(/\s+/)[1]!.startsWith('/data/remotes/'))
        problems.push(`${name}: ${remote}`);
    const hooks = path.join(copy, '.git/hooks');
    if (existsSync(hooks) && readdirSync(hooks).some((file) => !file.endsWith('.sample')))
      problems.push(`${name}: has git hooks`);
    if (existsSync(path.join(copy, '.gitmodules'))) problems.push(`${name}: has submodules`);
    const bare = path.join(root, 'remotes', `${name}.git`);
    if (git(bare, 'remote')) problems.push(`${name}.git: has a remote of its own`);
  }
  const people = sh('sh', [
    '-c',
    `grep -rhoE '^email: *.+' "$0" || true`,
    path.join(root, 'content/people'),
  ]);
  for (const line of people.split('\n').filter(Boolean))
    if (!/@example\.org['"]?\s*$/.test(line))
      problems.push('a buddy in the copy has a real address');
  return problems;
}

/** After the start: a call to the internet from inside must fail. */
export function provesOffline(): string[] {
  const problems: string[] = [];
  const probes: [string, string[]][] = [
    ['server', ['python', '-c', "import socket; socket.create_connection(('1.1.1.1', 443), 3)"]],
    [
      'site',
      [
        ...['node', '-e'],
        "require('net').connect({host:'1.1.1.1',port:443,timeout:3000}).on('connect',()=>process.exit(0)).on('timeout',()=>process.exit(1)).on('error',()=>process.exit(1))",
      ],
    ],
  ];
  for (const [service, command] of probes) {
    try {
      compose(['exec', '-T', service, ...command]);
      problems.push(`${service}: can reach the internet`);
    } catch (error) {
      if (/is not running|no such service/i.test((error as Error).message))
        problems.push(`${service}: is not running`);
    }
  }
  return problems;
}
