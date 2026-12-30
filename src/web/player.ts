import type {Computer} from '../core/computer.ts';

const BUZZ_MS = 1000;
/** The silence at the end of each buzz, so that you can hear them separately. */
const BUZZ_GAP_MS = 100;

export type Status = 'running' | 'waiting' | 'paused' | 'halted' | 'illegal';

/**
 * Runs a computer as time passes, with the controls of a debugger. It knows
 * nothing about the page, which calls advance() for every frame.
 */
export class Player {
  readonly computer: Computer;
  /** Steps per second. */
  speed: number;
  /** The steps to pause at, before they run. */
  breakpoints: ReadonlySet<number> = new Set();

  private readonly keys: number[] = [];
  private paused = false;
  private stopped: 'halted' | 'illegal' | undefined;
  /** Time available for running steps. Negative after a step that overran it. */
  private budgetMs = 0;
  private buzzMs = 0;
  /** Lets a breakpoint's step run after pausing at it. */
  private passBreakpoint = false;

  constructor(computer: Computer, speed: number) {
    this.computer = computer;
    this.speed = speed;
  }

  get status(): Status {
    if (this.stopped !== undefined) {
      return this.stopped;
    }
    if (this.paused) {
      return 'paused';
    }
    return this.computer.waitingForKey && this.buzzMs === 0 && this.keys.length === 0 ? 'waiting' : 'running';
  }

  /** True if there should be a sound. */
  get buzzing(): boolean {
    return this.buzzMs > BUZZ_GAP_MS && !this.paused;
  }

  /** Holds a key until the program asks for it. */
  pressKey(code: number): void {
    this.keys.push(code);
  }

  pause(): void {
    this.paused = true;
    this.budgetMs = 0;
  }

  resume(): void {
    this.paused = false;
    this.passBreakpoint = true;
  }

  restart(): void {
    this.computer.reset();
    this.keys.length = 0;
    this.stopped = undefined;
    this.paused = false;
    this.passBreakpoint = false;
    this.budgetMs = 0;
    this.buzzMs = 0;
  }

  /** Pauses, and runs one step. A step that needs a key does nothing without one. */
  step(): void {
    this.pause();
    if (this.stopped === undefined) {
      this.runStep();
      this.buzzMs = 0;
    }
  }

  /** Runs as many steps as fit in this much time. */
  advance(ms: number): void {
    if (this.paused || this.stopped !== undefined) {
      return;
    }
    this.budgetMs += ms;
    while (this.budgetMs > 0) {
      if (this.buzzMs > 0) {
        const used = Math.min(this.buzzMs, this.budgetMs);
        this.buzzMs -= used;
        this.budgetMs -= used;
      } else if (this.breakpoints.has(this.computer.programCounter) && !this.passBreakpoint) {
        this.pause();
      } else if (this.runStep()) {
        this.budgetMs -= 1000 / this.speed;
      } else {
        this.budgetMs = 0;
      }
    }
  }

  /** Returns false if the program can't go on. */
  private runStep(): boolean {
    const result = this.computer.step();
    switch (result.kind) {
    case 'waiting': {
      const key = this.keys.shift();
      if (key === undefined) {
        return false;
      }
      this.computer.pressKey(key);
      break;
    }
    case 'halted':
    case 'illegal':
      this.stopped = result.kind;
      return false;
    case 'buzz':
      this.buzzMs = BUZZ_MS;
      break;
    }
    this.passBreakpoint = false;
    return true;
  }
}
