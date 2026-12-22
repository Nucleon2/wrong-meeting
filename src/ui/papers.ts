import type { Clue, HotspotId } from '../contracts';
import { fit, withFaces, grain, seeded, SANS, SERIF, HAND, TYPE, INK, GREEN, BRASS, CREAM, RED, type G } from './canvas';

const SIZE: Record<HotspotId, [number, number]> = {
  whiteboard: [1400, 900], printer: [900, 1200], calendar: [1100, 950], stickynote: [800, 800], fridge: [800, 860], bin: [900, 1100],
  phone: [760, 1100], directory: [900, 1200], deskphoto: [1100, 860], trophy: [1200, 760], coffee: [1100, 700], watercooler: [900, 1100],
};

type Draw = (g: G, w: number, h: number, c: Clue, r: () => number) => void;

const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/** The clue's own lines, sharing one box. */
function lines(g: G, c: Clue, x: number, y: number, w: number, h: number, size: number, font: string, colour: string, opts: { weight?: number; align?: CanvasTextAlign; tilt?: number; rand?: () => number } = {}) {
  const n = Math.max(1, c.lines.length), rh = Math.min(h / n, size * 2.4);
  c.lines.forEach((l, i) => {
    g.save();
    g.translate(x, y + i * rh);
    if (opts.tilt && opts.rand) g.rotate((opts.rand() - 0.5) * opts.tilt);
    fit(g, l, { x: 0, y: 0, w, h: rh, size, font, colour, weight: opts.weight, align: opts.align, valign: 'middle', leading: 1.05, min: 22 });
    g.restore();
  });
}
const head = (g: G, s: string, x: number, y: number, w: number, h: number, size: number, font = SANS, colour = INK, weight = 800, align: CanvasTextAlign = 'left') =>
  fit(g, s, { x, y, w, h, size, font, colour, weight, align, valign: 'middle', min: 20 });

function sheet(g: G, w: number, h: number, r: () => number, colour: string) {
  rect(g, colour, 0, 0, w, h);
  grain(g, w, h, r);
}

const DRAW: Record<HotspotId, Draw> = {
  whiteboard(g, w, h, c, r) {
    rect(g, '#8E9294', 0, 0, w, h); rect(g, '#F4F6F3', 24, 24, w - 48, h - 72);
    g.strokeStyle = 'rgba(63,110,140,0.09)'; g.lineWidth = 40; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(r() * w, r() * h * 0.85); g.lineTo(r() * w, r() * h * 0.85); g.stroke(); }
    lines(g, c, 90, 70, w - 440, h - 190, 88, HAND, '#1F3F8A', { weight: 700, tilt: 0.03, rand: r });
    g.strokeStyle = RED; g.lineWidth = 7;
    g.beginPath(); g.moveTo(w - 320, 620); g.lineTo(w - 260, 520); g.lineTo(w - 180, 560); g.lineTo(w - 90, 380); g.lineTo(w - 140, 395); g.moveTo(w - 90, 380); g.lineTo(w - 86, 432); g.stroke();
    head(g, 'DO NOT RUB OFF!!', w - 340, 90, 280, 80, 56, HAND, RED, 700);
    rect(g, '#6F7375', 24, h - 48, w - 48, 24);
    ([[200, '#1F3F8A'], [390, RED], [580, GREEN]] as const).forEach(([x, col]) => rect(g, col, x, h - 68, 150, 22));
  },
  printer(g, w, h, c, r) {
    sheet(g, w, h, r, '#FBFAF6');
    head(g, 'VANTAGE & PELL', 80, 60, 500, 70, 44, SERIF, GREEN, 400);
    rect(g, BRASS, 80, 140, w - 160, 5);
    head(g, c.title, 80, 160, w - 160, 70, 34, TYPE, '#6B6F6C', 700);
    lines(g, c, 80, 270, w - 160, 700, 46, TYPE, INK);
    g.save(); g.translate(w - 260, h - 160); g.rotate(-0.22); g.strokeStyle = RED; g.lineWidth = 8; g.strokeRect(-170, -55, 340, 110);
    head(g, 'UNCOLLECTED', -160, -45, 320, 90, 46, TYPE, RED, 700, 'center'); g.restore();
    head(g, 'Page 1 of 1', 80, h - 80, 300, 40, 24, TYPE, '#6B6F6C', 400);
  },
  calendar(g, w, h, c, r) {
    sheet(g, w, h, r, '#FBFAF6');
    rect(g, GREEN, 0, 0, w, 170);
    head(g, c.title, 60, 30, w - 120, 110, 64, SERIF, CREAM, 400);
    for (let i = 0; i < 12; i++) { g.fillStyle = INK; g.beginPath(); g.arc(70 + i * 87, 18, 11, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i <= 5; i++) rect(g, '#B9B4A4', 40 + i * 204, 200, 2, h - 240);
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((d, i) => head(g, d, 40 + i * 204, 196, 204, 50, 28, SANS, INK, 800, 'center'));
    const n = Math.max(1, c.lines.length), rh = Math.min(170, (h - 300) / n);
    c.lines.forEach((l, i) => {
      const x = 56 + ((i * 2) % 4) * 70, y = 270 + i * rh;
      rect(g, ['#F6DE7A', '#BFD8C8', '#F2C3A7', '#CBDDEB'][i % 4], x, y, w - x - 60, rh - 18);
      head(g, l, x + 24, y + 6, w - x - 108, rh - 30, 50, HAND, INK, 700);
    });
  },
  stickynote(g, w, h, c, r) {
    sheet(g, w, h, r, '#F6DE7A');
    rect(g, 'rgba(255,255,255,0.35)', 0, 0, w, 110);
    lines(g, c, 60, 140, w - 120, h - 220, 96, HAND, INK, { weight: 700, tilt: 0.04, rand: r });
  },
  fridge(g, w, h, c, r) {
    sheet(g, w, h, r, CREAM);
    for (let y = 190; y < h - 40; y += 66) rect(g, 'rgba(63,110,140,0.25)', 40, y, w - 80, 2);
    g.fillStyle = RED; g.beginPath(); g.arc(w / 2, 62, 42, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(w / 2 - 13, 50, 13, 0, Math.PI * 2); g.fill();
    head(g, 'PLEASE READ', 60, 112, w - 120, 70, 46, SANS, RED, 800, 'center');
    lines(g, c, 60, 200, w - 120, h - 250, 74, HAND, INK, { weight: 700, align: 'center' });
  },
  bin(g, w, h, c, r) {
    sheet(g, w, h, r, '#E9E5D8');
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? 'rgba(20,24,28,0.035)' : 'rgba(255,255,255,0.22)';
      g.beginPath(); g.moveTo(r() * w, r() * h); g.lineTo(r() * w, r() * h); g.lineTo(r() * w, r() * h); g.fill();
    }
    head(g, 'DRAFT — NOT TO BE SEEN', 70, 70, w - 140, 70, 40, TYPE, RED, 700);
    lines(g, c, 70, 190, w - 140, h - 300, 52, TYPE, INK, { tilt: 0.04, rand: r });
    g.strokeStyle = 'rgba(90,58,34,0.35)'; g.lineWidth = 14; g.beginPath(); g.arc(w - 200, h - 190, 100, 0.3, 5.6); g.stroke();
  },
  phone(g, w, h, c, r) {
    rect(g, '#22282C', 0, 0, w, h); grain(g, w, h, r, 1500);
    rect(g, '#AFC3A4', 60, 70, w - 120, 620);
    head(g, c.title, 90, 90, w - 180, 70, 38, TYPE, '#1B2A1E', 700);
    rect(g, '#1B2A1E', 90, 170, w - 180, 4);
    lines(g, c, 90, 200, w - 180, 460, 46, TYPE, '#1B2A1E');
    '123456789*0#'.split('').forEach((k, i) => {
      const x = 130 + (i % 3) * 180, y = 730 + Math.floor(i / 3) * 90;
      rect(g, CREAM, x, y, 140, 66);
      head(g, k, x, y, 140, 66, 38, SANS, INK, 800, 'center');
    });
  },
  directory(g, w, h, c, r) {
    rect(g, '#3A2617', 0, 0, w, h); rect(g, BRASS, 30, 30, w - 60, h - 60); rect(g, GREEN, 48, 48, w - 96, h - 96);
    grain(g, w, h, r, 1500);
    head(g, 'THE PELL BUILDING', 80, 90, w - 160, 90, 60, SERIF, CREAM, 400, 'center');
    head(g, c.title, 80, 185, w - 160, 50, 30, SANS, '#D8B76A', 600, 'center');
    rect(g, BRASS, 120, 260, w - 240, 4);
    lines(g, c, 100, 300, w - 200, h - 400, 52, SANS, '#FFFFFF', { align: 'center', weight: 600 });
  },
  deskphoto(g, w, h, c, r) {
    rect(g, '#5A3A22', 0, 0, w, h); rect(g, CREAM, 40, 40, w - 80, h - 80);
    rect(g, '#8FA9B8', 80, 80, w - 160, 500); rect(g, '#7A8A5A', 80, 430, w - 160, 150);
    for (let i = 0; i < 4; i++) {
      const x = 210 + i * 220, y = 300 + r() * 60, shirt = [GREEN, RED, '#3F6E8C', BRASS][i];
      g.fillStyle = shirt; g.beginPath(); g.ellipse(x, y + 190, 82, 130, 0, Math.PI, 0); g.fill(); rect(g, shirt, x - 82, y + 190, 164, 580 - y - 190);
      g.fillStyle = ['#D9A67E', '#8D5A3B', '#E8C4A0', '#B57A52'][i]; g.beginPath(); g.arc(x, y, 62, 0, Math.PI * 2); g.fill();
    }
    lines(g, c, 100, 600, w - 200, h - 660, 60, HAND, INK, { weight: 700, align: 'center' });
    grain(g, w, h, r, 2500);
  },
  trophy(g, w, h, c, r) {
    rect(g, '#3A2617', 0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
    for (let i = 0; i < 40; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 20, w * 0.6, y - 20, w, y + 8); g.stroke(); }
    rect(g, '#8A6C36', 90, 80, w - 180, h - 160); rect(g, '#C7A664', 102, 92, w - 204, h - 184);
    for (const [x, y] of [[125, 115], [w - 125, 115], [125, h - 115], [w - 125, h - 115]]) { g.fillStyle = '#6E5527'; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill(); }
    head(g, c.title, 160, 120, w - 320, 100, 56, SERIF, '#2A1D08', 400, 'center');
    rect(g, '#6E5527', 300, 235, w - 600, 3);
    lines(g, c, 160, 260, w - 320, h - 390, 60, SERIF, '#2A1D08', { align: 'center' });
  },
  coffee(g, w, h, c, r) {
    sheet(g, w, h, r, '#C9A77A');
    head(g, 'THE DAILY GRIND · LOYALTY CARD', 60, 40, w - 120, 70, 40, SANS, '#3A2617', 800, 'center');
    for (let i = 0; i < 8; i++) {
      const x = 130 + i * 120;
      g.strokeStyle = '#3A2617'; g.lineWidth = 5; g.beginPath(); g.arc(x, 180, 44, 0, Math.PI * 2); g.stroke();
      if (i < 6) { g.fillStyle = '#5A3A22'; g.beginPath(); g.ellipse(x, 180, 27, 33, 0.5, 0, Math.PI * 2); g.fill(); }
    }
    lines(g, c, 80, 270, w - 160, h - 310, 70, HAND, INK, { weight: 700, align: 'center' });
    g.strokeStyle = 'rgba(90,58,34,0.4)'; g.lineWidth = 12; g.beginPath(); g.arc(w - 130, h - 90, 90, 0, 5.2); g.stroke();
  },
  watercooler(g, w, h, c, r) {
    sheet(g, w, h, r, '#FBFAF6');
    rect(g, '#3F6E8C', 0, 0, w, 220);
    head(g, c.title, 60, 40, w - 120, 140, 76, SANS, '#FFFFFF', 800, 'center');
    lines(g, c, 70, 270, w - 140, h - 460, 58, SANS, INK, { align: 'center', weight: 600 });
    for (let i = 0; i < 8; i++) {
      rect(g, '#B9B4A4', 40 + i * 105, h - 160, 2, 160);
      if (i === 3 || i === 6) rect(g, INK, 42 + i * 105, h - 158, 100, 158);
    }
  },
};

export function drawPaper(clue: Clue, canvas: HTMLCanvasElement): void {
  withFaces(() => paint(clue, canvas));
}

function paint(clue: Clue, canvas: HTMLCanvasElement) {
  const spot: HotspotId = DRAW[clue.spot] ? clue.spot : 'printer';
  const [w, h] = SIZE[spot];
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.save();
  DRAW[spot](g, w, h, clue, seeded(clue.id + spot));
  g.restore();
}
