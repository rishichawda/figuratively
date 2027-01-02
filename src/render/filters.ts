import type { Palette } from '../theme/theme.ts';
import { hsl } from '../theme/color.ts';
import tokens from '../theme/tokens.json' with { type: 'json' };

/** Two soft layers under anything that stands on the page. */
export function objectShadow({ shadow, shadowAlpha }: Palette): string {
  const layer = (dy: number, blur: number) => `<feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="${shadow}" flood-opacity="${shadowAlpha}"/>`;
  return `<filter id="object-shadow" x="-30%" y="-30%" width="160%" height="170%">${layer(1, 1)}${layer(8, 7)}</filter>`;
}

/** An inward shadow in the container's hue, so it reads as holding things. */
export function wellShadow(id: string, hue: string): string {
  return `<filter id="well-${id}" x="-5%" y="-5%" width="110%" height="110%">`
    + '<feOffset in="SourceAlpha" dy="2"/><feGaussianBlur stdDeviation="3.5" result="o"/>'
    + '<feComposite in="SourceAlpha" in2="o" operator="arithmetic" k2="1" k3="-1" result="rim"/>'
    + `<feFlood flood-color="${hsl(hue, 0.3, 0.55)}" flood-opacity=".16"/><feComposite in2="rim" operator="in" result="s"/>`
    + '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="s"/></feMerge></filter>';
}

/** A rim around each copy of a stack in the colour behind it. Without one, drawings with no outline run into one shape. */
export const rim = (id: string, ground: string): string =>
  `<filter id="rim-${id}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="${tokens.stroke.rim}" result="wide"/>`
  + `<feFlood flood-color="${ground}"/><feComposite in2="wide" operator="in" result="rim"/><feMerge><feMergeNode in="rim"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
