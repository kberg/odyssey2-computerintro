import type {Readable, Writable} from 'node:stream';
import {text} from 'node:stream/consumers';
import type {Computer, StepResult} from '../core/computer.ts';
import {keyCode} from '../core/symbols.ts';
import {screenText} from './screen.ts';

/**
 * Runs without pausing, taking keys from the input. Line breaks aren't keys.
 * Prints the screen once the program stops, or wants a key after the last one.
 */
export async function runBatch(computer: Computer, input: Readable, output: Writable): Promise<StepResult> {
  const keys = Array.from(await text(input)).map(keyCode).filter((code) => code !== undefined);
  while (true) {
    const result = computer.step();
    if (result.kind === 'waiting') {
      const key = keys.shift();
      if (key !== undefined) {
        computer.pressKey(key);
        continue;
      }
    }
    if (result.kind === 'waiting' || result.kind === 'halted' || result.kind === 'illegal') {
      output.write(`${screenText(computer).trimEnd()}\n`);
      return result;
    }
  }
}
