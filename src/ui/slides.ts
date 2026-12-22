import type { Slide } from '../contracts';
import { fit, withFaces, SANS, SERIF, INK, GREEN, BRASS, CREAM, RED, type G } from './canvas';

/** The Vantage & Pell corporate template, circa 2010. Everything is big enough to read across a room. */
const W = 1600, H = 900;
const SERIES = [GREEN, BRASS, '#3F6E8C', RED, '#7A8A5A', '#5A3A22', '#9AA4A0', '#D8B76A'];
const PALE = '#F6F3EA', GREY = '#6B6F6C', LINE = '#C9C2AE';

const box = (g: G, x: number, y: number, w: number, h: number, fill: string, shadow = true) => {
  if (shadow) { g.fillStyle = 'rgba(20,24,28,0.18)'; g.fillRect(x + 8, y + 9, w, h); }
  g.fillStyle = fill; g.fillRect(x, y, w, h);
};
const text = (g: G, s: string, x: number, y: number, w: number, h: number, size: number, colour = INK, weight: number | string = 400, align: CanvasTextAlign = 'left') =>
  fit(g, s, { x, y, w, h, size, font: SANS, weight, colour, align, valign: 'middle', min: 18 });

function logo(g: G, x: number, y: number, s: number, fg: string) {
  g.strokeStyle = BRASS; g.lineWidth = s * 0.07;
  g.strokeRect(x, y, s, s);
  g.fillStyle = fg; g.font = `400 ${s * 0.46}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('V&P', x + s / 2, y + s * 0.54, s * 0.9);
}

function frame(g: G, title: string, info: { deck: string; index: number; total: number }) {
  g.fillStyle = PALE; g.fillRect(0, 0, W, H);
  g.fillStyle = GREEN; g.fillRect(0, 0, W, 158);
  g.fillStyle = BRASS; g.fillRect(0, 158, W, 10);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(1160 + i * 110, 0); g.lineTo(1220 + i * 110, 0); g.lineTo(1100 + i * 110, 158); g.lineTo(1040 + i * 110, 158); g.fill(); }
  text(g, title, 70, 14, 1330, 134, 66, '#FFFFFF', 800);
  logo(g, 1456, 40, 80, '#FFFFFF');
  g.fillStyle = LINE; g.fillRect(70, 838, W - 140, 2);
  text(g, `Vantage & Pell  |  ${info.deck}  |  Strictly confidential`, 70, 848, 1200, 40, 22, GREY);
  text(g, `${info.index + 1} of ${info.total}`, 1330, 848, 200, 40, 22, GREY, 600, 'right');
}

function callout(g: G, s: string, x: number, y: number, w: number, h: number) {
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.035);
  box(g, -w / 2, -h / 2, w, h, '#F6DE7A');
  text(g, s, -w / 2 + 24, -h / 2 + 12, w - 48, h - 24, 40, INK, 800, 'center');
  g.restore();
}

export function drawSlide(slide: Slide, canvas: HTMLCanvasElement, info: { deck: string; index: number; total: number }): void {
  withFaces(() => paint(slide, canvas, info));
}

function paint(slide: Slide, canvas: HTMLCanvasElement, info: { deck: string; index: number; total: number }) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.save();
  if (slide.kind === 'title') {
    g.fillStyle = GREEN; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(176,141,76,0.35)'; g.lineWidth = 3;
    for (let r = 160; r < 800; r += 80) { g.beginPath(); g.arc(1600, 900, r, Math.PI, Math.PI * 1.5); g.stroke(); }
    logo(g, 100, 90, 130, CREAM);
    text(g, 'VANTAGE & PELL', 260, 120, 700, 70, 40, BRASS, 800);
    fit(g, slide.title, { x: 100, y: 270, w: 1350, h: 300, size: 128, font: SERIF, colour: '#FFFFFF', valign: 'bottom', leading: 1.08 });
    g.fillStyle = BRASS; g.fillRect(100, 605, 420, 12);
    text(g, slide.subtitle, 100, 640, 1200, 110, 46, CREAM);
    text(g, slide.footer ?? `${info.deck}  |  Strictly confidential`, 100, 800, 1100, 50, 28, '#A9BDB3');
  } else if (slide.kind === 'quote') {
    // "photo": a skyline at dusk in flat stock-picture shapes
    g.fillStyle = '#3F6E8C'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#E8B56A'; g.fillRect(0, 430, W, 120);
    g.fillStyle = '#D8894F'; g.fillRect(0, 550, W, 100);
    g.fillStyle = '#F6DE7A'; g.beginPath(); g.arc(1240, 470, 96, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 22; i++) {
      const h = 180 + ((i * 137) % 260), x = i * 76 - 20;
      g.fillStyle = i % 2 ? '#1C2B33' : '#24363F'; g.fillRect(x, H - h, 70, h);
      g.fillStyle = 'rgba(246,222,122,0.55)';
      for (let y = H - h + 20; y < H - 20; y += 36) if ((y + i * 31) % 72 < 36) g.fillRect(x + 14, y, 12, 16);
    }
    g.fillStyle = 'rgba(10,20,24,0.72)'; g.fillRect(150, 130, 1300, 600);
    fit(g, '“', { x: 190, y: 120, w: 200, h: 250, size: 260, font: SERIF, colour: BRASS, min: 200 });
    fit(g, slide.quote, { x: 260, y: 240, w: 1080, h: 340, size: 92, font: SERIF, colour: '#FFFFFF', align: 'center', valign: 'middle' });
    text(g, `— ${slide.by}`, 260, 610, 1080, 70, 40, CREAM, 600, 'right');
    logo(g, 1470, 30, 90, '#FFFFFF');
  } else {
    frame(g, slide.title, info);
    if (slide.kind === 'bullets') {
      const n = Math.max(1, slide.bullets.length), rowH = Math.min(150, 600 / n);
      slide.bullets.forEach((b, i) => {
        const y = 200 + i * rowH;
        box(g, 90, y + rowH / 2 - 17, 34, 34, i % 2 ? BRASS : GREEN);
        text(g, b, 160, y, 1340, rowH, 54);
      });
      if (slide.footnote) text(g, `* ${slide.footnote}`, 90, 788, 1420, 46, 26, GREY);
    } else if (slide.kind === 'bar' || slide.kind === 'line') {
      chart(g, slide.kind, slide.labels, slide.values, slide.unit ?? '');
      if (slide.callout) callout(g, slide.callout, 1175, 205, 365, 210);
    } else if (slide.kind === 'pie') {
      pie(g, slide.labels, slide.values, slide.unit ?? '');
      if (slide.callout) callout(g, slide.callout, 90, 700, 560, 120);
    } else if (slide.kind === 'matrix') {
      const x0 = 260, y0 = 200, cw = 620, ch = 270;
      ['#DCE6DF', '#B9CDBF', '#EFE6D2', '#E5CF9C'].forEach((c, i) => {
        const x = x0 + (i % 2) * (cw + 12), y = y0 + Math.floor(i / 2) * (ch + 12);
        box(g, x, y, cw, ch, c);
        text(g, slide.cells[i], x + 30, y + 24, cw - 60, ch - 48, 58, INK, 800, 'center');
      });
      g.fillStyle = INK; g.fillRect(225, 200, 6, 566); g.fillRect(225, 766, 1290, 6);
      g.beginPath(); g.moveTo(228, 178); g.lineTo(212, 208); g.lineTo(244, 208); g.fill();
      g.beginPath(); g.moveTo(1540, 769); g.lineTo(1510, 753); g.lineTo(1510, 785); g.fill();
      text(g, slide.x[0], 260, 784, 500, 46, 32, INK, 600);
      text(g, slide.x[1], 1010, 784, 500, 46, 32, INK, 600, 'right');
      g.translate(175, 766); g.rotate(-Math.PI / 2);
      text(g, slide.y[0], 0, -30, 270, 60, 32, INK, 600);
      text(g, slide.y[1], 290, -30, 270, 60, 32, INK, 600, 'right');
    } else if (slide.kind === 'org') org(g, slide.nodes);
    else if (slide.kind === 'table') {
      const cols = Math.max(1, slide.columns.length), rows = slide.rows.length + 1;
      const rh = Math.min(110, 610 / rows), x0 = 80, w = 1440;
      const first = w * Math.max(0.34, 1 / cols);
      const widths = cols > 1 ? [first, ...Array(cols - 1).fill((w - first) / (cols - 1))] : [w];
      [slide.columns, ...slide.rows].forEach((row, r) => {
        const y = 200 + r * rh;
        g.fillStyle = r === 0 ? BRASS : r % 2 ? '#FFFFFF' : '#E6E2D3'; g.fillRect(x0, y, w, rh - 4);
        let x = x0;
        widths.forEach((cw, c) => { text(g, row[c] ?? '', x + 22, y + 4, cw - 44, rh - 12, 40, r === 0 ? '#FFFFFF' : INK, r === 0 || c === 0 ? 800 : 400, c ? 'center' : 'left'); x += cw; });
      });
    } else if (slide.kind === 'venn') {
      g.globalAlpha = 0.72;
      for (const [cx, c] of [[610, GREEN], [990, BRASS]] as const) { g.fillStyle = c; g.beginPath(); g.arc(cx, 505, 310, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      text(g, slide.sets[0], 330, 400, 310, 210, 58, '#FFFFFF', 800, 'center');
      text(g, slide.sets[1], 960, 400, 310, 210, 58, INK, 800, 'center');
      text(g, slide.overlap, 705, 390, 190, 230, 40, '#FFFFFF', 800, 'center');
    } else if (slide.kind === 'flow') {
      const n = Math.max(1, slide.steps.length);
      const perRow = n > 4 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / perRow);
      const sw = 1460 / perRow, sh = rows > 1 ? 210 : 280;
      slide.steps.forEach((s, i) => {
        const x = 70 + (i % perRow) * sw, y = (rows > 1 ? 220 : 320) + Math.floor(i / perRow) * (sh + 40);
        g.fillStyle = SERIES[i % 3];
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw - 44, y); g.lineTo(x + sw - 4, y + sh / 2); g.lineTo(x + sw - 44, y + sh);
        g.lineTo(x, y + sh); if (i % perRow) g.lineTo(x + 40, y + sh / 2); g.closePath(); g.fill();
        text(g, String(i + 1), x + 50, y + 14, 60, 50, 36, CREAM, 800);
        text(g, s, x + 50, y + 62, sw - 110, sh - 82, 40, '#FFFFFF', 800, 'center');
      });
      if (slide.callout) callout(g, slide.callout, 500, 705, 600, 115);
    }
  }
  g.restore();
}

function chart(g: G, kind: 'bar' | 'line', labels: string[], values: number[], unit: string) {
  // Anika sits in front of the lower right corner, so the last bar stops short of her.
  const x0 = 130, y0 = 750, w = 1010, h = 450;
  const max = Math.max(1, ...values) * 1.08, min = Math.min(0, ...values);
  const Y = (v: number) => y0 - ((v - min) / (max - min || 1)) * h;
  const money = /^[£$€]/.test(unit);
  const fmt = (v: number) => (money ? `${unit[0]}${v.toLocaleString('en-GB')}${unit.slice(1)}` : `${v.toLocaleString('en-GB')}${unit && !/^[%xkKmM]/.test(unit) ? ' ' : ''}${unit}`);
  for (let i = 0; i <= 4; i++) {
    const v = min + ((max - min) * i) / 4;
    g.fillStyle = LINE; g.fillRect(x0, Y(v), w, 2);
    text(g, String(Math.round(v)), 30, Y(v) - 20, 84, 40, 26, GREY, 400, 'right');
  }
  const n = Math.max(1, values.length), step = w / n;
  const X = (i: number) => x0 + step * (i + 0.5);
  if (kind === 'line') {
    g.strokeStyle = GREEN; g.lineWidth = 12; g.lineJoin = 'round';
    g.beginPath(); values.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)))); g.stroke();
  }
  values.forEach((v, i) => {
    if (kind === 'bar') {
      const bw = Math.min(170, step * 0.62);
      box(g, X(i) - bw / 2, Math.min(Y(v), Y(0)), bw, Math.abs(Y(0) - Y(v)), i === n - 1 ? BRASS : GREEN);
    } else { g.fillStyle = BRASS; g.beginPath(); g.arc(X(i), Y(v), 17, 0, Math.PI * 2); g.fill(); }
    text(g, fmt(v), X(i) - step / 2, Y(Math.max(v, 0)) - 68, step, 46, 36, INK, 800, 'center');
    text(g, labels[i] ?? '', X(i) - step / 2 + 6, y0 + 14, step - 12, 66, 32, INK, 600, 'center');
  });
  g.fillStyle = INK; g.fillRect(x0, Y(0), w, 4);
}

function pie(g: G, labels: string[], values: number[], unit: string) {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const cx = 480, cy = 425, r = 225;
  const slices = (dy: number, shade: boolean) => {
    let a = -Math.PI / 2;
    values.forEach((v, i) => {
      const b = a + (Math.max(0, v) / total) * Math.PI * 2;
      g.fillStyle = SERIES[i % SERIES.length];
      g.beginPath(); g.moveTo(cx, cy + dy); g.ellipse(cx, cy + dy, r * 1.1, r * 0.9, 0, a, b); g.closePath(); g.fill();
      if (shade) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill(); }
      a = b;
    });
  };
  for (let d = 34; d > 0; d -= 4) slices(d, true); // the obligatory fake 3D
  slices(0, false);
  const rh = Math.min(100, 580 / Math.max(1, values.length));
  values.forEach((v, i) => {
    const y = 220 + i * rh;
    box(g, 850, y + rh / 2 - 22, 44, 44, SERIES[i % SERIES.length]);
    text(g, labels[i] ?? '', 920, y, 420, rh, 40);
    text(g, `${v}${unit}`, 1350, y, 170, rh, 46, INK, 800, 'right');
  });
}

function org(g: G, nodes: { name: string; role: string; parent?: number }[]) {
  const depth = nodes.map((_, i) => {
    let d = 0, j = i;
    while (d < 5) { const p = nodes[j].parent; if (p == null || p === j || !nodes[p]) break; j = p; d++; }
    return d;
  });
  const levels: number[][] = [];
  depth.forEach((d, i) => (levels[d] ??= []).push(i));
  const lv = Math.max(1, levels.length), bh = Math.min(140, 460 / lv), gap = lv > 1 ? (600 - bh * lv) / (lv - 1) : 0;
  const pos: { x: number; y: number; w: number }[] = [];
  levels.forEach((ids, d) => {
    ids?.sort((a, b) => (pos[nodes[a].parent ?? 0]?.x ?? 0) - (pos[nodes[b].parent ?? 0]?.x ?? 0));
    ids?.forEach((id, k) => {
      const cell = 1460 / ids.length, w = Math.min(360, cell - 24);
      pos[id] = { x: 70 + cell * (k + 0.5) - w / 2, y: 200 + d * (bh + gap), w };
    });
  });
  g.fillStyle = INK;
  nodes.forEach((n, i) => {
    const a = pos[i], b = n.parent != null && n.parent !== i ? pos[n.parent] : undefined;
    if (!a || !b) return;
    const mid = a.y - gap / 2, ax = a.x + a.w / 2, bx = b.x + b.w / 2;
    g.fillRect(bx - 2, b.y + bh, 4, mid - b.y - bh);
    g.fillRect(Math.min(ax, bx) - 2, mid - 2, Math.abs(ax - bx) + 4, 4);
    g.fillRect(ax - 2, mid, 4, a.y - mid);
  });
  nodes.forEach((n, i) => {
    const p = pos[i];
    if (!p) return;
    const top = depth[i] === 0;
    box(g, p.x, p.y, p.w, bh, top ? GREEN : '#FFFFFF');
    g.fillStyle = BRASS; g.fillRect(p.x, p.y, p.w, 10);
    text(g, n.name, p.x + 12, p.y + 14, p.w - 24, bh * 0.45, 36, top ? '#FFFFFF' : INK, 800, 'center');
    text(g, n.role, p.x + 12, p.y + bh * 0.54, p.w - 24, bh * 0.4, 28, top ? CREAM : GREY, 400, 'center');
  });
}
