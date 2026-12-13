// Cloud islands (SX, 2026-12-02: «надо на карту еще добавить фиолетовые облака. Они выглядят как боковой туман и отталкивают также
// тебя. Вот просто они как острова выглядят, то есть закругленные, небольшие»). An island is a small rounded patch of the fog past a
// dead edge standing in open space: drawn as that fog is (src/islandDraw.js: its stepped front's outline in the rocks' strokes, a cell
// of black, one '░' step inside), and throwing back what comes in as that fog's rope does (src/sectorPlane.js ropeAccel), only stiffer,
// for an island is small: the edge lets a full-speed hull some 400 u in, an island about 150, so it is never flown through.
//
// What feels it: the ship (World.stepBoundary), and whatever the dead edges' rope holds through World.boundaryAccel: the pirates, the
// cargo on its tether (each container of the snake, src/tow.js), the reference ships' cars, the boss; the field's rocks too (src/field.js stepRocks). Not the friendly ships,
// which fly their paths (src/npcFlight.js): the islands keep off the lines between the stations they fly between instead.
//
// Where they stand is the world's seed and the catalogue's, nothing else (no save): `islandsFor(seed, sectorId)` lays a sector's from a
// stream of their own, clear of its stations, planets, holes, the catalogue's places (caches, signals, signs, other pilots' cargo), the
// map's areas and links (src/mapContentConfig.js) and the lines between its stations; and what is laid later keeps clear of them
// (World.clearance, src/spots.js clearSpot, src/cachePlaces.js, src/clouds.js). A world without `world.islands` (a check's) has none.
//
// State on the world: `world.islands`, null or the look the page puts on (ISLAND_LOOK, setIslands).
import { CONFIG } from './config.js';
import { TAU, between, hashId, mulberry32 } from './util.js';
import { sectorById, SECTOR_SIZE } from './sectors.js';
import { MAP_CONTENT } from './mapContentConfig.js';
import { CATALOGUE } from './rewards.js';
import { SIGNALS } from './progression.js';
import { FIXTURE_SIGNS } from './signs.js';
import { STRANGERS } from './strangers.js';
import { LOOK_FINDS } from './looks.js';

export const ISLANDS = Object.freeze({
  // How many in a sector, if they find room.
  perSector: [2, 3],
  // An island's lobes: `parts` of them, each `radius` u (a big rock is 130) times the look's `scale`, each leaning on one laid before it
  // at `lean` of its radius, so the whole stays one rounded body.
  parts: [3, 4],
  radius: [130, 190],
  lean: [0.3, 0.55],
  // The smoke thickens from a lobe's rim to its full over `fade` u in (the edge fog's own, CONFIG.sector.boundary.fog, over 540 u).
  fade: 170,
  // The rope: the edge's (CONFIG.sector.boundary.rope), `rope` times as stiff; its pull is read `inset` u inside a lobe's rim, about
  // where the drawn front stands, and pulls out from the island's middle. Behind it a backstop, as behind the edge's (holdAtLimit):
  // a hull `hold` u past the front bounces off it, its speed inward turned back at `bounce` of itself, and the rope throws it out (at
  // the STANDARD's top the rope alone lets it some 200 u in: through a small island). So it goes as deep at any speed.
  rope: 2.5,
  inset: 40,
  hold: 50,
  bounce: 0.3,
  // Air kept round what is there before them, u past the island's own reach: the sector's edge (its seams and its dead edges' fog), a
  // station's place (its menu's keep-out is 1,002), a planet's cushion, a hole's disc, a catalogue's place, a map area's rim, a line
  // between two stations; and between two islands.
  clear: { edge: 1500, station: 1500, planet: 700, hole: 900, place: 900, area: 300, route: 700, apart: 2400 },
  tries: 400,
});

// The look: CONFIG.island's ink, the '░' at `shade` and the outline at `edge` (SX's I2 BRIGHT of sheet 763, 2026-12-03, the edge fog's lilac
// brighter), the lobes at `scale` (his MID: ISLANDS.radius as it is). The sheet's others were I1 FOG (the edge fog's own 0.28 and 0.35),
// I3 VIOLET (a purple, OKLCH 0.62 / 0.15 / 305) and I4 ROUND (I2 with its front frayed a third as much); SMALL 0.75 and LARGE 1.4.
// Since 2026-12-13 its strengths are SX's C QUIET of sheet 874 (CONFIG.island has the numbers): I2's look, quieter.
export const ISLAND_LOOK = Object.freeze({ code: 'I2', name: 'QUIET', ...CONFIG.island, scale: 1 });

const NONE = Object.freeze([]);
const W = SECTOR_SIZE.width, H = SECTOR_SIZE.height;

// ------------------------------------------------------------------------------------------------------------ where they stand

const laid = new Map();
// A sector's islands for a world of `seed`, lobes at `scale`: each { id, sectorId, x, y, reach, parts: [{ dx, dy, r }] } in the sector's
// units. The same seed lays the same islands, in any order of asking (checks/islands.mjs). Kept once laid.
export function islandsFor(seed, sectorId, scale = 1) {
  const key = `${seed >>> 0}:${sectorId}:${scale}`;
  let list = laid.get(key);
  if (!list) laid.set(key, (list = Object.freeze(lay(seed >>> 0, sectorId, scale))));
  return list;
}

// The world whose islands the catalogue's placers keep clear of (src/spots.js and src/cachePlaces.js have no world): the last one put
// on by setIslands, as src/secretHole.js keeps the last world's hole.
let shown = null;
export const islandsAt = (sectorId) => (shown ? islandsFor(shown.seed, sectorId, shown.scale) : NONE);

// Puts the islands' look on `world` (null: none) and makes it the world the placers keep clear of.
export function setIslands(world, look) {
  world.islands = look || null;
  shown = look ? { seed: world.seed, scale: look.scale ?? 1 } : null;
}

// The islands of the ship's sector, or none: none in a world without them, nor while the boss's smoke square stands (its fog is the
// fight's one wall: src/bossQuest.js).
export const islandsHere = (world) => (world.islands && !world.bossArena ? islandsFor(world.seed, world.sector.id, world.islands.scale ?? 1) : NONE);

// The distance from (px, py) to the segment (ax, ay)-(bx, by).
function toSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const k = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - k * dx, py - ay - k * dy);
}

// What an island keeps clear of in `sector`, in grid units (the sector's own plus col W, row H): discs { x, y, r } and lines.
function obstacles(sector) {
  const C = ISLANDS.clear, ox = sector.col * W, oy = sector.row * H, id = sector.id;
  const at = (x, y, r) => ({ x: ox + x * W, y: oy + y * H, r });
  const grid = (ref) => {
    const s = ref && sectorById(ref.sectorId);
    return s ? { x: (s.col + ref.x) * W, y: (s.row + ref.y) * H } : null;
  };
  const discs = [
    ...(sector.stations ?? []).map((s) => at(s.x, s.y, C.station)),
    ...(sector.planets ?? []).map((p) => at(p.x, p.y, p.radius + CONFIG.planet.orbit.height + C.planet)),
    ...(sector.holes ?? []).map((h) => at(h.x, h.y, (h.disc ?? 250) * 2 + C.hole)),
    ...CATALOGUE.filter((f) => f.sector === id).map((f) => at(f.x, f.y, C.place)),
    ...SIGNALS.filter((g) => g.sector === id).map((g) => at(g.x, g.y, C.place)),
    ...FIXTURE_SIGNS.filter((g) => g.sector === id).map((g) => at(g.x, g.y, C.place)),
    ...STRANGERS.filter((g) => g.sector === id).map((g) => at(g.x, g.y, C.place)),
    ...LOOK_FINDS.filter((g) => g.sector === id).map((g) => at(g.x, g.y, C.place)),
    ...MAP_CONTENT.filter((p) => p.sectorId === id && p.radius > 0).map((p) => at(p.x, p.y, p.radius + C.area)),
  ];
  const lines = [];
  const st = sector.stations ?? [];
  for (let a = 0; a < st.length; a++) for (let b = a + 1; b < st.length; b++) {
    lines.push([ox + st[a].x * W, oy + st[a].y * H, ox + st[b].x * W, oy + st[b].y * H]);
  }
  for (const p of MAP_CONTENT) {
    if (!p.anchor) continue;
    const a = grid(p.anchor), b = grid(p.target) ?? a;
    if (a) lines.push([a.x, a.y, b.x, b.y]);
  }
  return { discs, lines, ox, oy };
}

function lay(seed, sectorId, scale) {
  const sector = sectorById(sectorId);
  if (!sector || sector.hidden) return [];
  const S = ISLANDS, C = S.clear, rng = mulberry32((seed ^ hashId(`islands:${sectorId}`)) >>> 0);
  const want = Math.floor(between(rng, S.perSector[0], S.perSector[1] + 0.999));
  const { discs, lines, ox, oy } = obstacles(sector);
  const out = [];
  for (let tries = 0; out.length < want && tries < S.tries; tries++) {
    const n = Math.floor(between(rng, S.parts[0], S.parts[1] + 0.999));
    const parts = [];
    for (let k = 0; k < n; k++) {
      const r = between(rng, S.radius[0], S.radius[1]) * scale;
      if (!k) { parts.push({ dx: 0, dy: 0, r }); continue; }
      const base = parts[Math.floor(rng() * parts.length)], a = between(rng, 0, TAU), d = between(rng, S.lean[0], S.lean[1]) * base.r;
      parts.push({ dx: base.dx + Math.cos(a) * d, dy: base.dy + Math.sin(a) * d, r });
    }
    // Its middle where its lobes are, so `reach` is as small as the body.
    const mx = parts.reduce((t, p) => t + p.dx, 0) / n, my = parts.reduce((t, p) => t + p.dy, 0) / n;
    for (const p of parts) { p.dx -= mx; p.dy -= my; }
    const reach = Math.max(...parts.map((p) => Math.hypot(p.dx, p.dy) + p.r));
    const room = C.edge + reach;
    if (room * 2 >= Math.min(W, H)) continue;
    const x = between(rng, room, W - room), y = between(rng, room, H - room), gx = ox + x, gy = oy + y;
    if (discs.some((d) => Math.hypot(gx - d.x, gy - d.y) < d.r + reach)) continue;
    if (lines.some(([ax, ay, bx, by]) => toSegment(gx, gy, ax, ay, bx, by) < C.route + reach)) continue;
    if (out.some((o) => Math.hypot(x - o.x, y - o.y) < C.apart + reach + o.reach)) continue;
    out.push(Object.freeze({ id: `${sectorId}:island-${out.length}`, sectorId, x, y, reach,
      parts: Object.freeze(parts.map((p) => Object.freeze({ dx: p.dx, dy: p.dy, r: p.r }))) }));
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------------ the push

// How deep (x, y) is in the island `isl` (its sector's units): u inside the rim of the lobe it is deepest in, less ISLANDS.inset (0 or
// less: outside), and the way in (a unit vector toward the island's middle: its lobes lean on one another round it, so that is the way
// out of any of them, and it does not turn where two lobes meet) into `out` ({ depth, ux, uy }). Nothing is made.
export function islandDepth(isl, x, y, out) {
  out.depth = -Infinity; out.ux = 0; out.uy = 0;
  const dx0 = x - isl.x, dy0 = y - isl.y;
  if (Math.abs(dx0) > isl.reach + 1 || Math.abs(dy0) > isl.reach + 1) return out.depth;
  for (const p of isl.parts) {
    const depth = p.r - ISLANDS.inset - Math.hypot(p.dx - dx0, p.dy - dy0);
    if (depth > out.depth) out.depth = depth;
  }
  const d = Math.hypot(dx0, dy0);
  if (d > 1e-6) { out.ux = -dx0 / d; out.uy = -dy0 / d; } else { out.ux = 1; out.uy = 0; }
  return out.depth;
}

// The rope of the islands of the ship's sector on a body at (x, y) moving at (vx, vy): added into `acc` ({ ax, ay }); returns the
// deepest a body is in one (0 outside every one), and that one's way in in `acc.ux`, `acc.uy`. The edge's spring (`rope`(depth, speed
// in)), `ISLANDS.rope` times as stiff.
const AT = { depth: 0, ux: 0, uy: 0 };
export function islandPush(world, x, y, vx, vy, acc, pad = 0) {
  const list = islandsHere(world);
  let deepest = 0;
  for (let k = 0; k < list.length; k++) {
    const depth = islandDepth(list[k], x, y, AT) + pad;
    if (depth <= 0) continue;
    const into = vx * AT.ux + vy * AT.uy;            // positive while heading in
    const a = world.constructor.ropeAccel(depth * ISLANDS.rope * ISLANDS.rope, into);
    acc.ax += a * AT.ux; acc.ay += a * AT.uy;
    if (depth > deepest) { deepest = depth; acc.ux = AT.ux; acc.uy = AT.uy; }
  }
  return deepest;
}

// The backstop (ISLANDS.hold) on a body `b` ({ vx, vy }) `depth` u in along the way in (ux, uy): its speed inward turned back.
export function islandHold(b, depth, ux, uy) {
  if (depth < ISLANDS.hold) return;
  const into = b.vx * ux + b.vy * uy, k = (1 + ISLANDS.bounce) * into;
  if (into > 0) { b.vx -= k * ux; b.vy -= k * uy; }
}

// Whether (x, y) is within `reach` u of the body of an island of the ship's sector.
export function nearIsland(world, x, y, reach) {
  const list = islandsHere(world);
  for (let k = 0; k < list.length; k++) if (islandDepth(list[k], x, y, AT) > -reach) return true;
  return false;
}

// Whether (x, y) of `sectorId` (its units) is within `need` u of an island's body there: for what is laid where a hull must reach.
export function inIsland(list, x, y, need = 0) {
  for (const isl of list) {
    if (Math.abs(x - isl.x) > isl.reach + need || Math.abs(y - isl.y) > isl.reach + need) continue;
    for (const p of isl.parts) if (Math.hypot(x - isl.x - p.dx, y - isl.y - p.dy) < p.r + need) return true;
  }
  return false;
}
