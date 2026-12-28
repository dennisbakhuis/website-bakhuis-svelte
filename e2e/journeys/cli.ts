import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { Lane } from './types.ts';
import { REPORTS_DIR } from './support/paths.ts';
import { preflight, provesOffline } from './support/preflight.ts';
import { buildImages, prepareRun, removeCopies, startStack, stopStack } from './support/stack.ts';

/** `pnpm journeys <command>`: see docs/flows/TEST-CYCLE.md. */

const CURRENT = path.join(REPORTS_DIR, 'current-stack');
const SELECTION = ['select', 'status', 'coverage', 'content', 'finding'];

function stamp(): string {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
}

/** Copies, images, checks, containers. Stops everything again when a check fails. */
export function up(build = true): string {
  const dir = path.join(REPORTS_DIR, 'stacks', stamp());
  mkdirSync(dir, { recursive: true });
  process.env.RUN_DIR = dir;
  try {
    prepareRun();
    if (build) buildImages();
    const before = preflight();
    if (before.length) throw new Error(`preflight:\n- ${before.join('\n- ')}`);
    startStack();
    const after = provesOffline();
    if (after.length) throw new Error(`preflight:\n- ${after.join('\n- ')}`);
  } catch (error) {
    down();
    throw error;
  }
  writeFileSync(CURRENT, dir);
  return dir;
}

export function down(): void {
  stopStack();
  if (process.env.RUN_DIR && existsSync(process.env.RUN_DIR)) removeCopies();
  rmSync(CURRENT, { force: true });
}

async function main([command = '', ...args]: string[]): Promise<number> {
  if (SELECTION.includes(command)) {
    const { runSelectionCommand } = await import('./selection/main.ts');
    return runSelectionCommand(command, args);
  }
  if (!process.env.RUN_DIR && existsSync(CURRENT)) {
    const { readFileSync } = await import('node:fs');
    process.env.RUN_DIR = readFileSync(CURRENT, 'utf8').trim();
  }
  switch (command) {
    case 'up':
      console.log(up(!args.includes('--no-build')));
      return 0;
    case 'down':
      down();
      return 0;
    case 'preflight': {
      const problems = [...preflight(), ...provesOffline()];
      console.log(problems.length ? `not safe:\n- ${problems.join('\n- ')}` : 'preflight ok');
      return problems.length ? 1 : 0;
    }
    case 'run':
    case 'try': {
      const { values, positionals } = parseArgs({
        args,
        allowPositionals: true,
        options: {
          lane: { type: 'string' },
          run: { type: 'string' },
          all: { type: 'boolean' },
          flow: { type: 'string', multiple: true },
        },
      });
      const lane = values.lane as Lane;
      if (!['chrome', 'ios', 'safari'].includes(lane)) throw new Error('give --lane <lane>');
      const { runLane, tryLane } = await import('./support/lane-run.ts');
      if (command === 'try') return tryLane(lane, positionals);
      if (existsSync(CURRENT)) throw new Error('a stack is up already: pnpm journeys down');
      return runLane(
        lane,
        values.run ?? stamp(),
        { up, down },
        { all: values.all, flows: values.flow },
      );
    }
    case 'report': {
      const { writeReport } = await import('./support/report.ts');
      console.log(writeReport(args[0]!));
      return 0;
    }
    case 'record':
      return (await import('./support/record.ts')).record(args);
    default:
      console.error(
        'pnpm journeys up | down | preflight | select | run --lane <lane> [--run <id>] | try --lane <lane> [act] | report <run> | record | status | coverage | content update | finding close <id> --reason <text>',
      );
      return 2;
  }
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
