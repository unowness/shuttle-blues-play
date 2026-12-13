// The hull dented where it was struck (SX, 2026-12-13: «по мере того, как ХП разбивается, все-таки вот он один раз ударился, только
// стороной, которой он ударился, там деталька какая-то неровно встает. Ударился еще раз, с другой стороны, там деталька неровно стала. То
// есть он как будто мнется тачка, знаешь, потом разбивается и заново собирается весь тип»). Presentation only: nothing here is read by
// the world, and its chance is the page's (Math.random, or a seed the sheet gives).
//
// A blow the hull pays (the world's `shipDamaged`, its `toward` the side it fell on) dents the drawing there: the cells of the idle pose
// nearest that side, at the drawing's reach, are put out of line at draw time (labs/graphics/world-art.js drawPilotShip). SX's drawing is
// never redrawn: a dent is a cell shifted, turned, or both. One dent for every `every` hull points lost, the rest carried to the next blow
// (as the chips, src/debris.js), and a blow of `least` or more always dents; at most `most` a blow. A dent on a cell already dented
// deepens it, up to the look's most. Kept until the hull is mended (a repair takes back the dents in the share of the hull it gives back,
// the oldest first; a whole hull has none) or the ship comes back from a wreck (the respawn's mix puts it together whole,
// labs/graphics/ship-scramble.js). A reload starts whole (never saved). The opening's damaged shuttle (labs/graphics/broken-ship.js) and
// the respawn's mix draw over it.
//
// The looks (DENT_LOOKS): SWAP, the game's since the evening of 2026-12-13 (SX: «когда врезается корабль куда-то, у него должны два соседних
// символа типа поменяться местами ... Либо по горизонтали соседних, либо по вертикали соседних ... Надо по сетке там держаться»), and the
// variants of the contact sheet of the same day (sheet 888), BENT his pick there («d1») until then; `?dents=swap|bent|turned|off` flies one
// in the lab.
//   SWAP    the struck cell and a neighbour of it on the grid, left, right, above or below, change places: each drawn exactly where the
//           other stood, never turned, never between cells. A cell swapped once stays out of the next blow's way.
//   BENT    the struck cell pushed in along the blow by `push` of a cell and tilted by `tilt` rad, the next nearest half as much the other
//           way: the panel buckled, the car crumpled.
//   TURNED  the struck cell turned a quarter (the damaged shuttle's B1 TURNED, SX's of 2026-12-12) and lifted out by `lift` of a cell:
//           a part knocked loose and standing wrong.
export const DENT_LOOKS = Object.freeze({
  swap: Object.freeze({ code: 'D3', name: 'SWAP', swap: true, push: 0, tilt: 0, neighbour: 0, pushMost: 1, tiltMost: 0, turn: 0, lift: 0 }),
  bent: Object.freeze({ code: 'D1', name: 'BENT', push: 0.3, tilt: 0.4, neighbour: 0.5, pushMost: 0.55, tiltMost: 0.75, turn: 0, lift: 0 }),
  turned: Object.freeze({ code: 'D2', name: 'TURNED', push: 0, tilt: 0, neighbour: 0, pushMost: 0, tiltMost: 0, turn: Math.PI / 2, lift: 0.18 }),
});
export const DENTS = Object.freeze({ look: 'swap', every: 10, least: 4, most: 1 });

// Glyphs a quarter turn leaves as they were (or nearly): TURNED passes them by for the next nearest.
const ROUND = new Set([' ', '·', '•', 'o', 'O', '0', '@', '#', '+', '*', '█', '░', '▒', '▓', 'X', 'x']);
const keyOf = (c) => `${c.x},${c.y}`;

// The page's state: the look worn (a DENT_LOOKS row, or null: none), the dents by place, the order they came in (oldest first), the hull
// points carried, the hull last read, a cell's dent by the cell (the poses' cells are the same objects every frame).
export function createDents(look = null) {
  return { look, cells: null, at: new Map(), order: [], debt: 0, hull: null, dead: false, byCell: new Map() };
}

export function clearDents(state) {
  state.at.clear(); state.order.length = 0; state.debt = 0; state.byCell.clear();
}

// The idle pose's cells, which the dents are placed on (every pose shares their places).
const idleCells = (model) => (model.frames && model.frames[model.idleFrame]) || model.cells;

// The frame's events read (before the notices drain them): a blow paid dents; a repair takes dents back; a wreck and the return clear
// them; a ship of another drawing starts whole.
export function noteDents(state, world, events, rng = Math.random) {
  if (!state.look) return;
  const ship = world.ship;
  if (!ship.model) return;
  const cells = idleCells(ship.model);
  if (state.cells !== cells) { clearDents(state); state.cells = cells; }
  if (!ship.alive) { state.dead = true; state.hull = world.hull; return; }
  if (state.dead) { state.dead = false; clearDents(state); state.hull = world.hull; }
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.type === 'shipDamaged' && e.hull > 0 && Number.isFinite(e.toward)) dentHull(state, ship, e.toward, e.amount, rng);
  }
  const max = world.hullMax, was = state.hull;
  if (was !== null && world.hull > was) mendDents(state, max, was, world.hull);
  state.hull = world.hull;
}

// A repair from `was` to `now` hull points: the dents kept in the share of the lost hull still lost, the oldest given back first.
export function mendDents(state, max, was, now) {
  if (now >= max) { clearDents(state); return; }
  const lost = max - was, keep = lost > 0 ? Math.round((state.order.length * (max - now)) / lost) : 0;
  const gone = state.order.splice(0, Math.max(0, state.order.length - keep));
  // (A swap is one entry for its two cells, `a|b`: both go back together.)
  for (const entry of gone) for (const key of entry.split('|')) state.at.delete(key);
  state.byCell.clear();
}

// A blow of `amount` points falling at `toward` (radians in the world) on `ship` (its facing, its drawing's cells and measures).
export function dentHull(state, ship, toward, amount, rng = Math.random) {
  const L = state.look, D = DENTS;
  if (!L || !state.cells) return;
  state.debt += amount;
  let n = Math.floor(state.debt / D.every);
  state.debt -= n * D.every;
  if (n === 0 && amount >= D.least) { n = 1; state.debt = 0; }
  n = Math.min(n, D.most);
  if (!n) return;
  const m = ship.metrics || { w: 0.62, h: 1 }, w = m.w, h = m.h;
  // The blow's side in the drawing's own frame (the art points up; the world turns it by the ship's facing), at the drawing's reach.
  const phi = toward - ship.facing, ux = Math.cos(phi), uy = Math.sin(phi);
  const live = state.cells.filter((c) => c.ch && c.ch !== ' ');
  let reach = 0;
  for (const c of live) reach = Math.max(reach, Math.hypot(c.x * w, c.y * h));
  const tx = ux * reach, ty = uy * reach;
  const near = live.map((c) => ({ c, g: Math.hypot(c.x * w - tx, c.y * h - ty) })).sort((a, b) => a.g - b.g).map((e) => e.c);
  const side = rng() < 0.5 ? -1 : 1;
  if (L.swap) {
    // SWAP: the nearest cell not swapped yet with a neighbour on the grid (a step left, right, up or down) that is drawn, not swapped yet
    // and another glyph; of its neighbours, one of the two nearest the blow, by chance.
    const at = new Map(live.map((c) => [keyOf(c), c])), gap = new Map(near.map((c, i) => [c, i]));
    let made = 0;
    for (const a of near.slice(0, 8)) {
      if (made >= n) break;
      if (state.at.has(keyOf(a))) continue;
      const ns = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => at.get(keyOf({ x: a.x + dx, y: a.y + dy })))
        .filter((b) => b && b.ch !== a.ch && !state.at.has(keyOf(b))).sort((p, q) => gap.get(p) - gap.get(q));
      if (!ns.length) continue;
      const b = ns[ns.length > 1 && rng() < 0.5 ? 1 : 0], ka = keyOf(a), kb = keyOf(b);
      state.at.set(ka, { dx: b.x - a.x, dy: b.y - a.y, turn: 0 });
      state.at.set(kb, { dx: a.x - b.x, dy: a.y - b.y, turn: 0 });
      state.order.push(`${ka}|${kb}`);
      made++;
    }
  } else if (L.turn) {
    // TURNED: the nearest cells a turn would show on, not turned yet; past them, none.
    const free = near.slice(0, 6).filter((c) => !ROUND.has(c.ch) && !state.at.get(keyOf(c))?.turn);
    for (let k = 0; k < n && k < free.length; k++) {
      const s = k % 2 ? -side : side;
      put(state, free[k], { dx: (ux * L.lift * h) / w, dy: uy * L.lift, turn: s * L.turn }, L);
    }
  } else {
    // BENT: each struck cell pushed in along the blow and tilted, the next nearest after them half as much the other way.
    for (let k = 0; k < n && k < near.length; k++) {
      const s = k % 2 ? -side : side;
      put(state, near[k], { dx: (-ux * L.push * h) / w, dy: -uy * L.push, turn: s * L.tilt }, L);
      const next = near[n + k];
      if (next && L.neighbour) put(state, next, { dx: (-ux * L.push * L.neighbour * h) / w, dy: -uy * L.push * L.neighbour, turn: -s * L.tilt * L.neighbour }, L);
    }
  }
  state.byCell.clear();
}

// A dent laid on a cell, added to what it has, within the look's most (a push measured in the cell's height, a tilt in radians).
function put(state, c, d, L) {
  const key = keyOf(c), was = state.at.get(key);
  if (!was) { state.at.set(key, d); state.order.push(key); return; }
  const dx = was.dx + d.dx, dy = was.dy + d.dy, len = Math.hypot(dx, dy), most = Math.max(L.pushMost, L.lift);
  const k = len > most && most > 0 ? most / len : 1;
  was.dx = dx * k; was.dy = dy * k;
  if (L.turn) was.turn = was.turn || d.turn;
  else was.turn = Math.max(-L.tiltMost, Math.min(L.tiltMost, was.turn + d.turn));
}

// The dent of a drawn cell of any pose ({ dx, dy } in cells, `turn` radians), or null.
export function dentOf(state, c) {
  let d = state.byCell.get(c);
  if (d === undefined) { d = state.at.get(keyOf(c)) ?? null; state.byCell.set(c, d); }
  return d;
}
