import {setTimeout as sleep} from 'node:timers/promises';
import type {ReadStream, WriteStream} from 'node:tty';
import type {Computer, StepResult} from '../core/computer.ts';
import {keyCode} from '../core/symbols.ts';
import {screenText} from './screen.ts';

const FRAMES_PER_SECOND = 60;
const BUZZ_MS = 1000;

const CTRL_C = '\x03';
const CTRL_D = '\x04';
const ESCAPE = '\x1b';
const BELL = '\x07';
const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';
const CLEAR_TO_END = '\x1b[K';

/** Keys that type a control character here, but have a code on the Odyssey 2. */
const CONTROL_KEYS: Readonly<Record<string, number>> = {
  '\r': 0x2f, // ENTER
  '\x7f': 0x2e, // CLEAR, from backspace
};

export type PlayEnd = StepResult | {kind: 'quit'};

/** Holds the keys typed until the program asks for them. */
class Keyboard {
  private readonly keys: number[] = [];
  private readonly quit = new AbortController();
  private wake = () => {};

  /** Aborted when the player asks to quit. */
  readonly signal = this.quit.signal;

  readonly receive = (typed: string): void => {
    if (typed.startsWith(ESCAPE)) {
      return; // An arrow or function key.
    }
    for (const char of typed) {
      if (char === CTRL_C || char === CTRL_D) {
        this.quit.abort();
      }
      const code = CONTROL_KEYS[char] ?? keyCode(char);
      if (code !== undefined) {
        this.keys.push(code);
      }
    }
    this.wake();
  };

  /** Resolves with the next key, or undefined if the player quit. */
  async next(): Promise<number | undefined> {
    while (this.keys.length === 0 && !this.signal.aborted) {
      await new Promise<void>((resolve) => {
        this.wake = resolve;
      });
    }
    return this.signal.aborted ? undefined : this.keys.shift();
  }
}

/** Plays a program in a terminal, at a number of steps per second. */
export async function play(
  computer: Computer, speed: number, input: ReadStream, output: WriteStream): Promise<PlayEnd> {
  const keyboard = new Keyboard();
  let drawn = '';

  function draw(): void {
    const line = `│${screenText(computer)}│`;
    if (line !== drawn) {
      output.write(`\r${line}${CLEAR_TO_END}`);
      drawn = line;
    }
  }

  async function pause(ms: number): Promise<void> {
    draw();
    // Rejects if the player quits, which the loop checks for.
    await sleep(ms, undefined, {signal: keyboard.signal}).catch(() => {});
  }

  async function loop(): Promise<PlayEnd> {
    const stepsPerFrame = Math.max(1, Math.round(speed / FRAMES_PER_SECOND));
    let steps = 0;
    while (!keyboard.signal.aborted) {
      const result = computer.step();
      switch (result.kind) {
      case 'halted':
      case 'illegal':
        return result;
      case 'waiting': {
        draw();
        const key = await keyboard.next();
        if (key !== undefined) {
          computer.pressKey(key);
        }
        break;
      }
      case 'buzz':
        output.write(BELL);
        await pause(BUZZ_MS);
        break;
      }
      if (++steps % stepsPerFrame === 0) {
        await pause(stepsPerFrame * 1000 / speed);
      }
    }
    return {kind: 'quit'};
  }

  input.setRawMode(true);
  input.setEncoding('utf8');
  input.on('data', keyboard.receive);
  output.write(HIDE_CURSOR);
  try {
    return await loop();
  } finally {
    draw();
    output.write(`${SHOW_CURSOR}\n`);
    input.off('data', keyboard.receive);
    input.setRawMode(false);
    input.pause();
  }
}
