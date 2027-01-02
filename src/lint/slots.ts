import { clean } from '../render/xml.ts';
import { missingGlyphs } from '../text/measure.ts';
import type { Draft } from '../spec/types.ts';
import type { Finding } from './lint.ts';

/** An object's own words that the font cannot draw. */
export const slots = (spec: Draft): Finding[] => spec.nodes.flatMap(node => (node.detail ?? []).map(clean).flatMap((text, i): Finding[] =>
  (missingGlyphs(text, 'mono500').length
    ? [{ gate: 'type', ids: [`node-${node.id}.detail-${i + 1}`], message: `node "${node.id}": the font has no glyph for some of "${text}"` }] : [])));
