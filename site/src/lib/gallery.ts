/** The repository's gallery is the one source of every figure the site shows. */
const files = import.meta.glob('../../../gallery/*', { query: '?url', eager: true, import: 'default' }) as Record<string, string>;

export function asset(name: string): string {
  const url = files[`../../../gallery/${name}`];
  if (!url) throw new Error(`gallery/${name} does not exist: run node scripts/gallery.ts`);
  return url;
}

export const themes = [{ name: 'light', className: 'on-light' }, { name: 'dusk', className: 'on-dark' }] as const;
