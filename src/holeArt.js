// A black hole's look: SX's pick of 2026-12-10 and 11 after five sheets (796 to 802, their painters in
// labs/graphics/sketches/black-holes.js). He took a whirl of thin spiral arms out of the dark (sheet 801 T2 THIN GALAXY) over a
// see-through black that swallows the stars behind the hole (sheet 802 H3 SHADOW: «Какой-то фоновый шейдер должен быть ... Очень
// такой темный, прозрачный»), and asked, with the pick, «пусть немножко по краям символы отлетают от них как будто по стороне»: a few
// glyphs flung off the edge along the spin. Sizes grow, never scale («не через scale, а просто как разрастаются»): every glyph is
// one cell of the world's font and a larger hole is more cells, so J-05's is small and K-04's large in the same type.
//
// The gas is a jittered grid of cells round the middle, as the planets' (every other row half a cell over, each cell a little off its
// place by a number fixed for it), so it reads as gas, not as a page of text, and does not shimmer. A cell's density is the well: thin,
// a narrow band under the lip and a sparse trail below it toward the horizon; times smoke laid along a spiral (`wind` radians from the
// edge to the horizon) and gathered into two arms; where a slow wave runs along an arm its glyphs climb the ramp a step or two.
// Nothing is drawn inside the horizon: the sky's stars are hidden there too (src/worldDraw.js skyDisc).
//
// The shadow is not painted: the stars behind the hole are dimmed, by CONFIG.blackHole.look.shadow's `core` at the horizon and less and
// less out to `reach` of the disc (src/worldDraw.js skyDisc, src/starfield.js). Sheet 802 showed it as a radial gradient of see-through
// black on the canvas; in Firefox that fill cost 11 ms a frame for J-05's hole and 19 for K-04's (the whole disc's pixels, 2026-12-11),
// the stars dimmed one by one look the same and cost nothing, and space stays glyphs.
import { CONFIG } from './config.js';
import { PALETTE } from './palette.js';
import { TAU, clamp, lerp, cellNoise, fbmWrapped, mixHex } from './util.js';

const band = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const step6 = (v) => Math.round(v * 6) / 6;
// A hole's own seed for its smoke and its flung glyphs: fixed by its size, so two holes are not one picture.
const seedOf = (h) => Math.round(h.disc * 31 + h.horizon * 7);

// Seven inks from the hot white to the hole's violet and on toward the depth ink; a glyph takes one of them by its density, so the
// glyphs fall into a few of the renderer's buckets (src/renderer.js), not one a glyph.
let TONES = null, TONES_OF = null;
function tone(f) {
  const violet = CONFIG.blackHole.color;
  if (TONES_OF !== violet) {
    TONES = ['#ffffff', mixHex('#ffffff', violet, 0.3), mixHex('#ffffff', violet, 0.55), mixHex('#ffffff', violet, 0.8), violet,
      mixHex(violet, PALETTE.depth, 0.3), mixHex(violet, PALETTE.depth, 0.55)];
    TONES_OF = violet;
  }
  return TONES[clamp(Math.round(f * (TONES.length - 1)), 0, TONES.length - 1)];
}

// Where `rad` is down the well: 0 at the horizon, 1 at the disc's edge, in the log of the radius (finer as it goes down).
const depthOf = (h, rad) => Math.log(rad / h.horizon) / Math.log(h.disc / h.horizon);
// The angle along the spiral at (rad, th): constant along an arm. The phase carries the spin's sense (BlackHole.update); the twist is
// mirrored by it, so a hole turning the other way is the mirror of the others, its arms trailing as theirs do.
const spiralOf = (h, rad, th, L) => th - (h.phase * L.turn + h.spinDir * L.wind * (1 - depthOf(h, rad)));

// The glyph steps the arm's wave lifts the cell being read by (set by armsAt, read by gas).
let LIFT = 0;
function armsAt(h, rad, th, t, base, L) {
  const A = L.arms, a = spiralOf(h, rad, th, L);
  const arm = Math.pow(0.5 + 0.5 * Math.cos(A.count * a), A.sharp);
  const w = arm * Math.pow(0.5 + 0.5 * Math.cos(TAU * (depthOf(h, rad) * A.waves - t * A.wave)), 4);
  LIFT = w > 0.5 ? 2 : w > 0.18 ? 1 : 0;
  return A.weight * base * (A.haze + (1.25 - A.haze) * arm) * (0.9 + 0.35 * w);
}

// The thin well's density at f (0 the horizon, 1 the disc's edge): the band under the lip, a sparse trail below, smoke in it.
function wellAt(h, rad, th, f, L) {
  const lip = 1 - band(L.lip, 1.05, f);
  const under = band(L.inner, L.lip, f);
  const wall = L.trail * band(0.08, L.inner, f) * (1 - under) + under * under;
  if (wall * lip <= 0) return 0;
  const u = ((spiralOf(h, rad, th, L) / TAU) % 1 + 1) % 1;
  const n = fbmWrapped(u * L.grain.around, depthOf(h, rad) * L.grain.down, L.grain.around, seedOf(h), L.grain.octaves);
  return lip * wall * (0.6 + 0.9 * (n - 0.5));
}

// The secret hole's tell (CONFIG.blackHole.secret; its way shut since 2026-10-19, its drawing kept): 'glyphs', every `every`-th cell
// of the gas pink along slanting lines; 'ring', a ring of pink glyphs inside the disc turning with it.
function gas(h, r, sx, sy, t, L, tell, S) {
  const cw = r.cellW, chh = r.cellH, H = h.horizon, R = h.disc * 1.08, ramp = L.ramp, last = ramp.length - 1;
  const rows = Math.ceil(R / chh), cols = Math.ceil(R / cw) + 1;
  for (let j = -rows; j <= rows; j++) {
    for (let i = -cols; i <= cols; i++) {
      const x = (i + (j & 1) * 0.5 + (cellNoise(i, j, 7) - 0.5) * 0.5) * cw;
      const y = (j + (cellNoise(i, j, 11) - 0.5) * 0.4) * chh;
      const d2 = x * x + y * y;
      if (d2 > R * R || d2 < H * H * 1.1) continue;
      const rad = Math.sqrt(d2), f = (rad - H) / (h.disc - H), th = Math.atan2(y, x);
      LIFT = 0;
      const base = wellAt(h, rad, th, f, L);
      if (base <= 0) continue;
      const d = clamp(armsAt(h, rad, th, t, base, L), 0, 1);
      // A cell under a tenth of the gas is left black, a thin one only now and then (fixed per cell), so the trail is sparse.
      if (d < 0.1 || (d < 0.25 && cellNoise(i, j, 23) > d * 3)) continue;
      const k = clamp(Math.floor(Math.pow(d, 0.9) * ramp.length) + LIFT, 1, last);
      const lift = LIFT > 0 ? 0.18 * LIFT : 0;
      const pink = tell === 'glyphs' && (((i + j * S.glyphs.stagger) % S.glyphs.every) + S.glyphs.every) % S.glyphs.every === 0;
      const alpha = step6(0.2 + 0.8 * clamp(d + lift, 0, 1));
      r.glyph(ramp[k], sx + x, sy + y, pink ? S.ink : tone(0.05 + (1 - d) * 0.85 - lift), pink ? Math.max(alpha, S.glyphs.floor) : alpha);
    }
  }
  if (tell === 'ring') {
    const rad = lerp(H * 1.15, h.disc, S.ring.at);
    const n = Math.max(12, Math.round((TAU * rad) / (cw * S.ring.step)));
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU + h.phase * 0.6;
      r.glyph(S.ring.glyph, sx + Math.cos(th) * rad, sy + Math.sin(th) * rad, S.ink, S.ring.alpha);
    }
  }
}

// The glyphs flung off the edge: each leaves an arm at the lip and flies off along the spin, a little outward, cooling down the ramp as
// it goes and gone after its life, then leaves again elsewhere. Nothing is kept: where each is follows from the world's time alone. A
// larger hole flings more of them, in proportion to its disc.
function fling(h, r, sx, sy, t, L) {
  const F = L.fling, H = h.horizon, span = h.disc - H, dir = h.spinDir, seed = seedOf(h), ramp = L.ramp;
  const count = Math.round(F.count * h.disc / F.per);
  for (let k = 0; k < count; k++) {
    const life = lerp(F.life[0], F.life[1], cellNoise(k, seed, 41));
    const clock = t / life + cellNoise(k, seed, 43), gen = Math.floor(clock), age = (clock - gen) * life, u = age / life;
    // Where it left: on an arm at the lip as the arm stood then (it turns 0.35 * turn radians a second; BlackHole.update).
    const arm = (k % L.arms.count) * TAU / L.arms.count + h.phase * L.turn - dir * 0.35 * L.turn * age;
    const th = arm + (cellNoise(k, gen, seed) - 0.5) * F.spread;
    const r0 = H + span * lerp(F.from[0], F.from[1], cellNoise(gen, k, seed + 1));
    const along = lerp(F.along[0], F.along[1], cellNoise(k, gen, seed + 2)), out = lerp(F.out[0], F.out[1], cellNoise(gen, k, seed + 3));
    const c = Math.cos(th), s = Math.sin(th);
    const x = c * r0 + age * (out * c - dir * along * s), y = s * r0 + age * (out * s + dir * along * c);
    const alpha = step6(F.alpha * band(0, 0.1, u) * Math.pow(1 - u, 0.8));
    if (alpha <= 0.02) continue;
    r.glyph(ramp[clamp(Math.ceil((1 - u) * 6), 1, 6)], sx + x, sy + y, tone(0.1 + u * 0.6), alpha);
  }
}

// The hole at (sx, sy) on the world's layer `r` at the world's time `t`: the gas and the flung glyphs (its shadow is the sky's).
export function drawHole(h, r, sx, sy, t) {
  const L = CONFIG.blackHole.look, reach = h.disc * 1.3;
  if (sx + reach < 0 || sx - reach > r.width || sy + reach < 0 || sy - reach > r.height) return;
  const S = CONFIG.blackHole.secret, tell = h.tell ?? (h.secret ? S.tell : null);
  gas(h, r, sx, sy, t, L, tell, S);
  fling(h, r, sx, sy, t, L);
}
