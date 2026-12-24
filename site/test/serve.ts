import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE = '/figuratively/';
const types: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.gif': 'image/gif', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.woff': 'font/woff',
};

/** Builds the site into a folder of its own, so a test never reads what an earlier build left. */
export function build(): string {
  const out = mkdtempSync(join(tmpdir(), 'site-'));
  const site = fileURLToPath(new URL('..', import.meta.url));
  execFileSync('npx', ['--no-install', 'astro', 'build', '--outDir', out], { cwd: site, stdio: ['ignore', 'pipe', 'pipe'] });
  process.on('exit', () => rmSync(out, { recursive: true, force: true }));
  return out + '/';
}

/** The built site as GitHub Pages would serve it, under its base path. */
export async function serve(root: string): Promise<{ url: string; close(): void }> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://x').pathname);
    let file = path.startsWith(BASE) ? join(root, path.slice(BASE.length)) : '';
    if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(root) || !existsSync(file)) return void response.writeHead(404).end();
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}${BASE}`, close: () => void server.close() };
}
