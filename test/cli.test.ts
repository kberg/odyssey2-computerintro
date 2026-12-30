import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, it} from 'node:test';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function oci(args: string[], input = '') {
  const {status, stdout, stderr} = spawnSync(
    process.execPath, ['src/cli/main.ts', ...args], {cwd: ROOT, input, encoding: 'utf8'});
  return {status, stdout, stderr};
}

function programFile(source: string): string {
  const file = join(mkdtempSync(join(tmpdir(), 'oci-')), 'test.oci');
  writeFileSync(file, source);
  return file;
}

describe('oci run, with keys piped in', () => {
  it('prints the final screen', () => {
    assert.deepEqual(oci(['run', 'samples/addition-b.oci'], '78\n'),
      {status: 0, stdout: '7+8=15\n', stderr: ''});
    assert.equal(oci(['run', 'samples/message.oci'], '1').stdout, 'HELLO\n');
  });

  it('says where the program stopped', () => {
    assert.deepEqual(oci(['run', programFile('00 FF')]),
      {status: 0, stdout: '\n', stderr: 'Halted at step 01\n'});
    assert.deepEqual(oci(['run', programFile('00 06')]),
      {status: 1, stdout: '\n', stderr: 'Stopped at step 01: 06 is not an instruction\n'});
  });
});

describe('oci usage', () => {
  it('shows help', () => {
    const {status, stdout} = oci(['--help']);
    assert.equal(status, 0);
    assert.match(stdout, /^Usage: oci run/);
  });

  it('reports mistakes without a stack trace', () => {
    const mistakes: [string[], RegExp][] = [
      [[], /Expected: oci run <program>/],
      [['run', 'missing.oci'], /missing\.oci: ENOENT/],
      [['run', programFile('60 XY')], /Line 1: "XY"/],
      [['run', 'samples/message.oci', '--speed', 'fast'], /"fast" is not a speed/],
      [['run', 'samples/message.oci', '--loud'], /--loud/],
    ];
    for (const [args, message] of mistakes) {
      const {status, stderr} = oci(args);
      assert.equal(status, 2, args.join(' '));
      assert.match(stderr, message);
      assert.doesNotMatch(stderr, /\n +at /);
    }
  });
});
