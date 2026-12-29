import { parseArgs } from 'node:util';
import { takeSnapshot } from '../selection/fingerprint.ts';
import { DEFAULT_ROOTS } from '../selection/main.ts';
import {
  openFinding,
  recordCycle,
  recordDesignReview,
  recordDocCheck,
  recordFirstUse,
  recordStage,
  setWaiting,
} from '../selection/state.ts';
import type { Lane } from '../types.ts';

/** `pnpm journeys record <what>`: facts that no lane run produces. It cannot mark a flow as passed. */

export const RECORD_USAGE = `record stage <1-4>
record waiting <finding id> <recommendation>
record bug <id> --flow <id> --lane <lane> --title <text> --detail <text>
record doc-check <flow>...
record cycle <clean> <to run> <bugs> <waiting> <fixed> <editor tasks>
record first-use <task or story> --device phone|mac --agent <name> --actions <n> [--failed] [--notes <text>]
record review --agent <name> [--major <text>]...`;

export function record([what, ...args]: string[]): number {
  const file = DEFAULT_ROOTS.state;
  const snapshot = () => takeSnapshot(DEFAULT_ROOTS);
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      flow: { type: 'string' },
      lane: { type: 'string' },
      title: { type: 'string' },
      detail: { type: 'string' },
      agent: { type: 'string' },
      device: { type: 'string' },
      actions: { type: 'string' },
      failed: { type: 'boolean' },
      notes: { type: 'string' },
      major: { type: 'string', multiple: true },
    },
  });
  switch (what) {
    case 'stage':
      recordStage(file, Number(positionals[0]) as 1);
      return 0;
    case 'waiting':
      setWaiting(file, positionals[0]!, positionals.slice(1).join(' '));
      return 0;
    case 'bug':
      openFinding(file, {
        id: positionals[0]!,
        lane: values.lane as Lane,
        role: 'approved by Dennis',
        flows: [values.flow!],
        step: '-',
        severity: 'bug',
        category: 'functional',
        title: values.title!,
        detail: values.detail ?? '',
        status: 'open',
        foundIn: 'by hand',
      });
      return 0;
    case 'doc-check': {
      const now = snapshot();
      positionals.forEach((flow) => recordDocCheck(file, flow, now));
      return 0;
    }
    case 'cycle': {
      const [clean, toRun, bugs, waiting, fixed, editorTasks] = positionals.map(Number);
      console.log(
        recordCycle(file, {
          clean: clean!,
          toRun: toRun!,
          bugs: bugs!,
          waiting: waiting!,
          fixed: fixed!,
          editorTasks: editorTasks!,
        }),
      );
      return 0;
    }
    case 'first-use': {
      if (values.device !== 'phone' && values.device !== 'mac')
        throw new Error('give --device phone or --device mac');
      const now = snapshot();
      recordFirstUse(
        file,
        {
          task: positionals[0]!,
          device: values.device,
          agent: values.agent ?? '',
          passed: !values.failed,
          actions: Number(values.actions),
          notes: values.notes,
        },
        now,
        now,
      );
      return 0;
    }
    case 'review': {
      const now = snapshot();
      recordDesignReview(file, { agent: values.agent ?? '', major: values.major ?? [] }, now, now);
      return 0;
    }
    default:
      console.error(RECORD_USAGE);
      return 2;
  }
}
