import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {Computer} from '../src/core/computer.ts';
import {Driver, sequence} from './driver.ts';

/** Runs to a halt, and returns the accumulator. */
function accumulatorAfter(source: string, random?: () => number): number {
  const driver = Driver.source(`${source} FF`, random);
  assert.equal(driver.run(), 'halted');
  return driver.computer.accumulator;
}

describe('arithmetic', () => {
  it('adds and subtracts in decimal, keeping two digits', () => {
    assert.equal(accumulatorAfter('60 19 90 03'), 0x20, 'INC carries');
    assert.equal(accumulatorAfter('60 99 90 03'), 0x00, 'INC wraps');
    assert.equal(accumulatorAfter('60 20 90 02'), 0x19, 'DEC borrows');
    assert.equal(accumulatorAfter('01 02'), 0x99, 'DEC wraps');
    assert.equal(accumulatorAfter('60 60 61 70 90 E1'), 0x30, 'ADD wraps');
  });

  it('SUB subtracts the accumulator from the register', () => {
    assert.equal(accumulatorAfter('60 03 61 10 90 D1'), 0x07);
    assert.equal(accumulatorAfter('60 10 61 03 90 D1'), 0x93);
  });

  it('PAK joins digits and UNP splits them', () => {
    assert.equal(accumulatorAfter('60 03 61 04 80'), 0x34);
    assert.equal(accumulatorAfter('6F 03 60 04 8F'), 0x34, 'register F pairs with 0');

    const {computer} = Driver.source('62 34 92 B0 BF FF');
    for (let i = 0; i < 4; i++) {
      computer.step();
    }
    assert.deepEqual([...computer.registers.slice(0, 2)], [4, 4]);
    assert.equal(computer.registers[15], 3);
  });

  it('RND loads 00 to 99 in decimal', () => {
    assert.equal(accumulatorAfter('08', sequence(0)), 0x00);
    assert.equal(accumulatorAfter('08', sequence(42)), 0x42);
    assert.equal(accumulatorAfter('08', sequence(99)), 0x99);
  });
});

describe('control flow', () => {
  /** Runs the setup and then a branch to step 20, and returns whether it was taken. */
  function branches(setup: string, branch: string): boolean {
    const driver = Driver.source(`${setup} ${branch} 20 FF`);
    driver.computer.memory[20] = 0xff;
    assert.equal(driver.run(), 'halted');
    return driver.computer.programCounter === 20;
  }

  it('compares the register to the accumulator', () => {
    const less = '60 04 61 05 91';
    const same = '60 05 90';
    const more = '60 06 61 05 91';
    assert.deepEqual([less, same, more].map((s) => branches(s, '20')), [true, false, true], 'BNE');
    assert.deepEqual([less, same, more].map((s) => branches(s, '30')), [false, true, false], 'BEQ');
    assert.deepEqual([less, same, more].map((s) => branches(s, '40')), [false, false, true], 'BGT');
    assert.deepEqual([less, same, more].map((s) => branches(s, '50')), [true, false, false], 'BLS');
  });

  it('tests the accumulator', () => {
    const values = ['60 00 90', '60 09 90', '60 10 90', '60 90 90'];
    assert.deepEqual(values.map((s) => branches(s, '10')), [false, false, false, true], 'BDB');
    assert.deepEqual(values.map((s) => branches(s, '11')), [false, false, true, true], 'BDC');
    assert.deepEqual(values.map((s) => branches(s, '12')), [true, true, true, true], 'GTO');
    assert.deepEqual(values.map((s) => branches(s, '13')), [true, false, false, false], 'BRZ');
  });

  it('GTS runs a subroutine and RET comes back', () => {
    // 00 GTS.04, 02 INC, 03 HLT, 04 LDV.0.41, 06 LDA.0, 07 RET
    assert.equal(accumulatorAfter('14 04 03 FF 60 41 90 07'), 0x42);
  });

  it('carries on from step 99 to step 00', () => {
    const {computer} = Driver.source('12 99');
    computer.step();
    assert.equal(computer.programCounter, 99);
    computer.step();
    assert.equal(computer.programCounter, 0);
  });

  it('MOV reads the step in register C and increments it', () => {
    const driver = Driver.source('6C 04 09 FF 77');
    driver.run();
    assert.equal(driver.computer.accumulator, 0x77);
    assert.equal(driver.computer.registers[0x0c], 0x05);
  });
});

describe('input and output', () => {
  it('waits, unchanged, until a key is pressed', () => {
    const {computer} = Driver.source('73 04 FF');
    assert.deepEqual(computer.step(), {kind: 'waiting'});
    assert.deepEqual(computer.step(), {kind: 'waiting'});
    assert.equal(computer.programCounter, 0);

    assert.equal(computer.pressKey(0x20), true);
    assert.equal(computer.registers[3], 0x20);
    assert.equal(computer.pressKey(0x21), true);
    assert.equal(computer.accumulator, 0x21);
  });

  it('ignores a key it is not waiting for', () => {
    const {computer} = Driver.source('00 04');
    assert.equal(computer.pressKey(0x20), false);
    assert.equal(computer.programCounter, 0);
    assert.equal(computer.accumulator, 0);
  });

  it('outputs at register B, then moves right and wraps', () => {
    const {computer} = Driver.source('6B 09 60 20 C0 C0 C0');
    computer.step();
    computer.step();
    assert.deepEqual(computer.step(), {kind: 'output', position: 9, symbol: 0x20});
    assert.deepEqual(computer.step(), {kind: 'output', position: 10, symbol: 0x20});
    assert.equal(computer.registers[0x0b], 0);
    assert.deepEqual(computer.step(), {kind: 'output', position: 0, symbol: 0x20});
  });

  it('reports a buzz', () => {
    assert.deepEqual(Driver.source('05').computer.step(), {kind: 'buzz'});
  });
});

describe('stopping', () => {
  it('stays on a HLT, and continues once it is replaced', () => {
    const driver = Driver.source('03 FF FF');
    assert.equal(driver.run(), 'halted');
    assert.equal(driver.run(), 'halted');
    assert.equal(driver.computer.programCounter, 1);

    driver.computer.memory[1] = 0x03;
    assert.equal(driver.run(), 'halted');
    assert.equal(driver.computer.programCounter, 2);
    assert.equal(driver.computer.accumulator, 0x02);
  });

  it('stays on a byte that is not an instruction', () => {
    const {computer} = Driver.source('06');
    assert.deepEqual(computer.step(), {kind: 'illegal', opcode: 0x06});
    assert.equal(computer.programCounter, 0);
  });
});

describe('loading', () => {
  it('clears the previous program', () => {
    const computer = new Computer();
    computer.load(Uint8Array.of(1, 2, 3));
    computer.load(Uint8Array.of(4));
    assert.deepEqual([...computer.memory.slice(0, 3)], [4, 0, 0]);
  });

  it('rejects a program that does not fit', () => {
    const computer = new Computer();
    computer.load(new Uint8Array(100));
    assert.throws(() => computer.load(new Uint8Array(101)), /101 bytes/);
  });

  it('reset keeps the program and clears the rest', () => {
    const driver = Driver.source('6B 03 60 20 C0 90 FF');
    driver.run();
    driver.computer.reset();
    assert.equal(driver.screen, ' '.repeat(11));
    assert.equal(driver.computer.programCounter, 0);
    assert.equal(driver.computer.accumulator, 0);
    assert.ok(driver.computer.registers.every((r) => r === 0));
    assert.equal(driver.computer.memory[0], 0x6b);
  });
});
