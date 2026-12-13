// The pilot's shuttle damaged, as the opening's first leg draws it (src/opening.js shuttleDamaged; SX, 2026-12-12: «от твоего корабля валит
// сильный дым, и 30% символов на нем стоит неправильно, типа. Да, но главное, чтобы хорошо узнавался его перед, зад и крылья, типа. Да, но
// местами там по одному символу в каждой четверти должно быть перевернуто по 1-2 символа, как-то неправильно стоять»). Presentation only:
// nothing here is read by the world, and its chance is the page's (a fixed seed for the drawing, Math.random for the smoke's scatter).
//
// The drawing: its idle pose's cells, the nose's middle and the outermost cells of each row kept (the front, the wing tips: what makes the
// ship read as itself), of the rest in each quarter about the drawing's middle `turned` cells turned in place by a quarter or a half turn,
// and `swaps` pairs of neighbours changed places: 6 of MODERN's 20 cells in each style, 30 % (SX: «30% символов»). Drawn through the
// respawn's mix (labs/graphics/ship-scramble.js: a plan of one round of swaps, frozen mixed), its pieces each turned by `plan.turn`
// (labs/graphics/world-art.js drawPilotShip).
// `rattle`: a turned piece now and then rights itself for a beat and goes wrong again, a loose part (s apart, s right).
//
// The smoke: puffs thrown back off the engine (the drawing's last row) and out of holes in the hull, the right wing's (`hole`, a share of the
// puffs) and the left's (`left`), `every` s while the engine burns and `idle` times as seldom while it does not (a damaged engine smokes at
// rest too), each drifting and slowing, through `glyphs` as it ages, growing and thinning out, under the ship.
//
// The styles (BROKEN_LOOKS, BROKEN_SMOKES) are the variants of the contact sheet of 2026-12-12; the game wears BROKEN.look and BROKEN.smoke.
import { mulberry32 } from '../../src/util.js';
import { scramblePlan } from './ship-scramble.js';
import { WING_GLYPHS } from './ship-motion.js';

export const BROKEN_LOOKS = Object.freeze({
  B1: Object.freeze({ code: 'B1', name: 'TURNED', turned: [2, 2, 2, 2], swaps: 0, rattle: null }),
  B2: Object.freeze({ code: 'B2', name: 'MIXED', turned: [1, 1, 1, 1], swaps: 1, rattle: null }),
  B3: Object.freeze({ code: 'B3', name: 'LOOSE', turned: [1, 1, 1, 1], swaps: 1, rattle: Object.freeze({ every: 1.3, right: 0.22 }) }),
});
export const BROKEN_SMOKES = Object.freeze({
  S1: Object.freeze({ code: 'S1', name: 'PLUME', every: 0.016, idle: 1.3, life: 3.4, speed: 75, carry: 0.25, drag: 0.9, scatter: 0.55, grow: 2.4,
    hole: 0.35, max: 420, ink: '#8E949B', alpha: 0.72, glyphs: Object.freeze(['▓', '▓', '▒', '▒', '░', '░', '·']), sparks: null }),
  S2: Object.freeze({ code: 'S2', name: 'PUFFS', every: 0.03, idle: 1.5, life: 2.6, speed: 80, carry: 0.2, drag: 1.3, scatter: 0.6, grow: 2.0,
    hole: 0.35, max: 260, ink: '#B7BEC6', alpha: 0.8, glyphs: Object.freeze(['·', '∘', 'o', 'O', 'O']), sparks: null }),
  // SX's, 2026-12-12 (sheet 808, then: «дым ставим третий, только сделай его прям еще прозрачнее ... на 70 даже ... И чуть сократи дым из
  // крыла ... Лучше слабый дым еще слева сделай ... Типа разной плотности»): its alpha 0.85 on the sheet, 70 % fainter; half of it off the
  // right wing on the sheet, now the engine's half, the right wing's 0.35 and the left's 0.15.
  S3: Object.freeze({ code: 'S3', name: 'SOOT', every: 0.016, idle: 1.3, life: 3.0, speed: 65, carry: 0.25, drag: 0.9, scatter: 0.8, grow: 2.2,
    hole: 0.35, left: 0.15, max: 420, ink: '#5E646B', alpha: 0.255, glyphs: Object.freeze(['▓', '▓', '▒', '░', '·']),
    sparks: Object.freeze({ chance: 0.12, ink: '#FFB347', life: 0.45, glyph: '*' }) }),
});
// What the game wears: SX took B1 TURNED and S3 SOOT, made fainter (2026-12-12, sheet 808 and his words after it).
export const BROKEN = Object.freeze({ look: 'B1', smoke: 'S3', seed: 2026 });

const QUARTER_TURNS = Object.freeze([Math.PI / 2, Math.PI, -Math.PI / 2]);
// A rounded corner of the hull damaged is bent, not turned (SX, 2026-12-13, of the nose's two corners turned into «ᒧᒪ»: «Вот это не
// нравится, ты можешь подставлять другие символы»; a corner with an arm gone or a speck for it read as letters too, «Π», «rj»): as a dent
// of D1 BENT (labs/graphics/hull-dents.js), tilted up to `tilt` rad and pushed up to `push` of a cell, each its own way, so the body reads
// crumpled and no two corners make a figure.
export const BENT_CORNER = Object.freeze({ glyphs: new Set(['╭', '╮', '╰', '╯']), tilt: 0.26, push: 0.13 });
// Glyphs a turn leaves as they were (or nearly): never picked to be turned.
const ROUND = new Set([' ', '·', '•', 'o', 'O', '0', '@', '#', '+', '*', '█', '░', '▒', '▓', '=', '-', '|', '║', '═', 'X', 'x']);

// The plan for a pose's `cells` ({ x, y, ch } a whole cell apart) in `look`: a scramble plan of one round (its swaps), and the turn of each
// piece (`turn`, radians, by slot). Kept: the nose row's middle two and each row's outermost cells.
export function brokenPlan(cells, look = BROKEN_LOOKS[BROKEN.look], seed = BROKEN.seed) {
  const plan = scramblePlan(cells, seed, { rounds: 1, pairs: 0 });
  const rng = mulberry32(seed >>> 0), n = plan.slots.length;
  const ys = cells.map((c) => c.y), top = Math.min(...ys);
  const midX = (Math.min(...cells.map((c) => c.x)) + Math.max(...cells.map((c) => c.x))) / 2;
  const midY = (top + Math.max(...ys)) / 2;
  const kept = new Set();
  const rows = new Map();
  cells.forEach((c, i) => { if (!rows.has(c.y)) rows.set(c.y, []); rows.get(c.y).push(i); });
  const bottom = Math.max(...ys);
  for (const [y, list] of rows) {
    list.sort((a, b) => cells[a].x - cells[b].x);
    kept.add(list[0]); kept.add(list[list.length - 1]);
    if (y === top) {
      const mid = list.filter((i) => Math.abs(cells[i].x - midX) <= 1);
      for (const i of mid) kept.add(i);
    }
    // The wings and the tail stay whole too (SX, 2026-12-13, of the first leg: «одно крыло вывернуто и иногда глючит ... рассинхронно»:
    // a wing's root turned, the tail's legs turned, read as a glitch, not as damage): the tail row, and in a wing's row (WING_GLYPHS, the
    // wings' tips) the cell next to each tip. What is turned is the hull's own body (MODERN's ╭ ╮ ╰ ╯), the same cells in every pose.
    if (y === bottom) for (const i of list) kept.add(i);
    list.forEach((i, k) => {
      if (!WING_GLYPHS.has(cells[i].ch)) return;
      if (k > 0) kept.add(list[k - 1]);
      if (k < list.length - 1) kept.add(list[k + 1]);
    });
  }
  const quarterOf = (c) => (c.y < midY ? 0 : 2) + (c.x < midX ? 0 : 1);
  const free = (i) => !kept.has(i) && cells[i].ch && cells[i].ch !== ' ';
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const turn = new Float32Array(n), used = new Set();
  // Each quarter's turned pieces (TL, TR, BL, BR); a rounded corner of the body bent instead (BENT_CORNER).
  const nudge = Array.from({ length: n }, () => null);
  for (let q = 0; q < 4; q++) {
    const pick = shuffle(cells.map((c, i) => i).filter((i) => free(i) && quarterOf(cells[i]) === q && !ROUND.has(cells[i].ch)));
    for (const i of pick.slice(0, look.turned[q] ?? 0)) {
      if (BENT_CORNER.glyphs.has(cells[i].ch)) {
        // (Each its own way, by the drawing's seed: a symmetric bend read as a shape of its own, «( )».)
        const way = rng() * Math.PI * 2, k = 0.5 + rng() * 0.5;
        turn[i] = BENT_CORNER.tilt * k * (rng() < 0.5 ? -1 : 1);
        nudge[i] = { dx: Math.cos(way) * BENT_CORNER.push * k, dy: Math.sin(way) * BENT_CORNER.push * k };
      } else turn[i] = QUARTER_TURNS[Math.floor(rng() * QUARTER_TURNS.length)];
      used.add(i);
    }
  }
  // The swaps: neighbours, neither kept nor turned, apart from each other, different glyphs (a swap of two alike shows nothing).
  const edges = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = cells[i], b = cells[j];
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1 && free(i) && free(j) && a.ch !== b.ch) edges.push([i, j]);
  }
  const round = [];
  for (const [a, b] of shuffle(edges)) {
    if (round.length >= look.swaps) break;
    if (used.has(a) || used.has(b)) continue;
    used.add(a); used.add(b); round.push([a, b]);
  }
  plan.rounds = [round];
  plan.turn = turn;
  plan.nudge = nudge;
  plan.base = Float32Array.from(turn);
  plan.wrong = used.size;
  return plan;
}

// The page's state: the plan (made again when the drawing changes), the mix handed to the ship's painter, the smoke's puffs.
export function createBrokenShip() {
  return { plan: null, cells: null, lookCode: null, mix: { plan: null, u: 0 }, puffs: [], sparks: [], due: 0, n: 0, at: null, x: 0, y: 0 };
}

// The mix for the ship's painter now (drawPilotShip's `scramble`), its pieces turned; `t` the world's clock (a loose part's rattle).
export function brokenMix(state, ship, look = BROKEN_LOOKS[BROKEN.look], t = 0) {
  const model = ship.model, cells = (model.frames && model.frames[model.idleFrame]) || model.cells;
  if (!state.plan || state.cells !== cells || state.lookCode !== look.code) {
    state.plan = brokenPlan(cells, look); state.cells = cells; state.lookCode = look.code;
  }
  const p = state.plan;
  if (look.rattle) {
    // One turned piece at a time rights itself for `right` s, every `every` s, in turn.
    const turned = [];
    for (let i = 0; i < p.base.length; i++) if (p.base[i]) turned.push(i);
    const k = Math.floor(t / look.rattle.every), into = t - k * look.rattle.every;
    for (let i = 0; i < p.base.length; i++) p.turn[i] = p.base[i];
    if (turned.length && into < look.rattle.right) p.turn[turned[k % turned.length]] = 0;
  }
  state.mix.plan = p; state.mix.u = 0;
  return state.mix;
}

// The engine's place and the holes', in the drawing's cells: the middle of its last row, and the outermost cells of the second last off the
// middle, right and left.
function emitters(cells) {
  const ys = cells.map((c) => c.y), last = Math.max(...ys), xs = cells.map((c) => c.x);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const row = cells.filter((c) => c.y === last - 1).sort((a, b) => b.x - a.x);
  const hole = row.find((c) => c.x > mid + 0.5) ?? row[0] ?? { x: mid, y: last };
  const left = row.findLast((c) => c.x < mid - 0.5) ?? row[row.length - 1] ?? { x: mid, y: last };
  return { engine: { x: mid, y: last + 0.5 }, hole: { x: hole.x, y: hole.y }, left: { x: left.x, y: left.y } };
}

// A step of the smoke on the world's clock (`now`): the puffs drift and slow; new ones off the engine and the hole while the ship is alive.
export function stepBrokenSmoke(state, ship, now, S = BROKEN_SMOKES[BROKEN.smoke], rng = Math.random) {
  const dt = state.at === null ? 0 : Math.min(0.1, Math.max(0, now - state.at));
  state.at = now;
  // A seam crossed (the sector's coordinates jump): what was left behind is dropped.
  if (Math.hypot(ship.x - state.x, ship.y - state.y) > 3000) { state.puffs.length = 0; state.sparks.length = 0; }
  state.x = ship.x; state.y = ship.y;
  const k = Math.max(0, 1 - S.drag * dt);
  for (const p of state.puffs) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= k; p.vy *= k; }
  for (const p of state.sparks) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  while (state.puffs.length && state.puffs[0].age >= state.puffs[0].life) state.puffs.shift();
  while (state.sparks.length && state.sparks[0].age >= S.sparks.life) state.sparks.shift();
  if (!ship.alive || !ship.model || dt <= 0) return;
  const model = ship.model, cells = (model.frames && model.frames[model.idleFrame]) || model.cells, m = ship.metrics;
  if (!m) return;
  const at = emitters(cells), a = ship.facing, ca = Math.cos(a), sa = Math.sin(a), back = ship.angle + Math.PI;
  const every = ship.thrusting || ship.retroing ? S.every : S.every * S.idle;
  for (state.due -= dt; state.due <= 0; state.due += every, state.n++) {
    const u = rng(), from = u < S.hole ? at.hole : u < S.hole + (S.left ?? 0) ? at.left : at.engine;
    const lx = from.x * m.w, ly = from.y * m.h, turn = back + (rng() - 0.5) * 2 * S.scatter, v = S.speed * (0.6 + 0.8 * rng());
    state.puffs.push({ x: ship.x + lx * ca - ly * sa, y: ship.y + lx * sa + ly * ca, vx: ship.vx * S.carry + Math.cos(turn) * v,
      vy: ship.vy * S.carry + Math.sin(turn) * v, age: 0, life: S.life * (0.75 + 0.5 * rng()) });
    if (S.sparks && rng() < S.sparks.chance) {
      const t2 = rng() * Math.PI * 2, v2 = 90 + 120 * rng();
      state.sparks.push({ x: ship.x + lx * ca - ly * sa, y: ship.y + lx * sa + ly * ca, vx: ship.vx + Math.cos(t2) * v2, vy: ship.vy + Math.sin(t2) * v2, age: 0 });
    }
  }
  if (state.puffs.length > S.max) state.puffs.splice(0, state.puffs.length - S.max);
}

// The puffs (and sparks), drawn on the world's layer about the ship drawn at (sx, sy): a unit a px there.
export function drawBrokenSmoke(r, state, ship, sx, sy, S = BROKEN_SMOKES[BROKEN.smoke]) {
  for (const p of state.puffs) {
    const u = Math.min(1, p.age / p.life), g = S.glyphs[Math.min(S.glyphs.length - 1, Math.floor(u * S.glyphs.length))];
    r.glyph(g, sx + p.x - ship.x, sy + p.y - ship.y, S.ink, S.alpha * (1 - u) * (1 - u * 0.3), 1 + u * S.grow);
  }
  if (!S.sparks) return;
  for (const p of state.sparks) {
    const u = Math.min(1, p.age / S.sparks.life);
    r.glyph(S.sparks.glyph, sx + p.x - ship.x, sy + p.y - ship.y, S.sparks.ink, 1 - u, 0.8);
  }
}
