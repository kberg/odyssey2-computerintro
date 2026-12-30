import {readdirSync, readFileSync} from 'node:fs';
import {Computer} from '../src/core/computer.ts';
import {assemble} from '../src/core/assembler.ts';
import {keyCode, symbolText} from '../src/core/symbols.ts';

/** Returns the name of every sample, without the extension. */
export function sampleNames(): string[] {
  return readdirSync(new URL('../samples', import.meta.url))
    .filter((file) => file.endsWith('.oci'))
    .map((file) => file.replace('.oci', ''));
}

export function readSample(name: string): Uint8Array {
  return assemble(readFileSync(new URL(`../samples/${name}.oci`, import.meta.url), 'utf8'));
}

/** Makes a random source that causes RND to load each of these numbers in turn. */
export function sequence(...values: number[]): () => number {
  let i = 0;
  return () => (values[i++ % values.length]! + 0.5) / 100;
}

/** Runs a program, and types at it. */
export class Driver {
  readonly computer: Computer;
  buzzes = 0;

  constructor(program: Uint8Array, random?: () => number) {
    this.computer = new Computer(random ? {random} : {});
    this.computer.load(program);
  }

  static sample(name: string, random?: () => number): Driver {
    return new Driver(readSample(name), random);
  }

  static source(source: string, random?: () => number): Driver {
    return new Driver(assemble(source), random);
  }

  /** Runs until the program needs a key or stops, and returns which. */
  run(maxSteps = 100_000): string {
    for (let i = 0; i < maxSteps; i++) {
      const result = this.computer.step();
      if (result.kind === 'buzz') {
        this.buzzes++;
      } else if (result.kind !== 'ran' && result.kind !== 'output') {
        return result.kind;
      }
    }
    throw new Error(`Still running after ${maxSteps} steps`);
  }

  /** Types each character once the program is ready for it, then runs on. */
  type(text: string): this {
    for (const char of text) {
      const state = this.run();
      const code = keyCode(char);
      if (code === undefined || !this.computer.pressKey(code)) {
        throw new Error(`Can't type "${char}" while ${state}`);
      }
    }
    this.run();
    return this;
  }

  get screen(): string {
    return Array.from(this.computer.screen, symbolText).join('');
  }
}
