import {DETAIL, LOUNGE, LOUNGE_BY_ID, LOUNGE_COLORS} from './lounge-map.js';

// Paths are in the same 100 × 50 working area for all tablets. Each chest
// emblem uses the compact part of the corresponding drawing, at its own scale.
export const glyphs = {
  orchestration: ['M4 19H27V37H4ZM39 19H62V37H39ZM74 19H97V37H74ZM9 25H22M44 25H57M79 25H92M27 28H39M62 28H74M50 19V10H15V19M50 10H85V19',
    'M6 12H18V19H6ZM12 12V6M4 6H20M4 6V10M20 6V10'],
  knowledge: ['M25 6H59L69 16V44H25ZM59 6V17H69M34 16H50M34 24H46M34 32H44M71 29A10 10 0 1 1 51 29A10 10 0 1 1 71 29M68 36L79 46',
    'M4 3H15L19 7V20H4ZM8 8H13M8 12H11M18 14A3 3 0 1 1 12 14A3 3 0 1 1 18 14M17 16L21 20'],
  database: ['M4 13A19 7 0 1 0 42 13A19 7 0 1 0 4 13M4 13V37C4 47 42 47 42 37V13M4 25C4 35 42 35 42 25M60 16H95V41H60ZM60 25H95M60 33H95M72 25V41M83 25V41',
    'M4 6A8 3 0 1 1 20 6A8 3 0 1 1 4 6M4 6V18C4 22 20 22 20 18V6M4 12C4 16 20 16 20 12'],
  pipeline: ['M17 25A7 7 0 1 1 3 25A7 7 0 1 1 17 25M57 25A7 7 0 1 1 43 25A7 7 0 1 1 57 25M97 25A7 7 0 1 1 83 25A7 7 0 1 1 97 25M22 25H36L31 20M36 25L31 30M62 25H76L71 20M76 25L71 30',
    'M4 12H20M8 8L12 12L8 16M16 8L20 12L16 16'],
  integration: ['M37 25L63 12M37 25L63 38M37 25A6 6 0 1 1 25 25A6 6 0 1 1 37 25M75 10A6 6 0 1 1 63 10A6 6 0 1 1 75 10M75 40A6 6 0 1 1 63 40A6 6 0 1 1 75 40',
    'M7 11L16 6M7 13L16 18M7 12A2 2 0 1 1 3 12A2 2 0 1 1 7 12M20 5A2 2 0 1 1 16 5A2 2 0 1 1 20 5M20 19A2 2 0 1 1 16 19A2 2 0 1 1 20 19'],
  architecture: ['M39 5H61V18H39ZM50 18V25M28 32V25H72V32M17 32H39V45H17ZM61 32H83V45H61Z',
    'M8 3H16V9H8ZM12 9V12M6 15V12H18V15M3 15H9V21H3ZM15 15H21V21H15Z'],
  code: ['M33 14L15 25L33 36M56 8L44 42M67 14L85 25L67 36',
    'M8 7L2 12L8 17M14 4L10 20M16 7L22 12L16 17'],
  layout: ['M17 7H45V21H17ZM55 7H83V21H55ZM17 29H45V43H17ZM55 29H83V43H55Z',
    'M3 4H10V10H3ZM14 4H21V10H14ZM3 14H10V20H3ZM14 14H21V20H14Z'],
  checks: ['M16 9L22 15L31 5M16 23L22 29L31 19M16 37L22 43L31 33M41 11H84M41 25H84M41 39H84',
    'M4 12L10 18L21 6'],
  shield: ['M50 4Q57 11 70 12V22Q69 37 50 46Q31 37 30 22V12Q43 11 50 4ZM41 24L48 31L60 18',
    'M12 2Q16 6 21 6V11Q20 18 12 22Q4 18 3 11V6Q8 6 12 2ZM8 11L11 14L16 9'],
  contract: ['M20 5H47L56 14V45H20ZM47 5V15H56M27 16H39M27 24H47M27 31H47M27 38H43M63 40Q71 23 70 36Q71 41 76 36Q77 40 84 38',
    'M5 3H16L20 7V21H5ZM9 9H15M9 13H16M9 17H14'],
  audit: ['M44 20A13 13 0 1 1 18 20A13 13 0 1 1 44 20M40 30L54 44M60 12H85M60 25H80M60 38H85',
    'M16 10A6 6 0 1 1 4 10A6 6 0 1 1 16 10M14 15L21 22'],
  chart: ['M20 35H29V44H20ZM37 27H46V44H37ZM54 18H63V44H54ZM71 6H80V44H71Z',
    'M4 17V20H7V17ZM11 12V20H14V12ZM18 5V20H21V5Z'],
  executive: ['M8 15H30V35H8ZM39 15H61V35H39ZM70 15H92V35H70Z',
    'M3 8H21V20H3ZM8 8V4H16V8M3 13H21M11 13V15H13V13'],
  prototype: ['M43 33C43 29 37 27 37 19A13 13 0 0 1 63 19C63 27 57 29 57 33ZM45 39H55M47 45H53M26 20H19M74 20H81M30 6L26 2M70 6L74 2M30 34L25 38M70 34L75 38',
    'M9 15C9 13 6 12 6 8A6 6 0 1 1 18 8C18 12 15 13 15 15ZM10 19H14M11 22H13'],
  document: ['M31 4H57L69 16V46H31ZM57 4V16H69M39 16H50M39 24H61M39 32H61M39 40H61',
    'M5 2H15L19 6V22H5ZM14 2V7H19M9 11H15M9 15H15M9 19H15']
};

const paths = new Map();
function path(data) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  return paths.get(data);
}

function drawSymbol(ctx, icon, chest) {
  const shape = glyphs[icon] || glyphs.document;
  ctx.save();
  if (chest) {
    ctx.translate(1430.5, 427.5);
  } else {
    ctx.translate(1381, 477);
    ctx.transform(1.2, -.014, 0, 1.2, 0, 0);
  }
  const ink = ctx.createLinearGradient(0, 2, 0, chest ? 21 : 43);
  ink.addColorStop(0, '#efb1ff');
  ink.addColorStop(.34, '#baaaff');
  ink.addColorStop(.68, '#57e7ff');
  ink.addColorStop(1, '#00f5ff');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = chest ? 1.85 : 3.1;
  ctx.strokeStyle = ink;
  ctx.shadowColor = chest ? '#8c54ff' : '#0caaff';
  ctx.shadowBlur = chest ? 3 : 5;
  ctx.stroke(path(shape[chest ? 1 : 0]));
  ctx.restore();
}

function drawDot(ctx, [x, y, r], color) {
  ctx.beginPath();
  ctx.arc(x, y, r + .85, 0, Math.PI * 2);
  ctx.fillStyle = '#031023';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawName(ctx, agent, color) {
  const [x, y, w, h] = DETAIL.card;
  const center = x + w / 2;
  const backing = ctx.createLinearGradient(x, y, x, y + h);
  backing.addColorStop(0, '#0d1632');
  backing.addColorStop(.45, '#020e21');
  backing.addColorStop(1, '#071228');
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 15);
  ctx.fillStyle = backing;
  ctx.fill();
  drawDot(ctx, DETAIL.statusDot, color);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f8f9ff';
  ctx.font = '700 35px "Open Sans", Arial, sans-serif';
  ctx.fillText(agent.name, center, y + 37, 115);
  ctx.font = '400 23px "Open Sans", Arial, sans-serif';
  ctx.fillText(agent.role, center, y + 65, w - 24);
}

// The original metal bezel, fingers, reflections and outer glass edge stay
// in front. The central display is opaque only over the old database glyph.
const screen = 'M1364 471 L1520 470 Q1526 470 1526 477 L1525 511 L1516 514 Q1511 516 1514 524 Q1506 526 1509 536 Q1506 540 1510 544 L1367 547 Q1371 542 1368 538 Q1377 531 1369 526 Q1373 518 1364 515 L1357 511 L1357 479 Q1357 472 1364 471 Z';
function drawPersonalDisplay(ctx, icon) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(1442.5, 439.5, 17.9, 18.1, 0, 0, Math.PI * 2);
  const glass = ctx.createRadialGradient(1440, 435, 3, 1442, 440, 18);
  glass.addColorStop(0, '#6740ad');
  glass.addColorStop(.73, '#361971');
  glass.addColorStop(1, '#9e49ff');
  ctx.fillStyle = glass;
  ctx.fill();
  drawSymbol(ctx, icon, true);
  ctx.clip(path(screen));
  const film = ctx.createLinearGradient(0, 470, 0, 547);
  film.addColorStop(0, 'rgba(59,68,129,.22)');
  film.addColorStop(.14, '#2c3b73');
  film.addColorStop(.47, '#233863');
  film.addColorStop(.80, '#154c73');
  film.addColorStop(1, 'rgba(34,117,169,.22)');
  ctx.fillStyle = film;
  ctx.fillRect(1355, 468, 176, 83);
  const glint = ctx.createLinearGradient(1360, 476, 1525, 530);
  glint.addColorStop(0, 'rgba(187,141,255,.25)');
  glint.addColorStop(.31, 'rgba(170,153,255,.02)');
  glint.addColorStop(.62, 'rgba(201,218,255,.12)');
  glint.addColorStop(.72, 'rgba(125,160,241,.01)');
  glint.addColorStop(1, 'rgba(63,191,255,.2)');
  ctx.fillStyle = glint;
  ctx.fillRect(1355, 468, 176, 83);
  drawSymbol(ctx, icon, false);
  ctx.restore();
}

const neutral = '#a9b9cd';
const tintCache = new WeakMap();
const isLight = {
  work: (r, g, b) => g > r + 3 && g > b + 3,
  review: (r, g, b) => g > r + 5 && b > r + 5 && g > b * .68 && b > g * .75,
  idle: (r, g, b) => r > g + 7 && r > b + 6 && g - b < (r - b) * .41,
  approval: (r, g, b) => r > b + 8 && g - b > (r - b) * .43 && r > g * .94
};

// Transfer only the chroma of the original emission. The white core, shadow,
// textured floor, chair supports and neutral reflections keep their brightness.
function neonPatch(image, anchor, color) {
  let cache = tintCache.get(image);
  if (!cache) { cache = new Map(); tintCache.set(image, cache); }
  const key = anchor.neon.join(',') + color;
  if (cache.has(key)) return cache.get(key);
  const [cx, cy, rx, ry] = anchor.neon;
  const pad = Math.ceil(ry * .6 + 8);
  const x = Math.max(0, cx - rx - pad), y = Math.max(0, cy - ry - pad);
  const w = Math.min(LOUNGE.width - x, 2 * (rx + pad));
  const h = Math.min(LOUNGE.height - y, 2 * ry + 3 * pad);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const sample = canvas.getContext('2d', {willReadFrequently: true});
  const sx = (image.naturalWidth || image.width) / LOUNGE.width;
  const sy = (image.naturalHeight || image.height) / LOUNGE.height;
  sample.drawImage(image, x * sx, y * sy, w * sx, h * sy, 0, 0, w, h);
  const pixels = sample.getImageData(0, 0, w, h);
  const rgb = color.match(/../g).map(pair => parseInt(pair, 16));
  const light = isLight[anchor.status];
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (!light(r, g, b)) {
      data[i + 3] = 0;
      continue;
    }
    const base = Math.min(r, g, b);
    const range = (Math.max(r, g, b) - base) / 255;
    data[i] = base + rgb[0] * range;
    data[i + 1] = base + rgb[1] * range;
    data[i + 2] = base + rgb[2] * range;
  }
  sample.putImageData(pixels, 0, 0);
  const patch = {canvas, x, y};
  cache.set(key, patch);
  return patch;
}

export function drawLoungeStatus(ctx, agent, status, image = ctx.canvas) {
  const anchor = agent === DETAIL ? DETAIL : LOUNGE_BY_ID.get(agent.id);
  if (!anchor || !status || status === anchor.status) return;
  const color = LOUNGE_COLORS[status] || neutral;
  ctx.save();
  drawDot(ctx, anchor.statusDot, color);
  if (anchor.neon) {
    const patch = neonPatch(image, anchor, color.slice(1));
    ctx.drawImage(patch.canvas, patch.x, patch.y);
  }
  ctx.restore();
}

export function drawTabletActivity(ctx, agent, time, amount) {
  if (!(amount > 0) || !Number.isFinite(time)) return;
  const [a, b, , d] = agent.tablet;
  const phase = (time * .38 + a[0] * .0037) % 1;
  if (phase > .81) return;
  ctx.save();
  ctx.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]);
  ctx.beginPath();
  ctx.rect(.145, .08, .71, .84);
  ctx.clip();
  const y = -.25 + phase * 1.8;
  const glow = ctx.createLinearGradient(0, y - .20, 0, y + .20);
  glow.addColorStop(0, 'rgba(133,188,255,0)');
  glow.addColorStop(.48, 'rgba(158,205,255,.08)');
  glow.addColorStop(.56, 'rgba(178,245,255,.25)');
  glow.addColorStop(.68, 'rgba(107,215,255,.10)');
  glow.addColorStop(1, 'rgba(102,207,255,0)');
  ctx.globalAlpha *= Math.min(1, amount);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
}

export function drawLoungeDetails(ctx, {agent, selected, state, time, reducedMotion, image}) {
  const person = LOUNGE_BY_ID.get(selected?.id || selected || agent?.id) || DETAIL;
  const status = (typeof state === 'string' ? state : state?.status) ||
    (agent?.id === person.id && agent.status) || selected?.status || person.status;
  if (person.id === DETAIL.id) {
    drawLoungeStatus(ctx, DETAIL, status, image);
    return;
  }
  ctx.save();
  drawName(ctx, person, LOUNGE_COLORS[status] || neutral);
  drawPersonalDisplay(ctx, person.icon);
  drawLoungeStatus(ctx, DETAIL, status, image);
  if (!reducedMotion && (status === 'work' || status === 'review')) {
    drawTabletActivity(ctx, DETAIL, time, .52);
  }
  ctx.restore();
}
