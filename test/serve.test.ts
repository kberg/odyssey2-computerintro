import assert from 'node:assert/strict';
import {mkdtempSync, renameSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after, before, describe, it} from 'node:test';
import {type Server, serve} from '../src/cli/serve.ts';

describe('serve', () => {
  const dir = mkdtempSync(join(tmpdir(), 'oci-'));
  const file = join(dir, 'test.oci');
  let server: Server;

  before(async () => {
    writeFileSync(file, 'NOP');
    server = await serve(file, 500);
  });
  after(() => server.close());

  const get = (path: string) => fetch(new URL(path, server.url));

  it('sends the program as it is now', async () => {
    assert.deepEqual(await (await get('/program')).json(), {name: 'test.oci', source: 'NOP', speed: 500});
    writeFileSync(file, 'HLT');
    assert.equal((await (await get('/program')).json()).source, 'HLT');
  });

  it('sends every script the page uses, as JavaScript', async () => {
    const seen = new Set<string>();
    const queue = ['/web/page.ts'];
    for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
      if (seen.has(path)) {
        continue;
      }
      seen.add(path);
      const response = await get(path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get('content-type')!, /^text\/javascript/);
      for (const [, next] of (await response.text()).matchAll(/^import .* from '(.*)';/gm)) {
        queue.push(new URL(next!, new URL(path, server.url)).pathname);
      }
    }
    assert.ok(seen.size > 5);
  });

  it('does not send other files', async () => {
    for (const path of ['/cli/main.ts', '/package.json', '/web/%2e%2e/cli/main.ts', '/test.oci']) {
      assert.equal((await get(path)).status, 404, path);
    }
  });

  it('says when the file is saved, even by replacing it', async () => {
    const reader = (await get('/saves')).body!.pipeThrough(new TextDecoderStream()).getReader();
    assert.equal((await reader.read()).value, '\n');
    writeFileSync(join(dir, 'new'), 'INC');
    renameSync(join(dir, 'new'), file);
    assert.equal((await reader.read()).value, 'data: saved\n\n');
    await reader.cancel();
  });
});
