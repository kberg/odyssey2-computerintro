import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {parseHex} from '../src/core/program.ts';
import {keyCode, symbolText} from '../src/core/symbols.ts';

describe('parseHex', () => {
  it('ignores separators and comments', () => {
    assert.deepEqual([...parseHex('; title\n603a, 61 0C ; blank\r\n\nff')], [0x60, 0x3a, 0x61, 0x0c, 0xff]);
  });

  it('says where the mistake is', () => {
    assert.throws(() => parseHex('60\n6'), /Line 2: "6"/);
    assert.throws(() => parseHex('60 XY'), /Line 1: "XY"/);
  });
});

describe('symbols', () => {
  // From the key code table in the manual.
  it('match the manual', () => {
    const codes: Record<string, number> = {
      0: 0x00, 9: 0x09, ':': 0x0a, $: 0x0b, ' ': 0x0c, '?': 0x0d,
      A: 0x20, B: 0x25, C: 0x23, D: 0x1a, E: 0x12, F: 0x1b, G: 0x1c, H: 0x1d, I: 0x16,
      J: 0x1e, K: 0x1f, L: 0x0e, M: 0x26, N: 0x2d, O: 0x17, P: 0x0f, Q: 0x18, R: 0x13,
      S: 0x19, T: 0x14, U: 0x15, V: 0x24, W: 0x11, X: 0x22, Y: 0x2c, Z: 0x21,
      '.': 0x27, '+': 0x10, '-': 0x28, '×': 0x29, '÷': 0x2a, '=': 0x2b,
    };
    for (const [char, code] of Object.entries(codes)) {
      assert.equal(keyCode(char), code, char);
      assert.equal(symbolText(code), char);
    }
  });

  it('accept lower case and a modern times key', () => {
    assert.equal(keyCode('a'), 0x20);
    assert.equal(keyCode('*'), 0x29);
  });

  it('have no key for graphics or unknown characters', () => {
    assert.equal(keyCode('●'), undefined);
    assert.equal(keyCode('~'), undefined);
    assert.equal(symbolText(0x3f), '�');
  });
});
