import {bcdAdd, bcdSubtract, fromBcd, toBcd} from './bcd.ts';
import {BLANK} from './symbols.ts';

export const MEMORY_SIZE = 100;
export const REGISTER_COUNT = 16;
export const SCREEN_WIDTH = 11;

/** Holds the screen position of the next output. */
const REGISTER_B = 0x0b;
/** Holds the program step that MOV reads. */
const REGISTER_C = 0x0c;

const INA = 0x04;
const INP = 0x70;

/** What a single step did, for whoever is driving the computer to act on. */
export type StepResult =
  | {kind: 'ran'}
  | {kind: 'output'; position: number; symbol: number}
  /** The program asked for a one second buzz. */
  | {kind: 'buzz'}
  /** The program needs a key. Nothing happens until pressKey is called. */
  | {kind: 'waiting'}
  /** The program is stopped on a HLT. */
  | {kind: 'halted'}
  /** The program is stopped on a byte that isn't an instruction. */
  | {kind: 'illegal'; opcode: number};

const RAN: StepResult = {kind: 'ran'};

export type ComputerOptions = {
  /** Returns a number from 0 up to but not including 1, like Math.random. */
  random?: () => number;
};

/**
 * The computer simulated by the Computer Intro! cartridge.
 *
 * It never blocks, sleeps or does I/O. The caller decides how fast to call
 * step(), and what to do with the result.
 */
export class Computer {
  readonly memory = new Uint8Array(MEMORY_SIZE);
  readonly registers = new Uint8Array(REGISTER_COUNT);
  /** The symbol code showing at each screen position. */
  readonly screen = new Uint8Array(SCREEN_WIDTH);
  accumulator = 0;
  /** The next step to run, as a plain number from 0 to 99. */
  programCounter = 0;
  /** Where RET goes. There is only one, so subroutines can't nest. */
  returnAddress = 0;

  private readonly random: () => number;

  constructor(options: ComputerOptions = {}) {
    this.random = options.random ?? Math.random;
    this.reset();
  }

  /** Replaces the program in memory, and resets. */
  load(program: Uint8Array): void {
    if (program.length > MEMORY_SIZE) {
      throw new Error(`Program is ${program.length} bytes, but only ${MEMORY_SIZE} fit in memory`);
    }
    this.memory.fill(0);
    this.memory.set(program);
    this.reset();
  }

  /** Returns to step 00 with everything but the program cleared. */
  reset(): void {
    this.registers.fill(0);
    this.screen.fill(BLANK);
    this.accumulator = 0;
    this.programCounter = 0;
    this.returnAddress = 0;
  }

  /** True if the next instruction reads the keyboard. */
  get waitingForKey(): boolean {
    const opcode = this.read(this.programCounter);
    return opcode === INA || (opcode & 0xf0) === INP;
  }

  /**
   * Runs the input instruction the computer is waiting on, using this key.
   * Returns false, ignoring the key, if it isn't waiting for one.
   */
  pressKey(code: number): boolean {
    if (!this.waitingForKey) {
      return false;
    }
    const opcode = this.fetch();
    if (opcode === INA) {
      this.accumulator = code;
    } else {
      this.registers[opcode & 0x0f] = code;
    }
    return true;
  }

  /**
   * Runs one instruction. If the result is waiting, halted or illegal then
   * nothing changed, and the program counter is still on that instruction.
   */
  step(): StepResult {
    if (this.waitingForKey) {
      return {kind: 'waiting'};
    }
    const start = this.programCounter;
    const opcode = this.fetch();
    const r = opcode & 0x0f;

    switch (opcode >> 4) {
    case 0x2: // BNE
      this.branchIf(this.register(r) !== this.accumulator);
      return RAN;
    case 0x3: // BEQ
      this.branchIf(this.register(r) === this.accumulator);
      return RAN;
    case 0x4: // BGT
      this.branchIf(this.register(r) > this.accumulator);
      return RAN;
    case 0x5: // BLS
      this.branchIf(this.register(r) < this.accumulator);
      return RAN;
    case 0x6: // LDV
      this.registers[r] = this.fetch();
      return RAN;
    case 0x8: // PAK
      this.accumulator = ((this.register(r) & 0x0f) << 4) | (this.register(r + 1) & 0x0f);
      return RAN;
    case 0x9: // LDA
      this.accumulator = this.register(r);
      return RAN;
    case 0xa: // STO
      this.registers[r] = this.accumulator;
      return RAN;
    case 0xb: // UNP
      this.registers[r] = this.accumulator >> 4;
      this.registers[(r + 1) % REGISTER_COUNT] = this.accumulator & 0x0f;
      return RAN;
    case 0xc: // OUT
      return this.output(this.register(r));
    case 0xd: // SUB
      this.accumulator = bcdSubtract(this.register(r), this.accumulator);
      return RAN;
    case 0xe: // ADD
      this.accumulator = bcdAdd(this.accumulator, this.register(r));
      return RAN;
    }

    switch (opcode) {
    case 0x00: // NOP
      return RAN;
    case 0x01: // CLR
      this.accumulator = 0;
      return RAN;
    case 0x02: // DEC
      this.accumulator = bcdSubtract(this.accumulator, 1);
      return RAN;
    case 0x03: // INC
      this.accumulator = bcdAdd(this.accumulator, 1);
      return RAN;
    case 0x05: // SIG
      return {kind: 'buzz'};
    case 0x07: // RET
      this.programCounter = this.returnAddress;
      return RAN;
    case 0x08: // RND
      this.accumulator = toBcd(Math.floor(this.random() * 100));
      return RAN;
    case 0x09: { // MOV
      // The manual doesn't say so in its instruction table, but this
      // increments register C. Verified on the console.
      const c = this.register(REGISTER_C);
      this.accumulator = this.read(fromBcd(c));
      this.registers[REGISTER_C] = bcdAdd(c, 1);
      return RAN;
    }
    case 0x0b: // OTA
      return this.output(this.accumulator);
    case 0x10: // BDB
      this.branchIf(this.accumulator >> 4 === 9);
      return RAN;
    case 0x11: // BDC
      this.branchIf(this.accumulator >> 4 !== 0);
      return RAN;
    case 0x12: // GTO
      this.branchIf(true);
      return RAN;
    case 0x13: // BRZ
      this.branchIf(this.accumulator === 0);
      return RAN;
    case 0x14: { // GTS
      const target = this.fetch();
      this.returnAddress = this.programCounter;
      this.programCounter = fromBcd(target);
      return RAN;
    }
    case 0xff: // HLT
      this.programCounter = start;
      return {kind: 'halted'};
    default:
      this.programCounter = start;
      return {kind: 'illegal', opcode};
    }
  }

  private register(r: number): number {
    return this.registers[r % REGISTER_COUNT]!;
  }

  private read(step: number): number {
    return this.memory[step]!;
  }

  private fetch(): number {
    const byte = this.read(this.programCounter);
    this.programCounter = (this.programCounter + 1) % MEMORY_SIZE;
    return byte;
  }

  private branchIf(condition: boolean): void {
    const target = this.fetch();
    if (condition) {
      this.programCounter = fromBcd(target);
    }
  }

  private output(symbol: number): StepResult {
    const position = this.register(REGISTER_B) % SCREEN_WIDTH;
    this.screen[position] = symbol;
    this.registers[REGISTER_B] = (position + 1) % SCREEN_WIDTH;
    return {kind: 'output', position, symbol};
  }
}
