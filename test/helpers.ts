import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

export const example = new URL('../examples/scale-out-lab.json', import.meta.url);
/** A fresh, mutable copy of the example spec. */
export const spec = (): any => JSON.parse(readFileSync(example, 'utf8'));
export const node = (id: string): any => spec().nodes.find((n: any) => n.id === id);

/** Parses the text as SVG in installed Chrome. Returns false when there is no Chrome to ask. */
export async function assertParsesAsXml(svg: string): Promise<boolean> {
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => undefined);
  if (!browser) return false;
  try {
    const page = await browser.newPage();
    const errors = await page.evaluate(
      text => new (globalThis as any).DOMParser().parseFromString(text, 'image/svg+xml').getElementsByTagName('parsererror').length,
      svg,
    );
    assert.equal(errors, 0, 'the SVG is not well formed');
    return true;
  } finally {
    await browser.close();
  }
}
