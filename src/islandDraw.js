// The cloud islands' drawing (src/islands.js): each drawn as the fog past a dead edge is (src/worldDraw.js drawDeadEdges and
// drawFogShade), on the same cells of the grid: its thickness its lobes' depth (over ISLANDS.fade u from a lobe's rim) with the fog's
// two blocks of noise drifting through it, so its front is stepped and ragged as the edge's; a cell is smoke where it is thick enough
// and has the neighbours for it (no lone cells, no strokes a cell thin); where a cell of smoke meets one that is not, the rocks'
// box-drawing strokes along their side (the front's outline), a cell of black inside them, and one '░' step where all eight neighbours
// are smoke. The hull's way through is the fog's own: the puffs it and its exhaust leave (World.fogWake, src/sectorPlane.js
// stepFogWake), holes with lumpy sides and the smoke they push aside heaped round them. In the look's ink (src/islands.js ISLAND_LOOK, CONFIG.island).
// Under the planets, the stations, the clouds, the rocks and the ship, as the edge's fog is. Typed arrays kept between frames.
import { CONFIG } from './config.js';
import { fogHash, FOG_EDGE, wakeHoles, stampHoles } from './fogCells.js';
import { ISLANDS, islandsFor } from './islands.js';

// The noise's weights, the edge fog's (src/worldDraw.js FOG_NOISE).
const NOISE = Object.freeze({ big: 0.36, mid: 0.12 });

const kept = { field: new Float32Array(4096), lev: new Uint8Array(4096), clear: new Uint8Array(4096), heap: new Float32Array(4096),
  edge: new Uint8Array(4096), order: new Int32Array(4096) };
const room = (cells) => {
  if (kept.field.length >= cells) return;
  const n = cells * 2;
  kept.field = new Float32Array(n); kept.lev = new Uint8Array(n); kept.clear = new Uint8Array(n); kept.heap = new Float32Array(n);
  kept.edge = new Uint8Array(n); kept.order = new Int32Array(n);
};

// The holes of the way through the smoke this frame (the edge fog's: World.fogWake and the hull's own), kept between frames.
const holes = [];
holes.n = 0;
function wayThrough(world) {
  const ship = world.ship, K = CONFIG.sector.boundary.fog.cone, t = world.time;
  let n = wakeHoles(world.fogWake ?? [], t, holes);
  if (ship.alive && !world.docked) {
    const h = holes[n] ?? (holes[n] = {});
    h.x = ship.x; h.y = ship.y; h.r = K.near * 1.15; h.rim = K.bow; h.phase = t * 0.6;
    n++;
  }
  holes.n = n;
}

// A run of the shade, cells `from` up to `to` of a row standing at `y` on the screen (Renderer.glyphRow; cell by cell where a renderer
// keeps no buckets, a check's recorder). No run under way is NO_RUN (a cell's index may be below 0: the grid is counted from the map's corner).
const NO_RUN = -Infinity;
function shadeRun(r, ch, from, to, y, cw, gx, camX, ink, alpha) {
  const n = to - from, x = r.cx + ((from + 0.5) * cw - gx - camX);
  if (r.glyphRow) r.glyphRow(ch, x, y, n, ink, alpha);
  else for (let c = 0; c < n; c++) r.glyph(ch, x + c * cw, y, ink, alpha);
}
// A stroke met at the corner `key`: its bit added, the corner listed the first time; returns how many are listed.
function joinCorner(edge, order, corners, key, bits) {
  if (!edge[key]) order[corners++] = key;
  edge[key] |= bits;
  return corners;
}

// The view in the sector's units, with a margin of a few cells.
function view(world, r) {
  const m = r.margin;
  return { left: world.cam.x - r.cx - m, right: world.cam.x + (r.width - r.cx) + m, top: world.cam.y - r.cy - m, bottom: world.cam.y + (r.height - r.cy) + m };
}

// One island of the sector (ox, oy) off this one.
function drawIsland(world, r, isl, ox, oy, V, look, here) {
  const cx = isl.x + ox, cy = isl.y + oy, reach = isl.reach + 2 * r.cellH;
  const x0 = Math.max(cx - reach, V.left), x1 = Math.min(cx + reach, V.right), y0 = Math.max(cy - reach, V.top), y1 = Math.min(cy + reach, V.bottom);
  if (x0 >= x1 || y0 >= y1) return;
  const F = CONFIG.sector.boundary.fog, cw = r.cellW, ch = r.cellH, t = world.time, drift = F.drift * t;
  const gx = world.sector.col * world.width, gy = world.sector.row * world.height;
  const i0 = Math.floor((x0 + gx) / cw), i1 = Math.ceil((x1 + gx) / cw), j0 = Math.floor((y0 + gy) / ch), j1 = Math.ceil((y1 + gy) / ch);
  const ni = i1 - i0 + 1, nj = j1 - j0 + 1, ps = ni + 2;
  room((ni + 2) * (nj + 2));
  const { field, lev, clear, heap } = kept;
  // The way through it, where a hole reaches it (only the ship's sector's: the wake is laid there).
  let cut = false;
  if (here) {
    const [L3, L5] = F.lobes, RW = F.rimWidth;
    for (let q = 0; q < holes.n && !cut; q++) {
      const h = holes[q], o = h.r * (1 + L3 + L5) * (1 + RW);
      cut = h.x + o > x0 && h.x - o < x1 && h.y + o > y0 && h.y - o < y1;
    }
    if (cut) {
      clear.fill(0, 0, ni * nj); heap.fill(0, 0, ni * nj);
      stampHoles(holes, holes.n, i0, i1, j0, j1, ni, cw, ch, gx, gy, clear, heap, L3, L5, RW);
    }
  }
  const P = isl.parts, fade = ISLANDS.fade, B0 = F.blocks[0], B1 = F.blocks[1];
  // Each cell's thickness: its deepest lobe's, the noise and the heap added; -1 where the way through has cleared it.
  for (let j = j0; j <= j1; j++) {
    const y = (j + 0.5) * ch - gy, line = (j - j0) * ni;
    for (let i = i0; i <= i1; i++) {
      const cell = line + i - i0;
      if (cut && clear[cell]) { field[cell] = -1; continue; }
      const x = (i + 0.5) * cw - gx;
      let f = -1;
      for (let k = 0; k < P.length; k++) {
        const p = P[k], dx = x - cx - p.dx, dy = y - cy - p.dy, v = (p.r - Math.sqrt(dx * dx + dy * dy)) / fade;
        if (v > f) f = v;
      }
      if (f > -0.5) {
        const fx = x + gx + drift, fy = y + gy - drift * 0.4;
        f += (fogHash(Math.floor(fx / (cw * B1)), Math.floor(fy / (ch * B1 * 0.6))) - 0.5) * NOISE.big;
        f += (fogHash(Math.floor(fx / (cw * B0)) + 7919, Math.floor(fy / (ch * B0 * 0.6)) - 104729) - 0.5) * NOISE.mid;
        if (cut) f += heap[cell];
      }
      field[cell] = f;
    }
  }
  // A cell is smoke where it is thick enough and two of its four sides are, or thinner but three (the edge fog's rule). Its level, with
  // a border of a cell of none all round, `ps` a row: cell (i, j) at (j - j0 + 1) ps + i - i0 + 1.
  const FRONT = F.front;
  lev.fill(0, 0, ps * (nj + 2));
  for (let j = j0; j <= j1; j++) {
    const line = (j - j0) * ni, pl = (j - j0 + 1) * ps + 1 - i0;
    for (let i = i0; i <= i1; i++) {
      const cell = line + i - i0, v = field[cell];
      if (v <= -1) continue;
      const round = (i > i0 && field[cell - 1] >= FRONT) + (i < i1 && field[cell + 1] >= FRONT)
        + (j > j0 && field[cell - ni] >= FRONT) + (j < j1 && field[cell + ni] >= FRONT);
      if (v >= FRONT ? round >= 2 : round >= 3) lev[pl + i] = 1;
    }
  }
  // The outline where smoke meets none, each corner one glyph of the strokes met there; the shade where all eight neighbours are smoke.
  const { edge, order } = kept, ink = look.ink, shadeCh = F.shade.ch, camX = world.cam.x, camY = world.cam.y;
  let corners = 0;
  for (let j = j0; j <= j1; j++) {
    const pl = (j - j0 + 1) * ps + 1 - i0, y = r.cy + ((j + 0.5) * ch - gy - camY);
    let from = NO_RUN;
    for (let i = i0; i <= i1 + 1; i++) {
      const p = pl + i, L = i <= i1 ? lev[p] : 0;
      if (!L) { if (from !== NO_RUN) { shadeRun(r, shadeCh, from, i, y, cw, gx, camX, ink, look.shade); from = NO_RUN; } continue; }
      const up = lev[p - ps], down = lev[p + ps], left = lev[p - 1], right = lev[p + 1];
      if (!up) { corners = joinCorner(edge, order, corners, p, 2); corners = joinCorner(edge, order, corners, p + 1, 8); }
      if (!down) { corners = joinCorner(edge, order, corners, p + ps, 2); corners = joinCorner(edge, order, corners, p + ps + 1, 8); }
      if (!left) { corners = joinCorner(edge, order, corners, p, 4); corners = joinCorner(edge, order, corners, p + ps, 1); }
      if (!right) { corners = joinCorner(edge, order, corners, p + 1, 4); corners = joinCorner(edge, order, corners, p + ps + 1, 1); }
      const inside = up && down && left && right && lev[p - ps - 1] && lev[p - ps + 1] && lev[p + ps - 1] && lev[p + ps + 1];
      if (!inside) { if (from !== NO_RUN) { shadeRun(r, shadeCh, from, i, y, cw, gx, camX, ink, look.shade); from = NO_RUN; } continue; }
      if (from === NO_RUN) from = i;
    }
  }
  for (let e = 0; e < corners; e++) {
    const key = order[e], bits = edge[key];
    edge[key] = 0;
    const i = (key % ps) - 1 + i0, j = Math.floor(key / ps) - 1 + j0;
    r.glyph(FOG_EDGE[bits] ?? '·', r.cx + (i * cw - gx - camX), r.cy + (j * ch - gy - camY), ink, look.edge);
  }
}

// The islands of the ship's sector and of those drawn round it (none while the boss's smoke square stands: src/islands.js islandsHere).
export function drawIslands(world, r) {
  const look = world.islands;
  if (!look || world.bossArena) return;
  const V = view(world, r), scale = look.scale ?? 1;
  wayThrough(world);
  for (const isl of islandsFor(world.seed, world.sector.id, scale)) drawIsland(world, r, isl, 0, 0, V, look, true);
  for (const n of world.neighbours) for (const isl of islandsFor(world.seed, n.sector.id, scale)) drawIsland(world, r, isl, n.ox, n.oy, V, look, false);
}
