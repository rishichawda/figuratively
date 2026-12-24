import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from '../src/lint/browser.ts';
import { lint } from '../src/lint/lint.ts';
import { timeline } from '../src/motion/timeline.ts';
import { description } from '../src/render/describe.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const moving = (motion: string, extra: object = {}) => parseSpec({ ...spec(), ...extra, meta: { ...spec().meta, motion } });
const STEPS = [{ node: 'client', caption: 'A request leaves.' }, { node: 'lb', caption: 'The balancer picks an app.' }, { node: 'app1', caption: 'The app answers.' }];
const cables = (s: ReturnType<typeof moving>) => timeline(s).cues.filter(c => c.kind === 'cable');

test('flow takes the fan-out in turns and in edge order', () => {
  const fan = cables(moving('flow')).filter(c => c.id.startsWith('edge-lb.'));
  assert.deepEqual(fan.map(c => c.id), ['edge-lb.app1', 'edge-lb.app2', 'edge-lb.app3']);
  assert.ok(fan[0]!.end <= fan[1]!.start && fan[1]!.end <= fan[2]!.start);
  for (const c of timeline(moving('flow')).cues) assert.ok(c.start >= 0 && c.end <= 100 && c.start < c.end);
});
test('a story fills the cable between steps and lights each caption', () => {
  const s = moving('story', { steps: STEPS });
  assert.deepEqual(cables(s).map(c => c.id), ['edge-client.lb', 'edge-lb.app1']);
  assert.deepEqual(timeline(s).cues.filter(c => c.kind === 'caption').map(c => c.id), ['note-1', 'note-2', 'note-3']);
  assert.deepEqual(lint(s), []);
});
test('ambient moves objects and no cables', () => {
  const t = timeline(moving('ambient'));
  assert.equal(cables(moving('ambient')).length, 0);
  assert.equal(t.cues.length, spec().nodes.length);
});
test('motion lives only inside the reduced-motion media query', async () => {
  for (const s of [moving('flow'), moving('story', { steps: STEPS }), moving('ambient')]) {
    const svg = await renderSvg(s, 'light');
    const style = /<style>([\s\S]*)<\/style>/.exec(svg)![1]!;
    const at = style.indexOf('@media (prefers-reduced-motion: no-preference){');
    assert.ok(at > 0);
    assert.doesNotMatch(style.slice(0, at), /animation|@keyframes/);
    assert.equal(svg, await renderSvg(s, 'light'));
  }
});
test('motion none is the same as no motion', async () => {
  const bare = spec();
  delete bare.meta.motion;
  assert.equal(await renderSvg(moving('none'), 'light'), await renderSvg(parseSpec(bare), 'light'));
});
test('captions are drawn without motion and are in the description', async () => {
  const s = moving('none', { steps: STEPS });
  const svg = await renderSvg(s, 'light');
  for (const n of [1, 2, 3]) assert.match(svg, new RegExp(`id="note-${n}"`));
  assert.ok(description(s).includes(STEPS[2]!.caption));
});
test('a story needs steps on real nodes, and steps replace notes', () => {
  assert.throws(() => moving('story'), { name: 'SpecError', message: /steps/ });
  assert.throws(() => moving('story', { steps: [{ node: 'nope', caption: 'x' }] }), { name: 'SpecError', message: /nope/ });
  assert.throws(() => moving('story', { steps: STEPS, notes: [{ node: 'lb', text: 'x' }] }), { name: 'SpecError', message: /notes and steps/ });
  assert.ok(lint(moving('story', { steps: [{ node: 'lb', caption: ' ' }] })).some(f => f.gate === 'cues'));
});
test('a fan cable is lit at its start cue and dark outside it', async t => {
  if (!(await openBrowser().then(async b => (await b.close(), true), () => false))) return t.skip('no installed Chrome');
  const s = moving('flow');
  const { seconds } = timeline(s);
  const cue = cables(s).find(c => c.id === 'edge-lb.app1')!;
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setContent(await renderSvg(s, 'light'));
    const opacity = (percent: number) => page.evaluate(([ms]) => {
      const doc = (globalThis as any).document;
      for (const a of doc.getAnimations()) { a.pause(); a.currentTime = ms; }
      return Number((globalThis as any).getComputedStyle(doc.getElementById('edge-lb.app1.fill')).opacity);
    }, [(percent / 100) * seconds * 1000] as const);
    assert.equal(await opacity(cue.start + 0.05), 1);
    assert.equal(await opacity(cue.start - 1), 0);
    assert.equal(await opacity(cue.end + 1), 0);
  } finally {
    await browser.close();
  }
});
