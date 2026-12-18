// Один раз запекает текстуру карты (страны, границы, рельеф) в src/assets/map-texture.webp.
// Запуск: npm run bake-map
import { mkdirSync, readFileSync } from 'node:fs';
import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import sharp from 'sharp';
import { bounds } from '../src/data/map.ts';

const { L0, L1, B0, B1, PPD } = bounds;
const W = (L1 - L0) * PPD;
const H = (B1 - B0) * PPD;

const topo = JSON.parse(readFileSync(new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url), 'utf8'));
const countries: any = feature(topo, topo.objects.countries);
const borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);

const projection = geoEquirectangular().scale((PPD * 180) / Math.PI).translate([-L0 * PPD, B1 * PPD]);
const path = geoPath(projection);

// Крым в составе России
const CRIMEA_B: [number, number][] = [[33.52, 46.17], [33.75, 46.17], [34.0, 46.12], [34.47, 46.03], [34.9, 45.98], [35.3, 45.9]];
const CRIMEA: [number, number][] = [[32.2, 45.95], [33.42, 45.98], ...CRIMEA_B, [35.6, 45.6], [36.0, 45.55], [36.7, 45.5], [36.72, 45.15], [36.3, 44.85], [34.5, 44.25], [33.2, 44.3], [32.2, 45.3]];
const line = (pts: [number, number][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${projection(p)!.join(' ')}`).join('');

const svg = (body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`);

// 1. Суша: Россия и Казахстан светлее соседей
const isHome = (id: unknown) => id === '643' || id === '398';
const land = countries.features.map((f: any) => `<path d="${path(f) ?? ''}" fill="${isHome(f.id) ? '#20242B' : '#181B20'}"/>`).join('');
const clip = `<clipPath id="land">${countries.features.map((f: any) => `<path d="${path(f) ?? ''}"/>`).join('')}</clipPath>`;
const landPixels = await sharp(svg(`<defs>${clip}</defs>${land}<path d="${line(CRIMEA)}Z" fill="#20242B" clip-path="url(#land)"/>`)).ensureAlpha().raw().toBuffer();

// 2. Рельеф — по хребтам из v5
type Range = [[number, number][], number, number];
const RANGES: Range[] = [
  [[[59.4, 51.4], [58.9, 53.4], [59.3, 55.4], [59.6, 57.5], [59.3, 59.5], [59.2, 61.5], [59.7, 63.5], [60.7, 65.4], [63.3, 67.2], [65.8, 68.2], [66.5, 69]], 0.55, 0.8],
  [[[57.6, 52.2], [58.4, 54], [58.9, 55.5]], 1.3, 0.5], [[[58.7, 49.8], [58.3, 47.6]], 0.6, 0.28],
  [[[37.5, 44.9], [40, 43.6], [43, 42.9], [45.5, 42.4], [48.5, 41.3]], 0.8, 1],
  [[[84, 51.6], [86, 50.2], [88.5, 49.8], [90.2, 49.9]], 1.5, 1], [[[89, 52], [92, 52.6], [95, 53], [98, 52], [101, 51.8]], 1, 0.9],
  [[[87.6, 55.6], [88.9, 53.6]], 0.6, 0.5], [[[69, 42], [73, 42.4], [76, 42], [80, 42.3], [84, 43], [88, 43.3]], 1.4, 1],
  [[[78.4, 45.2], [81, 45.3]], 0.7, 0.7], [[[70, 39.4], [73.5, 38.8], [75, 38.6]], 1.7, 1], [[[54, 38.4], [59, 37.3]], 0.6, 0.55],
  [[[49, 36.7], [54, 36.3]], 0.7, 0.85], [[[104, 52], [107, 53.5], [109, 55.5], [111, 56.6]], 1, 0.6],
  [[[112, 51], [116, 52.5], [120, 54]], 1, 0.4], [[[120, 56], [125, 56.4]], 1, 0.5], [[[50.5, 62], [48.2, 64.5], [51, 66.4]], 0.6, 0.2],
  [[[95, 74.5], [105, 75.6]], 1, 0.3], [[[41, 43.5], [44, 41.5]], 1, 0.45],
];
const BLOBS: [number, number, number, number][] = [[94, 69, 3, 0.5], [102, 63, 6, 0.25], [73, 48.5, 4, 0.22], [33.5, 67.7, 0.7, 0.35]];
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
};
const segD = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
};
function elevation(lon: number, lat: number) {
  const k = Math.cos((lat * Math.PI) / 180);
  let h = 0;
  for (const [pts, width, top] of RANGES) {
    let d = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      d = Math.min(d, segD(lon * k, lat, pts[i]![0] * k, pts[i]![1], pts[i + 1]![0] * k, pts[i + 1]![1]));
    }
    if (d < width * 3) h = Math.max(h, top * Math.exp(-((d / width) ** 2)));
  }
  for (const [blon, blat, width, top] of BLOBS) {
    const d = Math.hypot((lon - blon) * k, lat - blat);
    if (d < width * 2.5) h = Math.max(h, top * Math.exp(-((d / width) ** 2)));
  }
  return h * (0.6 + 0.5 * noise(lon * 1.2, lat * 1.2)) + h * 0.1 * noise(lon * 5, lat * 5);
}

const S = 8;
const cols = (L1 - L0) * S;
const rows = (B1 - B0) * S;
const heights = new Float32Array(cols * rows);
for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) heights[y * cols + x] = elevation(L0 + (x + 0.5) / S, B1 - (y + 0.5) / S);
const shade = Buffer.alloc(cols * rows * 4);
for (let y = 1; y < rows - 1; y++) {
  for (let x = 1; x < cols - 1; x++) {
    const i = y * cols + x;
    const dx = (heights[i + 1]! - heights[i - 1]!) * 7;
    const dy = (heights[i - cols]! - heights[i + cols]!) * 7;
    const sh = (dx * 0.55 - dy * 0.55 + 0.62) / Math.hypot(dx, dy, 1) - 0.62;
    const o = i * 4;
    if (sh > 0) {
      shade.set([232, 226, 210, Math.min(95, sh * 240 + heights[i]! * 30)], o);
    } else {
      shade[o + 3] = Math.min(160, -sh * 340);
    }
  }
}
const relief = await sharp(shade, { raw: { width: cols, height: rows, channels: 4 } }).resize(W, H).raw().toBuffer();

// Тени и свет только по суше, море остаётся ровным
const sea = [10, 13, 18];
const out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  const mask = landPixels[i * 4 + 3]! / 255;
  const a = relief[i * 4 + 3]! / 255;
  for (let c = 0; c < 3; c++) {
    const ground = landPixels[i * 4 + c]! * (1 - a) + relief[i * 4 + c]! * a;
    out[i * 3 + c] = Math.round(sea[c]! * (1 - mask) + ground * mask);
  }
}

// 3. Границы поверх
const stroke = `fill="none" stroke="rgba(150,160,175,.5)" stroke-width="2"`;
const overlay = svg(`<path d="${path(borders) ?? ''}" ${stroke}/><path d="${line(CRIMEA_B)}" ${stroke}/>`);

mkdirSync(new URL('../src/assets/', import.meta.url), { recursive: true });
const target = new URL('../src/assets/map-texture.webp', import.meta.url);
await sharp(out, { raw: { width: W, height: H, channels: 3 } })
  .composite([{ input: overlay }])
  .webp({ quality: 86 })
  .toFile(decodeURIComponent(target.pathname).replace(/^\/([A-Za-z]:)/, '$1'));
console.log(`map-texture.webp ${W}×${H}`);
