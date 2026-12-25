/** The same drawing held still; null when nothing in it moves. */
export const unmoving = (svg: string): string | null =>
  svg.includes('@keyframes') ? svg.replace('</svg>', '<style>*{animation:none!important}</style></svg>') : null;
