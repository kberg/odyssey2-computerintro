import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {describe, it} from 'node:test';
import {Driver, readSample, sequence} from './driver.ts';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function twoDigits(n: number): string {
  return String(n).padStart(2, '0');
}

describe('samples', () => {
  it('all load', () => {
    const names = readdirSync(new URL('../samples', import.meta.url));
    assert.equal(names.length, 11);
    for (const name of names) {
      new Driver(readSample(name.replace('.oci', '')));
    }
  });

  it('Creepy Crawler moves the man around', () => {
    const {computer} = Driver.sample('creepy-crawler', sequence(47));
    const outputs = [];
    for (let i = 0; i < 20; i++) {
      const result = computer.step();
      if (result.kind === 'output') {
        outputs.push([result.position, result.symbol]);
      }
    }
    assert.deepEqual(outputs, [[0, 0x3a], [1, 0x0c], [4, 0x3a], [5, 0x0c], [4, 0x3a], [5, 0x0c]]);
  });

  it('Creepy Crawler 2 picks the graphic from its table', () => {
    const {computer} = Driver.sample('creepy-crawler-2', sequence(30, 59));
    const outputs = [];
    for (let i = 0; i < 21; i++) {
      const result = computer.step();
      if (result.kind === 'output') {
        outputs.push([result.position, result.symbol]);
      }
    }
    assert.deepEqual(outputs, [[3, 0x32], [5, 0x3c]]);
  });

  it('Addition A', () => {
    assert.equal(Driver.sample('addition-a').type('78').screen, '15         ');
  });

  it('Addition B, for every pair of digits', () => {
    for (const a of DIGITS) {
      for (const b of DIGITS) {
        const {screen} = Driver.sample('addition-b').type(`${a}${b}`);
        assert.equal(screen.trimEnd(), `${a}+${b}=${twoDigits(a + b)}`);
      }
    }
  });

  it('Addition C clears the screen, and starts the next sum with the same key', () => {
    const driver = Driver.sample('addition-c').type('78');
    assert.equal(driver.screen, '7+8=15     ');
    assert.equal(driver.type('2').screen, '2+         ');
    assert.equal(driver.type('4').screen, '2+4=06     ');
  });

  // Multiplying by 0 or 1 only works if arithmetic wraps at both 00 and 99.
  it('Multiplication, for every pair of digits', () => {
    for (const a of DIGITS) {
      for (const b of DIGITS) {
        const {screen} = Driver.sample('multiplication').type(`${a}${b}`);
        assert.equal(screen.trimEnd(), `${a}×${b}=${twoDigits(a * b)}`);
      }
    }
  });

  it('Division, wherever the first digit is at least the second', () => {
    for (const a of DIGITS) {
      for (const b of DIGITS.filter((d) => d > 0 && d <= a)) {
        const {screen} = Driver.sample('division').type(`${a}${b}`);
        const remainder = a % b === 0 ? '' : '+R';
        assert.equal(screen.trimEnd(), `${a}÷${b}=${twoDigits(Math.floor(a / b))}${remainder}`);
      }
    }
  });

  it('Area of a rectangle and a triangle', () => {
    assert.equal(Driver.sample('area').type('451').screen.trimEnd(), '20');
    assert.equal(Driver.sample('area').type('452').screen.trimEnd(), '10');
    assert.equal(Driver.sample('area').type('332').screen.trimEnd(), '04+R');
  });

  it('Flash Card says NO to a wrong answer and buzzes for a right one', () => {
    const driver = Driver.sample('flash-card', sequence(85, 12));
    driver.type('12');
    assert.equal(driver.screen, '8+5=12 NO  ');
    assert.equal(driver.buzzes, 0);

    driver.type('13');
    assert.equal(driver.buzzes, 7);
    assert.equal(driver.screen, '1+2=       ');
  });

  it('Six Letter Guess', () => {
    const driver = Driver.sample('six-letter-guess').type('BANANA');
    assert.equal(driver.screen, '......     ');
    assert.equal(driver.type('A').screen, '.A.A.A     ');
    assert.equal(driver.type('Z').screen, '.A.A.A     ');
    assert.equal(driver.type('N').screen, '.ANANA     ');
    assert.equal(driver.buzzes, 0);
    assert.equal(driver.type('B').screen, 'BANANA     ');
    assert.equal(driver.buzzes, 2);
  });

  it('Message', () => {
    const driver = Driver.sample('message');
    const messages = [
      'HELLO', 'TAKE A LOOK', 'REMARKABLE', 'NEW FOR 78', 'QUESTIONS?', 'COME BACK',
    ];
    messages.forEach((message, i) => {
      assert.equal(driver.type(String(i + 1)).screen.trimEnd(), message);
    });
  });
});
