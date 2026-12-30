import {spawn} from 'node:child_process';
import {watch} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {createServer, type ServerResponse} from 'node:http';
import {stripTypeScriptTypes} from 'node:module';
import type {AddressInfo} from 'node:net';
import {basename, dirname, resolve} from 'node:path';

const SRC = new URL('../', import.meta.url);

/** Editors can touch a file several times in one save. */
const SAVE_SETTLE_MS = 50;

/** What the page needs to play the program. */
export type ProgramInfo = {name: string; source: string; speed: number};

export type Server = {url: string; close: () => void};

function stripTypes(source: string): string {
  // Node warns that this is experimental, which means nothing to the player.
  const emitWarning = process.emitWarning;
  process.emitWarning = () => {};
  try {
    return stripTypeScriptTypes(source);
  } finally {
    process.emitWarning = emitWarning;
  }
}

/**
 * Serves a page that plays the program, to this machine only. The page is told
 * when the file is saved.
 */
export async function serve(file: string, speed: number): Promise<Server> {
  const listeners = new Set<ServerResponse>();

  async function respond(path: string, response: ServerResponse): Promise<void> {
    const send = (type: string, body: string): void => {
      response.writeHead(200, {'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store'});
      response.end(body);
    };

    if (path === '/') {
      send('text/html', await readFile(new URL('web/index.html', SRC), 'utf8'));
    } else if (path === '/style.css') {
      send('text/css', await readFile(new URL('web/style.css', SRC), 'utf8'));
    } else if (/^\/(core|web)\/[a-z_]+\.ts$/.test(path)) {
      send('text/javascript', stripTypes(await readFile(new URL(path.slice(1), SRC), 'utf8')));
    } else if (path === '/program') {
      const info: ProgramInfo = {name: basename(file), source: await readFile(file, 'utf8'), speed};
      send('application/json', JSON.stringify(info));
    } else if (path === '/saves') {
      response.writeHead(200, {'content-type': 'text/event-stream', 'cache-control': 'no-store'});
      response.write('\n');
      listeners.add(response);
      response.on('close', () => listeners.delete(response));
    } else {
      response.writeHead(404).end();
    }
  }

  const server = createServer((request, response) => {
    const {pathname} = new URL(request.url ?? '/', 'http://localhost');
    respond(pathname, response).catch((e: Error) => {
      const missing = (e as NodeJS.ErrnoException).code === 'ENOENT';
      response.writeHead(missing ? 404 : 500).end(e.message);
    });
  });

  // Watches the directory, since many editors save by replacing the file.
  let settle: NodeJS.Timeout | undefined;
  const watcher = watch(dirname(resolve(file)), (_, changed) => {
    if (changed === basename(file)) {
      clearTimeout(settle);
      settle = setTimeout(() => {
        listeners.forEach((listener) => listener.write('data: saved\n\n'));
      }, SAVE_SETTLE_MS);
    }
  });

  await new Promise<void>((ready, failed) => {
    server.once('error', failed);
    server.listen(0, '127.0.0.1', ready);
  });
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    close: () => {
      clearTimeout(settle);
      watcher.close();
      server.close();
      server.closeAllConnections();
    },
  };
}

/** Opens the default browser. If it can't, the player still has the URL. */
export function openBrowser(url: string): void {
  const [command, ...args] =
    process.platform === 'darwin' ? ['open'] :
    process.platform === 'win32' ? ['cmd', '/c', 'start', ''] :
    ['xdg-open'];
  spawn(command!, [...args, url], {stdio: 'ignore', detached: true})
    .on('error', () => {})
    .unref();
}
