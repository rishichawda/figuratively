import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dev } from 'astro';

// The gallery lives outside the site folder, which the dev server refuses unless told otherwise.
test('the preview server serves every gallery file the landing page asks for', async () => {
  const server = await dev({ root: fileURLToPath(new URL('..', import.meta.url)), server: { port: 0 }, logLevel: 'error' });
  try {
    const origin = `http://localhost:${server.address.port}`;
    const html = await (await fetch(`${origin}/figuratively/`)).text();
    const files = [...new Set(html.match(/\/@fs\/[^"' >&]*\/gallery\/[^"' >&]+/g))];
    assert.ok(files.length > 8, `${files.length} gallery files on the page`);
    const refused: string[] = [];
    for (const file of files) {
      const response = await fetch(origin + file);
      if (!response.ok) refused.push(`${response.status} ${file.split('/').pop()}`);
      await response.body?.cancel();
    }
    assert.deepEqual(refused, []);
  } finally {
    await server.stop();
  }
});
