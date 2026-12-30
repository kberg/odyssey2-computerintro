#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {Computer} from '../core/computer.ts';
import {assemble} from '../core/assembler.ts';
import {play} from './play.ts';
import {runBatch} from './batch.ts';
import {openBrowser, serve} from './serve.ts';

const DEFAULT_SPEED = 1000;

const USAGE = `Usage: oci run <program> [--web] [--speed <steps per second>]

Plays a Computer Intro! program in the terminal. Ctrl-C quits.
The default speed is ${DEFAULT_SPEED}.

  --web  Play it in the browser instead, with a debugger. It restarts whenever
         the file is saved.

If keys are piped in, it runs at full speed and prints the final screen:

  echo 78 | oci run samples/addition-b.oci
`;

/** A mistake in how the command was used, as opposed to a bug. */
class UsageError extends Error {}

function parseCommandLine(): {file: string; speed: number; web: boolean} | undefined {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        speed: {type: 'string', default: String(DEFAULT_SPEED)},
        web: {type: 'boolean', default: false},
        help: {type: 'boolean', short: 'h', default: false},
      },
    });
  } catch (e) {
    throw new UsageError((e as Error).message);
  }
  if (parsed.values.help) {
    return undefined;
  }
  const [command, file, ...rest] = parsed.positionals;
  if (command !== 'run' || file === undefined || rest.length > 0) {
    throw new UsageError('Expected: oci run <program>');
  }
  const speed = Number(parsed.values.speed);
  if (!Number.isFinite(speed) || speed <= 0) {
    throw new UsageError(`"${parsed.values.speed}" is not a speed`);
  }
  return {file, speed, web: parsed.values.web};
}

function loadProgram(file: string): Computer {
  const computer = new Computer();
  try {
    computer.load(assemble(readFileSync(file, 'utf8')));
  } catch (e) {
    throw new UsageError(`${file}: ${(e as Error).message}`);
  }
  return computer;
}

async function main(): Promise<number> {
  const args = parseCommandLine();
  if (args === undefined) {
    process.stdout.write(USAGE);
    return 0;
  }
  const computer = loadProgram(args.file);
  if (args.web) {
    const {url} = await serve(args.file, args.speed);
    process.stdout.write(`Playing ${args.file} at ${url}\nCtrl-C to quit\n`);
    openBrowser(url);
    return 0; // The server keeps the process alive.
  }
  const end = process.stdin.isTTY && process.stdout.isTTY ?
    await play(computer, args.speed, process.stdin, process.stdout) :
    await runBatch(computer, process.stdin, process.stdout);

  const step = String(computer.programCounter).padStart(2, '0');
  if (end.kind === 'halted') {
    process.stderr.write(`Halted at step ${step}\n`);
  } else if (end.kind === 'illegal') {
    const opcode = end.opcode.toString(16).toUpperCase().padStart(2, '0');
    process.stderr.write(`Stopped at step ${step}: ${opcode} is not an instruction\n`);
    return 1;
  }
  return 0;
}

try {
  process.exitCode = await main();
} catch (e) {
  if (!(e instanceof UsageError)) {
    throw e;
  }
  process.stderr.write(`${e.message}\nTry: oci --help\n`);
  process.exitCode = 2;
}
