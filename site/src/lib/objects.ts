import pack from 'figuratively-icons/icons.json';
import { themes } from './gallery.ts';

/** Every drawing as a file of its own: written into the page they would be 3.6 MB. */
const files = import.meta.glob('/node_modules/figuratively-icons/dist/svg/illustrations/{light,dusk}/*.svg', { query: '?url&no-inline', eager: true, import: 'default' }) as Record<string, string>;

export interface Picture { url: string; className: string }
export interface Entry { name: string; standsFor: string; words: number; pictures: Picture[] }
export interface Area { id: string; title: string; objects: Entry[] }

const picture = (name: string, theme: string): string => {
  const url = files[`/node_modules/figuratively-icons/dist/svg/illustrations/${theme}/${name}.svg`];
  if (!url) throw new Error(`figuratively-icons has no ${theme} drawing of "${name}"`);
  return url;
};

/** The objects of the pack by area, both in the pack's order. `words` is how many texts fit inside the drawing. */
export function areas(): Area[] {
  const byArea = new Map<string, Entry[]>();
  for (const [name, icon] of Object.entries(pack.icons)) {
    const { area, standsFor } = icon;
    const entry = {
      name, standsFor, words: 'slots' in icon ? icon.slots.length : 0,
      pictures: themes.map(theme => ({ url: picture(name, theme.name), className: theme.className })),
    };
    byArea.set(area, [...(byArea.get(area) ?? []), entry]);
  }
  return [...byArea].map(([id, objects]) => ({ id, title: id[0]!.toUpperCase() + id.slice(1), objects }));
}
