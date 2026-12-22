/** Shared canvas lettering for slides and papers. */
export type G = CanvasRenderingContext2D;
export const SANS = '"Libre Franklin", "Franklin Gothic Medium", Arial, sans-serif';
export const SERIF = '"Libre Caslon Display", Georgia, serif';
export const HAND = 'Caveat, "Comic Sans MS", cursive';
export const TYPE = '"Courier Prime", "Courier New", monospace';
export const INK = '#14181C', GREEN = '#17352B', BRASS = '#B08D4C', CREAM = '#EFE6D2', RED = '#C8402F';

export function wrap(g: G, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of String(text ?? '').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > max) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

export interface FitOpts {
  x: number; y: number; w: number; h: number; size: number; min?: number; font: string; weight?: number | string;
  colour?: string; align?: CanvasTextAlign; valign?: 'top' | 'middle' | 'bottom'; leading?: number;
}
/** Draw text inside a box, shrinking until it fits. Returns the height used. */
export function fit(g: G, text: string, o: FitOpts): number {
  const lead = o.leading ?? 1.2;
  let size = o.size, lines: string[] = [];
  for (;;) {
    g.font = `${o.weight ?? 400} ${size}px ${o.font}`;
    lines = wrap(g, text, o.w);
    const fits = lines.length * size * lead <= o.h + size * 0.25 && lines.every((l) => g.measureText(l).width <= o.w);
    if (fits || size <= (o.min ?? 14)) break;
    size -= 2;
  }
  const height = lines.length * size * lead;
  const top = o.valign === 'middle' ? o.y + (o.h - height) / 2 : o.valign === 'bottom' ? o.y + o.h - height : o.y;
  g.fillStyle = o.colour ?? INK;
  g.textAlign = o.align ?? 'left';
  g.textBaseline = 'middle';
  const x = o.align === 'center' ? o.x + o.w / 2 : o.align === 'right' ? o.x + o.w : o.x;
  lines.forEach((l, i) => g.fillText(l, x, top + size * lead * (i + 0.5), o.w));
  return height;
}

/** Repeatable noise so a paper looks the same each time it is drawn. */
export function seeded(key: string): () => number {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
export function grain(g: G, w: number, h: number, rand: () => number, n = 4000) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(90,58,34,0.07)' : 'rgba(255,255,255,0.12)';
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
}

/** Paint now, and once more if a typeface was still on its way. */
export function withFaces(paint: () => void) {
  paint();
  if (document.fonts.status === 'loading') void document.fonts.ready.then(paint);
}
