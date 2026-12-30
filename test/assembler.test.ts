import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {describe, it} from 'node:test';
import {assemble} from '../src/core/assembler.ts';

function hex(source: string): string {
  return Buffer.from(assemble(source)).toString('hex').toUpperCase();
}

describe('hex', () => {
  it('can be separated and commented', () => {
    assert.equal(hex('; title\n603a, 61 0C ; blank\r\n\nff'), '603A610CFF');
  });
});

describe('instructions', () => {
  // From the instruction set table in the manual.
  it('match the manual', () => {
    const codes: Record<string, string> = {
      'INP.1': '71', 'INA': '04', 'OUT.2': 'C2', 'OTA': '0B', 'SIG': '05',
      'CLR': '01', 'DEC': '02', 'INC': '03', 'RND': '08', 'MOV': '09',
      'PAK.3': '83', 'UNP.B': 'BB', 'LDA.C': '9C', 'SUB.D': 'DD', 'ADD.E': 'EE',
      'STO.F': 'AF', 'LDV.0.38': '6038', 'NOP': '00', 'HLT': 'FF', 'GTS.66': '1466',
      'RET': '07', 'BDB.12': '1012', 'BDC.34': '1134', 'GTO.56': '1256', 'BRZ.78': '1378',
      'BNE.4.24': '2424', 'BVNE.4.24': '2424', 'BEQ.1.13': '3113', 'BGT.2.99': '4299', 'BLS.0.28': '5028',
    };
    for (const [source, code] of Object.entries(codes)) {
      assert.equal(hex(source), code, source);
      assert.equal(hex(source.toLowerCase()), code, source.toLowerCase());
    }
  });

  it('can be mixed with hex', () => {
    assert.equal(hex('LDV.0.3A 61 0C\nOUT.0'), '603A610CC0');
  });

  // The samples are in hex, with the instruction in a comment: "62 13 ; 00 LDV.2.13"
  it('in the comments of the samples match their hex', () => {
    let count = 0;
    for (const name of readdirSync(new URL('../samples', import.meta.url))) {
      const source = readFileSync(new URL(`../samples/${name}`, import.meta.url), 'utf8');
      for (const [line, code, instruction] of source.matchAll(/^([0-9A-F ]{5}) ; \d\d ([A-Z]\S+)/gm)) {
        assert.equal(hex(instruction!), hex(code!), `${name}: ${line}`);
        count++;
      }
    }
    assert.ok(count > 200, `Only found ${count}`);
  });
});

describe('labels', () => {
  it('can be used before and after they are defined', () => {
    assert.equal(hex('top: BRZ.end\nGTO.top\nend: HLT'), '13041200FF');
  });

  it('are written as decimal steps', () => {
    assert.equal(hex(`GTO.far ${'00'.repeat(10)} far: HLT`), `1212${'00'.repeat(10)}FF`);
  });

  it('work in every instruction that takes a value', () => {
    assert.equal(hex('NOP x: GTS.x BEQ.1.x LDV.C.x'), '00140131016C01');
  });

  it('can share a step, or be on a line of their own', () => {
    assert.equal(hex('NOP\none:\ntwo:\nGTO.one GTO.two'), '0012011201');
  });

  it('are case sensitive', () => {
    assert.equal(hex('x: NOP X: GTO.x GTO.X'), '0012001201');
  });

  it('assemble Creepy Crawler to the same bytes as the sample', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const program = /```\n( +LDV\.0\.3A.*?)```/s.exec(readme)![1]!;
    const sample = readFileSync(new URL('../samples/creepy-crawler.oci', import.meta.url), 'utf8');
    assert.equal(hex(program), hex(sample));
  });
});

describe('mistakes', () => {
  const mistakes: [string, RegExp][] = [
    ['60\n6', /^Line 2: "6" is not an instruction/],
    ['JMP.00', /^Line 1: "JMP\.00" is not an instruction/],
    ['constructor', /"constructor" is not an instruction/],
    ['NOP.1', /"NOP\.1" should look like NOP$/],
    ['ADD', /"ADD" should look like ADD\.0$/],
    ['LDV.0', /"LDV\.0" should look like LDV\.0\.00$/],
    ['GTO.0.00', /"GTO\.0\.00" should look like GTO\.00$/],
    ['ADD.G', /"G" is not a register/],
    ['GTO.5', /"5" is not a two-digit hex number or a label/],
    ['GTO.', /"" is not a two-digit hex number or a label/],
    ['NOP\nGTO.nowhere\nNOP', /^Line 2: There is no label "nowhere"/],
    ['x: NOP\nx: NOP', /^Line 2: There is already a label "x"/],
    ['ad: NOP', /"ad" can't be a label, because it is also a hex number/],
    ['2x: NOP', /"2x" can't be a label/],
    [`GTO.end ${'00'.repeat(98)} end:`, /"end" is at step 100, past the end of memory/],
  ];
  for (const [source, message] of mistakes) {
    it(`reports ${JSON.stringify(source.slice(0, 20))}`, () => {
      assert.throws(() => assemble(source), {message});
    });
  }
});
