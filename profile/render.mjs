import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

import { buildSampleData, computeStreaks, shares } from './metrics.mjs';
import { mulberry32 } from './random.mjs';
import { makePreview } from './preview-page.mjs';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_REGULAR_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

// ---------------------------------------------------------------------------
// 5x7 Pixel Font (uppercase A-Z, 0-9, punctuation)
// ---------------------------------------------------------------------------
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

// ---------------------------------------------------------------------------
// Simple Icons index + crisp 24x24 line-icon fallbacks
// ---------------------------------------------------------------------------
const ICON_MAP = new Map();
for (const val of Object.values(simpleIcons)) {
  if (val && typeof val === 'object' && val.slug && val.path) {
    ICON_MAP.set(val.slug.toLowerCase(), val.path);
  }
}

const LINE_ICON_FALLBACKS = {
  linkedin: (color) =>
    `<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/>` +
    `<circle cx="8" cy="8.5" r="1.2" fill="${color}"/>` +
    `<path d="M8 11.2V16.8M12 16.8V11.2M12 13.4C12 11.8 13.2 11.2 14.3 11.2C15.5 11.2 16.2 12 16.2 13.4V16.8" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  mail: (color) =>
    `<rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="${color}" stroke-width="1.8"/>` +
    `<path d="M3.5 6L12 12.8L20.5 6" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  email: (color) => LINE_ICON_FALLBACKS.mail(color),
  globe: (color) =>
    `<circle cx="12" cy="12" r="9" fill="none" stroke="${color}" stroke-width="1.8"/>` +
    `<path d="M3.5 12H20.5M12 3C14.5 5.6 15.8 8.7 15.8 12C15.8 15.3 14.5 18.4 12 21C9.5 18.4 8.2 15.3 8.2 12C8.2 8.7 9.5 5.6 12 3Z" fill="none" stroke="${color}" stroke-width="1.6"/>`,
  default: (color) =>
    `<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/>` +
    `<path d="M9.5 8.5L6.5 12L9.5 15.5M14.5 8.5L17.5 12L14.5 15.5" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
};

function renderIcon(slug, size, color, x = 0, y = 0) {
  const key = (slug || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const siPath = ICON_MAP.get(key);
  const scale = size / 24;
  if (siPath) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${siPath}" fill="${color}"/></g>`;
  }
  const fallbackFn = LINE_ICON_FALLBACKS[key] || LINE_ICON_FALLBACKS.default;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${fallbackFn(color)}</g>`;
}

// ---------------------------------------------------------------------------
// Helpers: XML escaping, color interpolation, text wrapping, seeded PRNG
// ---------------------------------------------------------------------------
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(a, b, t) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function buildSevenShades(squares) {
  // squares = [empty, s1, s2, s3, s4]
  // Produce 7 distinct accent shades from light-accent (index 1) to full-accent (index 7)
  // while keeping index 0 as the empty square.
  const [s0, s1, s2, s3, s4] = squares;
  return [s0, mixHex(s0, s1, 0.55), s1, mixHex(s1, s2, 0.5), s2, mixHex(s2, s3, 0.55), s3, s4];
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function formatNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function formatShortDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

// ---------------------------------------------------------------------------
// Font Subsetting (JetBrains Mono 400 + 700, per card)
// ---------------------------------------------------------------------------
let fontRegularBuf;
let fontBoldBuf;

async function loadFonts() {
  [fontRegularBuf, fontBoldBuf] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
  ]);
}

function extractTextChars(svgBody) {
  const chars = new Set([' ']);
  // Strip tags inside <text> and decode common entities
  const matches = svgBody.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g);
  for (const m of matches) {
    const plain = m[1]
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    for (const ch of plain) {
      chars.add(ch);
    }
  }
  return [...chars].sort().join('');
}

async function buildFontFaceCss(chars, { useBold = true } = {}) {
  const safeChars = chars || ' ';
  const regSub = await subsetFont(fontRegularBuf, safeChars, { targetFormat: 'woff2' });
  let css = `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url('data:font/woff2;base64,${regSub.toString('base64')}') format('woff2');}\n`;
  if (useBold) {
    const boldSub = await subsetFont(fontBoldBuf, safeChars, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url('data:font/woff2;base64,${boldSub.toString('base64')}') format('woff2');}\n`;
  }
  return css;
}
// ---------------------------------------------------------------------------
// Photo -> 40x40 face pixel grid (sharp + border flood-fill background removal)
// ---------------------------------------------------------------------------
async function buildPortraitGrid(photoPath, faceCrop) {
  const fullPath = path.isAbsolute(photoPath) ? photoPath : path.join(ROOT, photoPath);
  const img = sharp(fullPath);
  const meta = await img.metadata();
  const minDim = Math.min(meta.width, meta.height);

  const cropSize = Math.round(minDim * (faceCrop?.size ?? 0.72));
  const left = Math.max(0, Math.min(meta.width - cropSize, Math.round(meta.width * (faceCrop?.x ?? 0.14))));
  const top = Math.max(0, Math.min(meta.height - cropSize, Math.round(meta.height * (faceCrop?.y ?? 0.0))));

  const size = 40;
  const { data } = await sharp(fullPath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample top-left and top-right corners to estimate plain background RGB
  const bgSamples = [];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      for (const cx of [x, size - 1 - x]) {
        const i = (y * size + cx) * 3;
        bgSamples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
  }
  const median = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const bgR = median(bgSamples.map((p) => p[0]));
  const bgG = median(bgSamples.map((p) => p[1]));
  const bgB = median(bgSamples.map((p) => p[2]));

  const colorDist = (idx) => {
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  // Flood-fill from borders so only the plain outer background becomes empty squares
  const isBg = new Uint8Array(size * size);
  const queue = [];
  const tryEnqueue = (x, y, thresh) => {
    const p = y * size + x;
    if (isBg[p]) return;
    if (colorDist(p * 3) <= thresh) {
      isBg[p] = 1;
      queue.push([x, y]);
    }
  };

  for (let x = 0; x < size; x++) {
    tryEnqueue(x, 0, 26);
    tryEnqueue(x, size - 1, 22);
  }
  for (let y = 0; y < size; y++) {
    tryEnqueue(0, y, 26);
    tryEnqueue(size - 1, y, 26);
  }

  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    for (const [nx, ny] of [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ]) {
      if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
        tryEnqueue(nx, ny, 30);
      }
    }
  }

  // Compute foreground luminance & contrast stretch (5th to 95th percentile)
  const lum = new Float32Array(size * size);
  const fgLums = [];
  for (let p = 0; p < size * size; p++) {
    const i = p * 3;
    const yVal = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    lum[p] = yVal;
    if (!isBg[p]) fgLums.push(yVal);
  }
  fgLums.sort((a, b) => a - b);
  const pLow = fgLums[Math.floor(fgLums.length * 0.04)] ?? 0;
  const pHigh = fgLums[Math.floor(fgLums.length * 0.96)] ?? 255;
  const span = Math.max(1, pHigh - pLow);

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const p = y * size + x;
      if (isBg[p]) {
        row.push({ isBg: true, t: 0 });
      } else {
        const norm = Math.max(0, Math.min(1, (lum[p] - pLow) / span));
        row.push({ isBg: false, t: norm });
      }
    }
    grid.push(row);
  }
  return grid;
}

// All SVG properties default to the finished composition. No animation is
// necessary for layout, including on clients that discard the style sheet.
const loop = {
  pop: '0%,100%{opacity:0;transform:scale(.28)}2%{opacity:1;transform:scale(1.09)}3.6%,85%{opacity:1;transform:scale(1)}89%{opacity:0;transform:scale(.28)}',
  enter:
    '0%,100%{opacity:0;transform:translateY(7px)}4%,85%{opacity:1;transform:translateY(0)}90%{opacity:0;transform:translateY(7px)}',
  flip: '0%,100%{opacity:0;transform:perspective(480px) rotateY(-88deg)}5%,85%{opacity:1;transform:perspective(480px) rotateY(0)}90%{opacity:0;transform:perspective(480px) rotateY(88deg)}',
  drop: '0%,100%{opacity:0;transform:translateY(-65px)}2.8%{opacity:1;transform:translateY(2px)}4%,85%{opacity:1;transform:translateY(0)}89%{opacity:0;transform:translateY(5px)}',
  draw: '0%,100%{transform:scaleY(0)}13%,86%{transform:scaleY(1)}93%{transform:scaleY(0)}',
  letter:
    '0%,100%{fill:var(--seed);transform:scale(.94)}3%,9%{fill:var(--end);transform:scale(1)}12%{fill:var(--shine);transform:scale(1.06)}15%,85%{fill:var(--end);transform:scale(1)}90%{fill:var(--seed);transform:scale(.94)}',
  noise: '0%,100%{fill:var(--seed)}5%,85%{fill:var(--end)}90%{fill:var(--seed)}',
  glow: '0%,100%{opacity:0}1.5%{opacity:1;transform:scale(1.17)}3%,72%{opacity:1;transform:scale(1)}76%{opacity:0;transform:scale(1)}',
};

const round = (value) => +value.toFixed(2);
const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const anim = (kind, ms = 0, css = '') => `class="${kind}" style="animation-delay:${Math.round(ms)}ms;${css}"`;
const group = (body, delay, kind = 'enter') => `<g ${anim(kind, delay)}>${body}</g>`;
const rect = (x, y, w, h, fill, rx = 3, extra = '') =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${rx}" fill="${fill}" ${extra}/>`;
const square = (x, y, size, color, delay, kind = 'pop') =>
  rect(x, y, size, size, color, round(size * 0.18), delay == null ? '' : anim(kind, delay));

function text(x, y, value, size, color, bold = false, anchor = 'start', max = Infinity) {
  const fs = Math.min(size, max / (0.61 * Math.max(1, [...String(value)].length)));
  return `<text x="${round(x)}" y="${round(y)}" fill="${color}" font-size="${round(fs)}" font-weight="${bold ? 700 : 400}" text-anchor="${anchor}">${esc(value)}</text>`;
}

function lines(value, limit) {
  const result = [];
  let line = '';
  for (const word of value.trim().split(/\s+/)) {
    if (line && line.length + word.length + 1 > limit) {
      result.push(line);
      line = '';
    }
    line += (line ? ' ' : '') + word;
  }
  if (line) result.push(line);
  return result;
}

const marks = {
  log: ['11001', '01011', '01110', '01000', '11000'],
  stack: ['00100', '01110', '11111', '00000', '11111'],
  stats: ['00001', '00101', '00101', '10101', '10101'],
  code: ['11011', '11011', '00000', '11011', '11011'],
  graph: ['01010', '11111', '00000', '11011', '11111'],
  folder: ['11000', '11111', '10001', '10001', '11111'],
  arrow: ['01111', '00011', '00101', '01001', '10000'],
  pin: ['01110', '11011', '10001', '11011', '01110', '00100'],
  check: ['00001', '00011', '10110', '11100', '01000'],
  prompt: ['10000', '01000', '00100', '01000', '10111'],
};
function mark(shape, x, y, color, step = 6, start = 0) {
  return marks[shape]
    .map((row, r) =>
      [...row]
        .map((v, c) =>
          v === '1' ? square(x + c * step, y + r * step, step - 0.8, color, start + 25 * (c + r)) : ''
        )
        .join('')
    )
    .join('');
}

async function svg({ title, w, h, body }, p) {
  const fonts = await buildFontFaceCss(extractTextChars(body));
  const animations = Object.entries(loop)
    .filter(([kind]) => body.includes(`class="${kind}"`))
    .map(
      ([kind, frames]) => `@keyframes ${kind}{${frames}}
.${kind}{transform-box:fill-box;transform-origin:${kind === 'draw' ? 'top' : 'center'};animation:${kind} 12s ease-in-out infinite both}`
    )
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style><![CDATA[
${fonts}text{font-family:"JetBrains Mono",monospace;font-variant-ligatures:none}
@media (prefers-reduced-motion:no-preference){
${animations}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
]]></style>
${rect(1, 1, w - 2, h - 2, p.card, 20, `stroke="${p.border}" stroke-width="2"`)}
${body}
</svg>\n`;
}

function cards(config, portrait, data, mode) {
  const p = config.colors[mode];
  const { card, border, secondary: muted, text: ink, squares: s } = p;
  const accent = s[4];
  const output = {};
  const put = (key, title, w, h, body) => {
    output[key] = { title, w, h, body };
  };
  const heading = (icon, label) => mark(icon, 33, 29, accent, 5.4) + text(76, 52, label, 28, ink, true);
  const badge = (w) =>
    data.isSample
      ? rect(w - 173, 23, 142, 35, s[0], 7, `stroke="${border}"`) +
        text(w - 102, 47, 'Sample data', 17, muted, true, 'middle')
      : '';
  const sample = data.isSample ? 'Sample data. ' : '';

  // Portrait and pixel lettering.
  const shades = buildSevenShades(s);
  const dark = mode === 'dark';
  const face = portrait
    .map((row, y) =>
      row
        .map(({ isBg, t }, x) => {
          const shade = isBg ? 0 : 1 + Math.round(6 * (dark ? t : 1 - t));
          return square(31 + 9 * x, 31 + 9 * y, 7.92, shades[shade], 13 * x + 15 * y);
        })
        .join('')
    )
    .join('\n');
  const glyphs = [...config.name.toUpperCase()].map((ch) => PIXEL_FONT_5X7[ch]);
  const width = glyphs.length * 6 - 1;
  const cols = Math.max(width + 4, 39);
  const pitch = 805 / cols;
  const rng = mulberry32(90412);
  const grid = list(11, (r) =>
    list(cols, (c) => {
      const pos = c - (cols - width) / 2;
      const lit = pos >= 0 && glyphs[Math.floor(pos / 6)]?.[r - 2]?.[pos % 6] === '1';
      const seed = s[rng() < 0.48 ? 0 : rng() < 0.75 ? 1 : 2];
      const fill = lit ? (dark ? accent : s[3]) : rng() < 0.84 ? s[0] : mixHex(s[0], s[1], 0.56);
      const vars = `--seed:${seed};--end:${fill};${lit ? '--shine:' + mixHex(card, '#FFFFFF', 0.72) : ''}`;
      return rect(
        443 + c * pitch,
        143 + (r - 5.5) * pitch,
        pitch - 3,
        pitch - 3,
        fill,
        3,
        anim(lit ? 'letter' : 'noise', 240 + (1040 * c) / cols + 10 * r, vars)
      );
    })
  );
  let role = lines(config.role, 48);
  if (role.length > 1) {
    const words = config.role.split(/\s+/);
    const breaks = words
      .slice(1)
      .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    const balance = (pair) => Math.abs(pair[0].length - pair[1].length);
    role = breaks.sort((a, b) => balance(a) - balance(b))[0] ?? role;
  }
  const subtitle = role
    .map((line, i) =>
      text(444, (role.length === 1 ? 308 : 292) + 34 * i, line, 27, i ? muted : ink, !i, 'start', 804)
    )
    .join('');
  const meta =
    mark('pin', 445, 359, accent, 4.3, 890) +
    text(481, 381, config.location, 22, muted, false, 'start', 350) +
    renderIcon('github', 26, accent, 850, 359) +
    text(888, 381, `@${config.username}`, 22, muted, true, 'start', 358);
  put(
    'header',
    `${config.name} — ${config.role} · ${config.location}`,
    1280,
    420,
    face + grid + group(subtitle, 790) + group(meta, 1030)
  );

  // The newest entry points to main. Hash only the message so dates can change.
  const first = 115,
    step = 56,
    h = first + (config.about.length - 1) * step + 44;
  let log =
    heading('log', 'git log --graph') +
    text(1246, 51, 'About me', 21, muted, true, 'end') +
    rect(32, 75, 1216, 2, border) +
    rect(46, first, 4, h - first - 44, s[2], 1, anim('draw', 140));
  config.about.forEach(({ message, date }, i) => {
    const y = first + i * step;
    let row =
      square(37, y - 11, 22, card) +
      square(40, y - 8, 16, i ? s[3] : accent) +
      text(76, y + 7, shortHash(message), 20, accent, true);
    if (!i)
      row +=
        rect(180, y - 17, 176, 34, s[0], 5) + text(268, y + 6, '(HEAD -> main)', 18, accent, true, 'middle');
    const x = i ? 180 : 370;
    row +=
      text(x, y + 7, message, 20, ink, false, 'start', 1090 - x) +
      text(1246, y + 7, date, 19, muted, false, 'end', 133);
    log += group(row, 120 + (1350 * i) / Math.max(1, config.about.length - 1));
  });
  put('about', config.about.map((a) => a.date + ' — ' + a.message).join('. '), 1280, h, log);

  const tiles = config.stack
    .map(({ name, icon }, i) => {
      const x = 32 + (i % 8) * 154,
        y = 82 + Math.floor(i / 8) * 154;
      const tile =
        rect(x, y, 138, 138, mixHex(card, s[0], 0.6), 12, `stroke="${border}" stroke-width="1.5"`) +
        renderIcon(icon, 55, ink, x + 41.5, y + 22) +
        text(x + 69, y + 113, name, 20, ink, true, 'middle', 126);
      return group(tile, 80 + i * 90, 'flip');
    })
    .join('');
  put(
    'stack',
    'Stack — ' + config.stack.map((t) => t.name).join(', '),
    1280,
    98 + 154 * Math.ceil(config.stack.length / 8),
    heading('stack', 'Tech stack') +
      text(1246, 51, `${config.stack.length} tools`, 21, muted, true, 'end') +
      tiles
  );

  // Public contribution totals cover the calendar. Stars and repos are snapshots.
  const { commits, pullRequests, issues, stars, repos, followers } = data.stats;
  const values = [commits, pullRequests, issues, stars, repos];
  const labels = ['Commits', 'PRs', 'Issues', 'Stars', 'Repos'];
  const peak = Math.log1p(Math.max(1, ...values));
  const towers = values
    .map((value, i) => {
      const rows = Math.ceil((9 * Math.log1p(value)) / peak);
      const x = 84 + i * 115;
      let tower = text(x, 381, labels[i], 20, ink, true, 'middle') + rect(x - 44, 345, 88, 3, border);
      tower += list(rows, (r) =>
        list(4, (c) =>
          square(
            x - 42 + c * 22,
            319 - r * 22,
            18,
            s[1 + Math.floor((3.99 * r) / Math.max(1, rows - 1))],
            120 + i * 100 + 90 * r + 30 * c,
            'drop'
          )
        )
      );
      return (
        tower +
        group(
          text(x, 326 - rows * 22, formatNum(value), 26, accent, true, 'middle', 108),
          450 + 100 * i + rows * 90
        )
      );
    })
    .join('');
  put(
    'stats',
    sample +
      values.map((v, i) => formatNum(v) + ' ' + labels[i]).join(', ') +
      `, ${formatNum(followers)} followers`,
    630,
    412,
    heading('stats', 'GitHub stats') +
      badge(630) +
      towers +
      text(32, 81, `${formatNum(followers)} followers`, 18, muted) +
      text(597, 81, 'Log scale', 17, muted, false, 'end')
  );

  const legend = shares(data.languages);
  const swatches = [accent, s[3], s[2], mixHex(ink, s[2], 0.55), s[1], muted];
  const cells = legend.flatMap(({ pct }, i) => Array(pct).fill(swatches[i]));
  const waffle = list(100, (i) =>
    square(32 + (i % 10) * 28, 106 + Math.floor(i / 10) * 28, 24, cells[i] ?? s[0], 80 + i * 14)
  );
  const key = legend
    .map(({ name, pct }, i) => {
      const y = 254 + (i - (legend.length - 1) / 2) * 45;
      return group(
        square(345, y - 17, 18, swatches[i]) +
          text(375, y, name, 20, ink, true, 'start', 155) +
          text(598, y, pct + '%', 20, muted, true, 'end'),
        160 + i * 180
      );
    })
    .join('');
  const explanation = legend.length
    ? 'Each square is 1% of public code by size'
    : 'No language data in public repositories';
  put(
    'languages',
    sample + 'Languages — ' + (legend.map((l) => l.name + ' ' + l.pct + '%').join(', ') || explanation),
    630,
    412,
    heading('code', 'Languages') + badge(630) + text(32, 81, explanation, 18, muted) + waffle + key
  );

  const { weeks, totalContributions } = data.calendar;
  const { current, longest, firstDate, lastDate } = computeStreaks(data.calendar);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
  const spacing = Math.min(16, 848 / Math.max(1, weeks.length));
  const bright = new Map([...longest.dates].map((date, i) => [date, i]));
  let graph = '',
    lastLabel = -10,
    prevMonth = '';
  weeks.forEach(({ contributionDays }, i) => {
    const x = 33 + i * spacing;
    const month = contributionDays.find((day) => day.date.endsWith('-01'))?.date.slice(5, 7);
    if (month && month !== prevMonth && i - lastLabel >= 3 && x < 852) {
      graph += text(x, 115, months[Number(month) - 1], 17, muted);
      lastLabel = i;
    }
    if (month) prevMonth = month;
    for (const { weekday, date, contributionCount: n, contributionLevel } of contributionDays) {
      const y = 134 + weekday * spacing;
      const level = levels.includes(contributionLevel)
        ? levels.indexOf(contributionLevel)
        : n === 0
          ? 0
          : n < 3
            ? 1
            : n < 6
              ? 2
              : n < 10
                ? 3
                : 4;
      graph += square(x, y, spacing - 3, s[level], i * 16 + weekday * 21);
      if (bright.has(date)) {
        const ms = 1480 + bright.get(date) * Math.min(58, 1380 / Math.max(1, longest.count - 1));
        graph += rect(
          x,
          y,
          spacing - 3,
          spacing - 3,
          accent,
          2.5,
          `stroke="${ink}" stroke-width="1.6" ${anim('glow', ms)}`
        );
      }
    }
  });
  graph +=
    text(33, 292, 'Less', 17, muted) +
    list(5, (i) => square(89 + i * 20, 278, 15, s[i], i * 80)) +
    text(198, 292, 'More', 17, muted) +
    rect(671, 278, 14, 14, accent, 2, `stroke="${ink}" stroke-width="1.6"`) +
    text(697, 292, 'Longest streak', 18, muted);
  const range = (start, end) =>
    start ? formatShortDate(start) + (start === end ? '' : ' – ' + formatShortDate(end)) : 'No active days';
  const duration = ({ count }) => count + ' day' + (count === 1 ? '' : 's');
  const metrics = [
    ['Contributions', formatNum(totalContributions), range(firstDate, lastDate)],
    ['Current streak', duration(current), range(current.start, current.end)],
    ['Longest streak', duration(longest), range(longest.start, longest.end)],
  ];
  const panel = metrics
    .map(([label, value, dates], i) => {
      const y = 53 + i * 100;
      return group(
        text(936, y, label, 20, ink, true) +
          text(1247, y, value, 23, accent, true, 'end', 132) +
          text(936, y + 32, dates, 17, muted, false, 'start', 312) +
          (i < 2 ? rect(936, y + 56, 311, 1.5, border) : ''),
        360 + 350 * i
      );
    })
    .join('');
  put(
    'streak',
    sample + metrics.map((row) => row.join(' ')).join('. '),
    1280,
    330,
    heading('graph', 'Contribution calendar') + badge(900) + graph + rect(906, 30, 2, 270, border) + panel
  );

  put(
    'projects-heading',
    'Featured projects',
    1280,
    82,
    heading('folder', 'Featured projects') +
      group(text(1245, 51, `${config.projects.length} repositories`, 21, muted, true, 'end'), 250)
  );
  const descriptions = config.projects.map((project) => lines(project.description, 47));
  const projectH = 161 + 27 * Math.max(3, ...descriptions.map((l) => l.length));
  config.projects.forEach(({ name, description, language, tags }, i) => {
    const bottom = projectH - 33;
    const title =
      mark('folder', 30, 30, accent, 5.5) +
      group(text(74, 53, name, 26, ink, true, 'start', 476), 140) +
      mark('arrow', 574, 31, accent, 5, 250);
    const body = descriptions[i]
      .map((line, j) => group(text(30, 98 + j * 27, line, 20, muted, false, 'start', 570), 300 + j * 130))
      .join('');
    const total = tags.reduce((sum, tag) => sum + tag.length, 0);
    const font = Math.min(17, (370 - tags.length * 25) / (0.61 * total));
    let x = 600;
    const chips = [...tags]
      .reverse()
      .map((tag, j) => {
        const w = tag.length * font * 0.61 + 20;
        x -= w;
        const chip =
          rect(x, bottom - 24, w, 34, s[0], 7) + text(x + w / 2, bottom - 1, tag, font, ink, true, 'middle');
        x -= 8;
        return group(chip, 720 + 95 * (tags.length - j), 'pop');
      })
      .join('');
    const lang = group(
      `<circle cx="39" cy="${bottom - 7}" r="8" fill="${accent}"/>` +
        text(58, bottom, language, 19, ink, true, 'start', x - 68),
      640
    );
    put(
      'project-' + i,
      `${name} — ${description} ${language} · ${tags.join(', ')}`,
      630,
      projectH,
      title + body + rect(30, bottom - 44, 570, 1.6, border) + lang + chips
    );
  });

  config.links.forEach(({ name, icon, handle }, i) => {
    const button =
      group(renderIcon(icon, 35, accent, 22, 19), 80 + i * 125, 'pop') +
      group(
        text(72, 45, name, 23, ink, true, 'start', 177) +
          text(22, 81, handle, 18, muted, false, 'start', 256),
        260 + i * 120
      ) +
      mark('arrow', 257, 25, accent, 4, 430 + i * 120);
    put('link-' + i, `${name} — ${handle}`, 300, 106, button);
  });
  const bar = list(
    31,
    (i) =>
      square(352 + i * 20, 41, 16, s[0]) +
      square(352 + i * 20, 41, 16, s[1 + Math.floor(i / 8)], 180 + i * 45)
  );
  put(
    'footer',
    'git push origin main — Everything up-to-date',
    1280,
    98,
    mark('prompt', 33, 36, accent, 5.4) +
      text(74, 57, 'git push origin main', 21, ink, true) +
      bar +
      group(
        mark('check', 997, 37, accent, 4.6, 1510) + text(1031, 56, 'Everything up-to-date', 17, accent, true),
        1630
      )
  );
  return output;
}

async function loadData(config) {
  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  if (!data || data.username?.toLowerCase() !== config.username.toLowerCase()) {
    console.log('No matching GitHub snapshot. Using labeled sample data.');
    return buildSampleData(config);
  }
  if (
    !Array.isArray(data.calendar?.weeks) ||
    !Array.isArray(data.languages) ||
    ![
      data.calendar.totalContributions,
      ...['commits', 'pullRequests', 'issues', 'stars', 'repos', 'followers'].map((k) => data.stats?.[k]),
    ].every((n) => Number.isSafeInteger(n) && n >= 0)
  ) {
    throw Error('Incomplete GitHub snapshot. Run npm run fetch again.');
  }
  return data;
}

function layout(config, rendered) {
  const rows = [
    ['header'],
    ['about'],
    ['stack'],
    ['stats', 'languages'],
    ['streak'],
    ['projects-heading'],
    ['project-0', 'project-1'],
    ['project-2', 'project-3'],
    ['link-0', 'link-1', 'link-2', 'link-3'],
    ['footer'],
  ];
  return rows.map((row) =>
    row.map((key) => {
      const [type, i] = key.split('-');
      const link =
        type === 'project' ? config.projects[i].link : type === 'link' ? config.links[i].url : null;
      if (link && !/^(https:\/\/|mailto:)/i.test(link)) throw Error('Expected an HTTPS or mailto link');
      return {
        key,
        alt: esc(rendered[key].title),
        href: esc(link),
        width: { 1: 100, 2: 49, 4: 23 }[row.length],
      };
    })
  );
}

function readme(rows) {
  return (
    rows
      .map((row) => {
        const images = row.map(({ key, alt, href, width }) => {
          const source = (theme) =>
            `<source media="(prefers-color-scheme: ${theme})" srcset="profile/cards/${key}-${theme}.svg">`;
          const img = `<img width="${width}%" alt="${alt}" src="profile/cards/${key}-light.svg">`;
          const picture = `<picture>${source('dark')}${source('light')}${img}</picture>`;
          return href ? `<a href="${href}">${picture}</a>` : picture;
        });
        return `<p align="center">\n${images.join('\n')}\n</p>`;
      })
      .join('\n\n') + '\n'
  );
}

await loadFonts();
const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
if (
  !config.name?.trim() ||
  config.name.length > 8 ||
  [...config.name.toUpperCase()].some((c) => !PIXEL_FONT_5X7[c])
)
  throw Error('Use 1–8 letters, digits, spaces, dots, dashes or underscores for the pixel name.');
if (config.projects.length !== 4 || config.links.length !== 4 || config.stack.length > 16)
  throw Error('Expected four projects, four links and up to 16 tools.');
const data = await loadData(config);
const portrait = await buildPortraitGrid(config.photo, config.faceCrop);
await fs.mkdir(CARDS_DIR, { recursive: true });
const files = new Map();
let rows;
for (const mode of ['light', 'dark']) {
  const rendered = cards(config, portrait, data, mode);
  rows ??= layout(config, rendered);
  for (const [key, card] of Object.entries(rendered)) {
    files.set(`profile/cards/${key}-${mode}.svg`, await svg(card, config.colors[mode]));
  }
}
const preview = (inline) =>
  makePreview(esc(config.username), rows, (file) =>
    inline ? 'data:image/svg+xml;base64,' + Buffer.from(files.get(file)).toString('base64') : file
  );
for (const [file, content] of files) await fs.writeFile(path.join(ROOT, file), content);
await fs.writeFile(README_PATH, readme(rows));
await fs.writeFile(path.join(ROOT, 'preview.html'), preview(false));
if (process.argv.includes('--standalone'))
  await fs.writeFile(path.join(ROOT, 'profile-preview.html'), preview(true));
console.log(`Rendered ${files.size} cards, README.md and preview.html.`);
