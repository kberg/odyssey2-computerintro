import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {assemble} from '../src/core/assembler.ts';
import {Computer} from '../src/core/computer.ts';
import {Player} from '../src/web/player.ts';

function play(source: string, speed = 1000): Player {
  const computer = new Computer();
  computer.load(assemble(source));
  return new Player(computer, speed);
}

const COUNT = 'loop: INC GTO.loop';

describe('Player', () => {
  it('runs at its speed, whatever the frame rate', () => {
    const oneFrame = play(COUNT, 100);
    oneFrame.advance(200);
    const manyFrames = play(COUNT, 100);
    for (let i = 0; i < 20; i++) {
      manyFrames.advance(10);
    }
    assert.equal(oneFrame.computer.accumulator, 0x10);
    assert.equal(manyFrames.computer.accumulator, 0x10);
  });

  it('runs slower than the frame rate', () => {
    const player = play('INC INC INC HLT', 2);
    player.advance(10);
    assert.equal(player.computer.accumulator, 1);
    player.advance(480);
    assert.equal(player.computer.accumulator, 1);
    player.advance(20);
    assert.equal(player.computer.accumulator, 2);
  });

  it('waits for a key, and holds keys typed early', () => {
    const player = play('INP.0 INP.1 HLT');
    player.advance(10);
    assert.equal(player.status, 'waiting');
    player.pressKey(1);
    player.pressKey(2);
    assert.equal(player.status, 'running');
    player.advance(10);
    assert.deepEqual([...player.computer.registers.slice(0, 2)], [1, 2]);
    assert.equal(player.status, 'halted');
  });

  it('buzzes for a second, with a silence at the end', () => {
    const player = play('SIG INC HLT');
    player.advance(10);
    assert.equal(player.buzzing, true);
    player.advance(880);
    assert.equal(player.buzzing, true);
    player.advance(100);
    assert.equal(player.buzzing, false);
    assert.equal(player.computer.accumulator, 0);
    player.advance(20);
    assert.equal(player.buzzing, false);
    assert.equal(player.computer.accumulator, 1);
  });

  it('pauses, steps and resumes', () => {
    const player = play(COUNT);
    player.pause();
    player.advance(100);
    assert.equal(player.computer.accumulator, 0);
    player.step();
    assert.equal(player.computer.accumulator, 1);
    assert.equal(player.status, 'paused');
    player.resume();
    player.advance(100);
    assert.ok(player.computer.accumulator > 1);
  });

  it('pauses at a breakpoint each time around', () => {
    const player = play(COUNT);
    player.breakpoints = new Set([1]);
    for (const count of [1, 2, 3]) {
      player.advance(100);
      assert.equal(player.status, 'paused');
      assert.equal(player.computer.programCounter, 1);
      assert.equal(player.computer.accumulator, count);
      player.resume();
    }
  });

  it('resumes from a breakpoint on an input', () => {
    const player = play('INP.0 HLT');
    player.breakpoints = new Set([0]);
    player.advance(10);
    assert.equal(player.status, 'paused');
    player.resume();
    player.advance(10);
    assert.equal(player.status, 'waiting');
    player.pressKey(5);
    player.advance(10);
    assert.equal(player.status, 'halted');
  });

  it('restarts after stopping', () => {
    const player = play('INC 06');
    player.advance(10);
    assert.equal(player.status, 'illegal');
    player.restart();
    assert.equal(player.status, 'running');
    assert.equal(player.computer.accumulator, 0);
  });
});
