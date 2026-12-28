import type { plates } from './books';

export interface Diagram {
  view: string;
  type: 'artery' | 'nerve' | 'lymph' | 'support';
  books: (keyof typeof plates)[];
  base: string;
  parts: ReturnType<typeof part>[];
  link?: [string, string];
}

// All drawings share a 360 × 270 viewBox. A leader connects each button to the named structure.
export function part(name: string, tip: string, at: [number, number, number, number], drawing: string) {
  return { name, tip, at, drawing };
}

export const bone = (d: string) => `<path class="bone" d="${d}"/>`;
export const soft = (d: string) => `<path class="soft" d="${d}"/>`;
export const line = (d: string, width = 1.4) => `<path class="contour" stroke-width="${width}" d="${d}"/>`;
export const note = (x: number, y: number, text: string) => `<text x="${x}" y="${y}">${text}</text>`;
export const tube = (d: string, width = 4, deep = false) =>
  `<path d="${d}" stroke-width="${width}"${deep ? ' stroke-dasharray="6 5"' : ''}/>`;
export const flow = (d: string) => `<path d="${d}" stroke-width="3" marker-end="url(#atlas-arrow)"/>`;
export const region = (d: string) => `<path class="region" stroke-width="2" d="${d}"/>`;
export const nodes = (...points: [number, number][]) => points.map(([x, y]) =>
  `<ellipse cx="${x}" cy="${y}" rx="5" ry="6.5" transform="rotate(28 ${x} ${y})" class="node"/>`).join('');
export const repeat = (count: number, draw: (i: number) => string) => Array.from({ length: count }, (_, i) => draw(i)).join('');
