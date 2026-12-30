import {toBcd} from './bcd.ts';
import {MEMORY_SIZE} from './computer.ts';

/** Instructions that stand alone, as in RND. */
const PLAIN: Readonly<Record<string, number>> = {
  NOP: 0x00, CLR: 0x01, DEC: 0x02, INC: 0x03, INA: 0x04, SIG: 0x05,
  RET: 0x07, RND: 0x08, MOV: 0x09, OTA: 0x0b, HLT: 0xff,
};

/** Instructions that take a register, as in ADD.2. */
const WITH_REGISTER: Readonly<Record<string, number>> = {
  INP: 0x70, PAK: 0x80, LDA: 0x90, STO: 0xa0, UNP: 0xb0, OUT: 0xc0, SUB: 0xd0, ADD: 0xe0,
};

/** Instructions that take a value, as in GTO.02. */
const WITH_VALUE: Readonly<Record<string, number>> = {
  BDB: 0x10, BDC: 0x11, GTO: 0x12, BRZ: 0x13, GTS: 0x14,
};

/** Instructions that take a register and a value, as in LDV.0.3A. */
const WITH_REGISTER_AND_VALUE: Readonly<Record<string, number>> = {
  BNE: 0x20, BEQ: 0x30, BGT: 0x40, BLS: 0x50, LDV: 0x60,
  BVNE: 0x20, // The manual uses both names.
};

const HEX_BYTE = /^[0-9a-f]{2}$/i;
const LABEL = /^[a-z_][a-z0-9_]*$/i;

/** A place in the program that needs a label's step number. */
type Reference = {label: string; step: number; line: number};

function fail(line: number, message: string): never {
  throw new Error(`Line ${line}: ${message}`);
}

export type Assembly = {
  bytes: Uint8Array;
  /** The line of the source, counting from 1, that each byte came from. */
  lines: number[];
};

class Assembler {
  private readonly bytes: number[] = [];
  private readonly lines: number[] = [];
  private readonly labels = new Map<string, number>();
  private readonly references: Reference[] = [];

  assemble(source: string): Assembly {
    source.split('\n').forEach((text, index) => {
      for (const word of text.replace(/;.*/, '').split(/[\s,]+/).filter((w) => w !== '')) {
        this.addWord(word, index + 1);
      }
      while (this.lines.length < this.bytes.length) {
        this.lines.push(index + 1);
      }
    });
    for (const {label, step, line} of this.references) {
      const target = this.labels.get(label) ?? fail(line, `There is no label "${label}"`);
      if (target >= MEMORY_SIZE) {
        fail(line, `"${label}" is at step ${target}, past the end of memory`);
      }
      this.bytes[step] = toBcd(target);
    }
    return {bytes: Uint8Array.from(this.bytes), lines: this.lines};
  }

  private addWord(word: string, line: number): void {
    if (word.endsWith(':')) {
      this.addLabel(word.slice(0, -1), line);
    } else if (/^([0-9a-f]{2})+$/i.test(word)) {
      for (const byte of word.match(/../g)!) {
        this.bytes.push(parseInt(byte, 16));
      }
    } else {
      this.addInstruction(word, line);
    }
  }

  private addLabel(label: string, line: number): void {
    if (!LABEL.test(label)) {
      fail(line, `"${label}" can't be a label. Use letters, digits and _, starting with a letter`);
    }
    if (HEX_BYTE.test(label)) {
      fail(line, `"${label}" can't be a label, because it is also a hex number`);
    }
    if (this.labels.has(label)) {
      fail(line, `There is already a label "${label}"`);
    }
    this.labels.set(label, this.bytes.length);
  }

  private addInstruction(word: string, line: number): void {
    const [name = '', ...operands] = word.split('.');
    const mnemonic = name.toUpperCase();

    const expect = (count: number, example: string): void => {
      if (operands.length !== count) {
        fail(line, `"${word}" should look like ${example}`);
      }
    };

    if (Object.hasOwn(PLAIN, mnemonic)) {
      expect(0, mnemonic);
      this.bytes.push(PLAIN[mnemonic]!);
    } else if (Object.hasOwn(WITH_REGISTER, mnemonic)) {
      expect(1, `${mnemonic}.0`);
      this.bytes.push(WITH_REGISTER[mnemonic]! + register(operands[0]!, line));
    } else if (Object.hasOwn(WITH_VALUE, mnemonic)) {
      expect(1, `${mnemonic}.00`);
      this.bytes.push(WITH_VALUE[mnemonic]!);
      this.addValue(operands[0]!, line);
    } else if (Object.hasOwn(WITH_REGISTER_AND_VALUE, mnemonic)) {
      expect(2, `${mnemonic}.0.00`);
      this.bytes.push(WITH_REGISTER_AND_VALUE[mnemonic]! + register(operands[0]!, line));
      this.addValue(operands[1]!, line);
    } else {
      fail(line, `"${word}" is not an instruction or two-digit hex bytes`);
    }
  }

  private addValue(value: string, line: number): void {
    if (HEX_BYTE.test(value)) {
      this.bytes.push(parseInt(value, 16));
    } else if (LABEL.test(value)) {
      this.references.push({label: value, step: this.bytes.length, line});
      this.bytes.push(0); // Replaced once every label is known.
    } else {
      fail(line, `"${value}" is not a two-digit hex number or a label`);
    }
  }
}

function register(operand: string, line: number): number {
  if (!/^[0-9a-f]$/i.test(operand)) {
    fail(line, `"${operand}" is not a register. They are 0 to 9 and A to F`);
  }
  return parseInt(operand, 16);
}

/**
 * Turns a program into bytes. A program is a mix of:
 *
 * - Instructions in the cartridge's assembly language: LDV.0.3A
 * - Hex bytes, together or apart: 60 3A or 603A
 * - Labels: a name and a colon, which names the step that follows. An
 *   instruction can use the name in place of a two-digit value: GTO.loop
 *
 * These are separated by spaces, commas or newlines. A semicolon starts a
 * comment that runs to the end of the line. Case only matters in labels.
 */
export function assemble(source: string): Uint8Array {
  return assembleWithLines(source).bytes;
}

/** Like assemble, but also says which line each byte came from. */
export function assembleWithLines(source: string): Assembly {
  return new Assembler().assemble(source);
}
