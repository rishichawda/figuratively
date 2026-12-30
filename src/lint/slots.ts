import tokens from '../theme/tokens.json' with { type: 'json' };
import { slotsOf } from '../objects/index.ts';
import { clean } from '../render/xml.ts';
import { missingGlyphs, textWidth } from '../text/measure.ts';
import type { Draft } from '../spec/types.ts';
import type { Finding } from './lint.ts';

/** Text inside objects that the font cannot draw or the shape cannot hold. */
export function slots(spec: Draft): Finding[] {
  return spec.nodes.flatMap(node => slotsOf(node).flatMap((slot, i): Finding[] => {
    const id = `node-${node.id}.detail-${i + 1}`;
    const text = clean(slot.text);
    const missing = missingGlyphs(text, slot.face);
    if (missing.length) return [{ gate: 'type', ids: [id], message: `node "${node.id}": the font has no glyph for some of "${text}"` }];
    const width = textWidth(text, slot.face, slot.size ?? tokens.type.mono.size);
    if (width > slot.max)
      return [{ gate: 'type', ids: [id], message: `node "${node.id}": "${text}" is too wide for its slot; about ${Math.floor((slot.max / width) * [...text].length)} characters fit` }];
    return [];
  }));
}
