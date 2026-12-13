// The knock (the flight's feel, round 2: the lab's `?rocks=`, `?shots=`, `?tricks=` and `?meets=`, labs/graphics/feel-switches.js;
// reports/2026-12-13-feel-expressive/direction.md, section 5; the game's since 2026-12-13, STRUCK with it): one sign for every blow, sized by
// the hull's change of speed in it. SX, 2026-12-13, of round 1's signs: «что конкретно ты доработал мне трудно сказать незаметно как-то
// изменения прошли»: a sign is the size of the impulse it marks, and a blow that changes nothing draws nothing.
//
// The page's alone. The world tells a blow (`knocked`: where, which way, by how many u/s, what was struck and by what) and a stomp
// (`stomped`: the brake pressed in the air, the hull diving under the ground and springing out of it; src/trick.js); this draws them and
// asks the world nothing. What a blow is given, each part by its size v: the event's `speed`, or for a hull's blow that cost hull points
// the larger of that and the points times KNOCK.perPoint (the physics director's consult 2, rulings 3 and 9: a ram's price is mostly
// points, and drawn by its speed alone a rock broken read weaker than a rock bumped; reports/2026-12-13-feel-expressive/consult-2.md):
//
//   the camera    thrown along the blow, kickOf(v) px, home on a spring (labs/graphics/ship-kick.js knockKick); the hull's blows only: a
//                 shot's knock, a rock broken on a rock and a stomp move no camera (a stomp's contact threw it along the hull's way,
//                 and with the push out of the hollow after it the view lurched twice: SX, 2026-12-13, «неприятное чувство»)
//   the console   pushed down on its springs (labs/graphics/stunt-fx.js), up by a stomp, as its landing takes it
//   the cockpit   knocked (labs/graphics/cockpit-fx.js knockCockpit), where the blow cost no hull point: one that did is knocked
//                 already, by its damage (labs/graphics/notices.js)
//   the dust      dustOf(v) glyphs thrown from the contact in a cone round the blow's way, in the struck thing's ink
//
// No hold: the world never stands at a blow. Five frames of it read as a lag, not as weight (SX, 2026-12-13, after flying all four
// groups: «каждый раз, когда корабль врезается, происходит какой-то неприятный визуальный пролаг. Вот это надо убрать»). No ring at a
// stomp: its dive is the hull's own (labs/graphics/stunt-fx.js airLook), and the ring of dots was «некрасиво нарисован» (the same day).
// A thrown rock has no trail: it was three dots nobody could see (consult 2, ruling 8).
//
// The dust is ASCII in the world's layer, drawn with the bolts through the painter the world is lent (`world.muzzleFlash`,
// src/worldDraw.js; labs/graphics/feel-switches.js lends one function, the muzzle's flash and then this). It lives on the world's clock.
// Reduced motion: no kick, no console, no cockpit, no dust. Look-only chance is the page's (Math.random). Nothing is made in a frame:
// the dust is a pool made once, and a frame with no event reads the world's events and its own counts.
//
// Round 3, IMPACT (the lab's `?impact=struck|heavy` and `?stick=on`; the physics director's spec, reports/2026-12-13-feel-round3/
// direction.md, section 3; SX, 2026-12-13, after flying round 2: «мы должны ощущать больше импакта, пока нет вайба»). The law: every
// change of the hull's momentum is told to the eye, the ear and the hand in the same tenth of a second, at its size, and nothing stops
// to tell it (the hold went the same day: «неприятный визуальный пролаг»). `level` 'off' is round 2's knock as it was.
//
//   STRUCK   the thing and the ear answer: the hull's bump played at the blow's size (src/audio.js SOUND_LAB, which the switch sets);
//            the struck rock, pirate or droid drawn white and back to its inks (FLASH), on the thing only, never the screen; the dust
//            more and longer (DUST_STRUCK)
//   HEAVY    STRUCK, and the camera keeps a tail: a rumble (RUMBLE, Eiserloh's trauma squared, a smooth shift riding on the knock's
//            directed throw: one more term of the kick's sum, labs/graphics/ship-kick.js `rumble`), the hull's blows only
//   STICK    in HEAVY, by its own switch: the struck thing's drawing stays where it was struck for a moment, shaken along the blow and
//            less each frame, then catches its body up (STICK). Only a drawing is late: the world, the hull, the camera and the stars
//            never stand, and the simulation never reads it
//
// What is struck is found at the `knocked` event: the nearest thing of its `what` (a rock, a pirate, a droid) whose body is at the
// event's place; a rock that broke in the frame has none (its break is its picture). The struck things stand in a small table made
// once (STRUCK_MOST), empty in nearly every frame; while it is not, the world is lent one function (`world.struckLook`,
// src/worldDraw.js, as the muzzle's flash is lent), which the rocks', the pirates' and the droids' drawing ask for a thing's look: none,
// or `{ dx, dy, white }`, its drawing set off by (dx, dy) u and drawn on `white` (a view of the world's layer that draws every glyph
// toward FLASH.ink), or on the layer itself where `white` is none. Reduced motion: no stick, no rumble, no dust; the flash and the
// sound stay.
import { CONFIG } from '../../src/config.js';
import { clamp, lerp, easeOut } from '../../src/util.js';
import { knockKick } from './ship-kick.js';
import { knockCockpit } from './cockpit-fx.js';

// The camera's kick: `kick` px a u/s of the blow's size, between `least` and `most`, home at `rate` 1/s (the slow clock: the mass).
// The console: `panel` px/s into its springs a u/s. The cockpit: a hull point's worth of knock every `perPoint` u/s, and a hull point
// lost is a blow of `perPoint` u/s. Raised from 0.04, 3, 22 and 16 by the physics director's consult 2, ruling 7: drawn at those, a
// pebble punted threw the camera 6 px and a pirate's ram 22, and round 1 was already too quiet to name. `stomp`: the share of a
// stomp's landing speed its contact is felt as, a blow of that size.
export const KNOCK = Object.freeze({ kick: 0.06, least: 4, most: 32, rate: 11, panel: 0.5, perPoint: 40, stomp: 0.3 });
// The dust: a glyph every `per` u/s, between `least` and `most`, thrown within `cone` rad to either side of the blow's way at `speed`
// of v to twice that, living `life` s, drawn `size` cells large, the least blow's to the hardest's (in `steps` steps: these marks are
// small ink, and at the world's own cell a blow's dust was four specks nobody could see); `pool`: how many may fly at once (several
// blows a frame; one more than the pool holds is not thrown).
export const DUST = Object.freeze({ per: 40, least: 3, most: 14, cone: 0.6, speed: 0.6, life: Object.freeze([0.3, 0.6]),
  glyphs: Object.freeze(['·', '\'', ',', '`']), size: Object.freeze([1.6, 2.6]), steps: 5, pool: 96 });
// STRUCK's dust (and HEAVY's): more marks, living longer, so the count reads (a pebble punted, 160, throws 6 where it threw 4; a ram at
// speed, 520, 21 where 13). The pool is made at this size once; with the level off no more than DUST.pool fly, as in round 2.
export const DUST_STRUCK = Object.freeze({ ...DUST, per: 25, least: 5, most: 24, life: Object.freeze([0.4, 0.9]), pool: 160 });
// The flash (STRUCK and HEAVY): the struck thing drawn in `ink` for `hold` s, then back to its own inks over `fade` s in `steps` steps
// (a few mixed inks: few buckets of the renderer's), at a hull's or a rock's blow drawn at `least` u/s or more; a bolt's hit `shot` s
// white. A thing flashes once in `every` s at the most (three times a second).
export const FLASH = Object.freeze({ ink: '#ffffff', hold: 0.034, fade: 0.08, least: 80, shot: 0.017, every: 1 / 3, steps: 4 });
// HEAVY's rumble: a hull's blow adds its drawn size over `per` to the trauma (at most 1), which falls `decay` a second; the camera is
// shifted `most` px times the trauma to `power`, by two sines an axis at `hz` (smooth, not a random number a frame); under `least` of
// trauma it is nothing. Worked out: a pebble punted (160) 0.5 px; a middle rock bumped at 396 (311) 1.8 px for 0.2 s; a ram at 620 (520)
// 5 px dying over 0.34 s; two heavy blows the most, 9 px; nothing half a second after the last blow.
export const RUMBLE = Object.freeze({ per: 700, power: 2, most: 9, decay: 2.2, hz: Object.freeze([19, 31]), least: 0.15 });
// STICK (HEAVY, its own switch): from a blow drawn at `from` u/s, the struck thing's drawing held where it was struck `time[0]` s,
// rising to `time[1]` at `full`, shaken `shake` px along the blow and less each frame, then caught up with its body over `back` s on an
// ease-out (a rock thrown at 400 u/s is 16 to 32 u ahead of its drawing when it is let go). None for a bolt's hit.
export const STICK = Object.freeze({ from: 200, time: Object.freeze([0.04, 0.08]), full: 600, shake: 3, back: 0.05 });
// IMPACT's levels, the switch's values in its order (labs/graphics/feel-switches.js); how many things may stand struck at once, and how
// far a struck thing's body may be from the blow's place, u, past its radius (and a share of it: a rock's outline is lobed).
export const IMPACT_LEVELS = Object.freeze(['off', 'struck', 'heavy']);
const STRUCK_MOST = 8, REACH = Object.freeze({ by: 30, share: 0.3 });

// The knock's sizes at a change of speed `v`, u/s: nothing at none, each growing with it up to its most. FULL: the speed at which
// the kick is at its most (the dust's is all but the same); the console and the cockpit are given no more than that speed's.
export const kickOf = (v) => (v > 0 ? clamp(v * KNOCK.kick, KNOCK.least, KNOCK.most) : 0);
export const dustOf = (v, D = DUST) => (v > 0 ? clamp(Math.round(v / D.per), D.least, D.most) : 0);
// HEAVY's: the rumble's shift at a trauma, px; how long a blow drawn at `v` holds its thing, s (0: none).
export const rumbleOf = (trauma) => (trauma >= RUMBLE.least ? RUMBLE.most * Math.min(1, trauma) ** RUMBLE.power : 0);
export const stickOf = (v) => (v >= STICK.from ? lerp(STICK.time[0], STICK.time[1], clamp((v - STICK.from) / (STICK.full - STICK.from), 0, 1)) : 0);
const FULL = KNOCK.most / KNOCK.kick;
// The sizes the dust is drawn at: DUST.size, by the blow's share of the hardest, in DUST.steps steps (few sizes, few buckets of the
// renderer's: src/renderer.js); `dustSize` the one a blow's dust takes.
const DUST_SIZES = Object.freeze(Array.from({ length: DUST.steps }, (_, k) => DUST.size[0] + (DUST.size[1] - DUST.size[0]) * k / (DUST.steps - 1)));
const dustSize = (v) => DUST_SIZES[Math.round(clamp(v / FULL, 0, 1) * (DUST.steps - 1))];

// The struck thing's ink: a rock's, a pirate's, anything else the bump's first spark's.
const inkOf = (what) => (what === 'rock' ? CONFIG.asteroid.color : what === 'pirate' ? CONFIG.pirates.ink : CONFIG.asteroid.bump.colors[0]);

// A struck thing, one of STRUCK_MOST made once: the `thing`; when it last flashed and how long it is white (`flashAt`, `white`); its
// stick, when it was struck (`stickAt`), how long it is held (`hold`, 0 for none), where (`sx`, `sy`), the blow's way (`ux`, `uy`), the
// frames it has been shaken, and where its drawing stood off its body when it was let go (`let`, `lx`, `ly`); `until`, when it leaves
// the table; `look`, the answer the world is handed, rewritten at each ask.
const struckEntry = () => ({ thing: null, flashAt: -Infinity, white: 0, stickAt: -Infinity, hold: 0, sx: 0, sy: 0, ux: 0, uy: 0, frames: 0,
  let: false, lx: 0, ly: 0, until: 0, look: { dx: 0, dy: 0, white: null } });

// `on`: any of the four groups flies (labs/graphics/feel-switches.js sets it; off, a step and a draw return at once and the page is
// today's). `level`: IMPACT's ('off' round 2's knock), `stick`: STICK's switch (HEAVY's alone). `time`, `sector`: the world's clock and
// sector at the last step (the dust and the struck things live by that clock, and none outlives its sector). `dust`, `flying`: the pool
// and how many of it fly, the flying ones first. `struck`, `struckN`: the struck things and how many stand, the standing ones first.
// `trauma`: HEAVY's rumble, 0 to 1. `lent`: the function the world is lent while a thing is struck (made at the first). `view`, `tints`:
// the white view of the world's layer (made at the first flash) and the mixed inks it has drawn with. `still`: reduced motion, as the
// last step was told. `told`: what it has answered since the page was made, for a check and a tool: blows, dust glyphs thrown, stomps,
// flashes, sticks.
export function createImpact() {
  const dust = Array.from({ length: DUST_STRUCK.pool }, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, ch: '', ink: '', size: 1 }));
  return { on: false, level: 'off', stick: false, time: null, sector: null, dust, flying: 0,
    struck: Array.from({ length: STRUCK_MOST }, struckEntry), struckN: 0, trauma: 0, lent: null, view: null, tints: new Map(), still: false,
    told: { knocks: 0, dust: 0, stomps: 0, flashes: 0, sticks: 0 } };
}

// Everything of it that flies, gone: a group switched off, a sector left, a level set.
export function clearImpact(impact) {
  impact.flying = 0;
  impact.struckN = 0;
  impact.trauma = 0;
}

// ------------------------------------------------------------------------------------------------------------------ the step

// After the frame's steps, before the pulse's and the kick's own and before the notices take the world's events: what this frame's
// blows and stomps are given. `kick` the camera's (ship-kick.js), `panel` the console's springs (stunt-fx.js), `now` the page's time, s
// (the cockpit's clock), `still` reduced motion. Returns whether a blow threw the camera (the pulse's own kick along a blow then
// stands down: labs/graphics/pulse.js stepPulse). Lends the world its look of the struck things while one stands, and takes it back.
export function stepImpact(impact, world, kick, panel, now, still = false) {
  if (!impact.on) {
    if (kick.rumble.x || kick.rumble.y) kick.rumble.x = kick.rumble.y = 0;
    return false;
  }
  impact.still = still;
  const sector = world.sector?.id ?? null;
  if (sector !== impact.sector) { impact.sector = sector; clearImpact(impact); }
  const dt = impact.time === null ? 0 : clamp(world.time - impact.time, 0, 0.25);
  impact.time = world.time;
  if (dt > 0) {
    age(impact, dt);
    if (impact.struckN) ageStruck(impact, world);
    if (impact.trauma > 0) impact.trauma = Math.max(0, impact.trauma - RUMBLE.decay * dt);
  }
  const events = world.events;
  // `lost`: the hull points this frame cost (a blow that cost some is knocked already by its damage, labs/graphics/notices.js).
  let lost = 0, threw = false;
  for (let i = 0; i < events.length; i++) if (events[i].type === 'shipDamaged') lost += events[i].amount || 0;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.type === 'knocked') threw = knock(impact, world, e, kick, panel, now, still, lost) || threw;
    else if (e.type === 'stomped') stomp(impact, e, panel, now, still, lost > 0);
  }
  rumble(impact, world, kick.rumble, still);
  world.struckLook = impact.struckN ? (impact.lent ??= (thing, r) => lookOf(impact, world, thing, r)) : null;
  return threw;
}

// The dust flown on by `dt` s of the world's clock; what has lived its life leaves (the last flying one takes its place).
function age(impact, dt) {
  const dust = impact.dust;
  for (let i = 0; i < impact.flying;) {
    const d = dust[i];
    d.t += dt;
    if (d.t >= d.life) { dust[i] = dust[--impact.flying]; dust[impact.flying] = d; continue; }
    d.x += d.vx * dt; d.y += d.vy * dt;
    i++;
  }
}

// The struck things a frame of the world's clock on: one past its time leaves the table (the last standing takes its place); one held
// is shaken a frame more, and one whose hold is over is let go, its drawing's place off its body noted for the catch-up.
function ageStruck(impact, world) {
  const S = impact.struck, t = world.time;
  for (let i = 0; i < impact.struckN;) {
    const e = S[i];
    if (t >= e.until) { S[i] = S[--impact.struckN]; S[impact.struckN] = e; e.thing = null; continue; }
    if (e.hold > 0) {
      if (t - e.stickAt < e.hold) e.frames++;
      else if (!e.let) { e.let = true; e.lx = gapX(world, e.sx, e.thing.x); e.ly = gapY(world, e.sy, e.thing.y); }
    }
    i++;
  }
}
// From b to a in the world, an axis at a time (src/topology.js: a wrapped plane's way round; a check's stand-in world has none).
const gapX = (world, a, b) => (world.topology ? world.topology.dx(a, b) : a - b);
const gapY = (world, a, b) => (world.topology ? world.topology.dy(a, b) : a - b);

// One blow, the event `e` (`knocked`: x y nx ny speed what by), in a frame whose blows cost `lost` hull points. Returns whether it threw
// the camera. A hull's blow is drawn at the larger of its change of speed and its points' worth (KNOCK.perPoint a point).
function knock(impact, world, e, kick, panel, now, still, lost) {
  if (!(e.speed > 0)) return false;
  impact.told.knocks++;
  const len = Math.hypot(e.nx, e.ny), nx = len > 0 ? e.nx / len : 0, ny = len > 0 ? e.ny / len : 0;
  const hull = e.by === 'hull', v = hull ? Math.max(e.speed, lost * KNOCK.perPoint) : e.speed;
  let threw = false;
  if (hull && !still) {
    if (len > 0) { knockKick(kick, nx, ny, kickOf(v), KNOCK.most, KNOCK.rate); threw = true; }
    panel.vy += Math.min(v, FULL) * KNOCK.panel;
    if (lost <= 0) knockCockpit(Math.min(v, FULL) / KNOCK.perPoint, now);
    // HEAVY's tail: the blow's size into the trauma the rumble is made of.
    if (impact.level === 'heavy') impact.trauma = Math.min(1, impact.trauma + v / RUMBLE.per);
  }
  // The dust is the struck thing's, thrown the way the blow pushed IT: a hull's blow is told by the way the hull was thrown, so its
  // dust goes the other way, off the thing and clear of the hull; a shot's and a rock's are told by the way of what struck.
  if (!still) throwDust(impact, e.x, e.y, len > 0 ? Math.atan2(ny, nx) + (hull ? Math.PI : 0) : 0, len > 0 ? DUST.cone : Math.PI, v, inkOf(e.what));
  if (impact.level !== 'off') strike(impact, world, e, v, nx, ny, still);
  return threw;
}

// dustOf(v) glyphs from (x, y), each within `cone` rad of the way `a`, as fast as the blow was hard: round 2's, or STRUCK's more and
// longer under IMPACT.
function throwDust(impact, x, y, a, cone, v, ink) {
  const D = impact.level === 'off' ? DUST : DUST_STRUCK;
  const n = dustOf(v, D), dust = impact.dust, most = Math.min(D.pool, dust.length), L = D.life, size = dustSize(v);
  for (let k = 0; k < n && impact.flying < most; k++) {
    const d = dust[impact.flying++], way = a + (Math.random() * 2 - 1) * cone, speed = v * DUST.speed * (1 + Math.random());
    d.x = x; d.y = y; d.vx = Math.cos(way) * speed; d.vy = Math.sin(way) * speed;
    d.t = 0; d.life = L[0] + Math.random() * (L[1] - L[0]);
    d.ch = DUST.glyphs[Math.floor(Math.random() * DUST.glyphs.length)]; d.ink = ink; d.size = size;
    impact.told.dust++;
  }
}

// IMPACT on the struck thing (STRUCK, HEAVY): the blow `e`, drawn at `v`, along (nx, ny). It flashes from FLASH.least (a bolt's hit
// always, for a frame), at most once in FLASH.every; under HEAVY with STICK it is held from STICK.from (never for a bolt, never with
// reduced motion), unless it is held or catching up already.
function strike(impact, world, e, v, nx, ny, still) {
  const shot = e.by === 'shot', flash = shot || v >= FLASH.least;
  const stick = !shot && !still && impact.level === 'heavy' && impact.stick && v >= STICK.from;
  if (!flash && !stick) return;
  const thing = struckBy(world, e);
  if (!thing) return;
  const S = impact.struck, t = world.time;
  let s = null;
  for (let i = 0; i < impact.struckN; i++) if (S[i].thing === thing) { s = S[i]; break; }
  if (!s) {
    if (impact.struckN === S.length) return;
    s = S[impact.struckN++];
    s.thing = thing; s.flashAt = s.stickAt = -Infinity; s.white = s.hold = 0; s.let = false; s.lx = s.ly = 0; s.frames = 0;
  }
  if (flash && t - s.flashAt >= FLASH.every) { s.flashAt = t; s.white = shot ? FLASH.shot : FLASH.hold; impact.told.flashes++; }
  if (stick && !(t - s.stickAt < s.hold + STICK.back)) {
    s.stickAt = t; s.hold = stickOf(v); s.sx = thing.x; s.sy = thing.y; s.ux = nx; s.uy = ny; s.frames = 0; s.let = false; s.lx = s.ly = 0;
    impact.told.sticks++;
  }
  s.until = Math.max(s.flashAt + Math.max(FLASH.every, s.white + FLASH.fade), s.stickAt + s.hold + STICK.back);
}

// The thing a blow struck: the nearest of its kind to the blow's place (a rock, a pirate, a droid), its body there (within its radius
// and REACH); none for any other kind, and none for a rock where a rock broke in this frame by the blow's place.
function struckBy(world, e) {
  const what = e.what, list = what === 'rock' ? world.asteroids : what === 'pirate' ? world.pirates : what === 'droid' ? world.droids : null;
  if (!list?.length) return null;
  if (what === 'rock') {
    for (const b of world.events) {
      if (b.type !== 'rockBroken') continue;
      const reach = (CONFIG.asteroid.tiers[b.tier]?.radius ?? 0) * (1 + REACH.share) + REACH.by;
      if (Math.hypot(gapX(world, b.x, e.x), gapY(world, b.y, e.y)) <= reach) return null;
    }
  }
  let best = null, gap = Infinity;
  for (let i = 0; i < list.length; i++) {
    const t = list[i], radius = what === 'droid' ? CONFIG.droids.radius : t.radius || 0;
    const d = Math.hypot(gapX(world, t.x, e.x), gapY(world, t.y, e.y)) - radius * (1 + REACH.share);
    if (d < gap) { best = t; gap = d; }
  }
  return gap <= REACH.by ? best : null;
}

// HEAVY's rumble into the kick's `rumble` term (ship-kick.js), px: two sines an axis on the world's clock at the trauma's size, held to
// that size every way; nothing under its least, and nothing with reduced motion.
function rumble(impact, world, out, still) {
  const size = still ? 0 : rumbleOf(impact.trauma);
  if (!(size > 0)) { if (out.x || out.y) out.x = out.y = 0; return; }
  const t = world.time * 2 * Math.PI, a = RUMBLE.hz[0], b = RUMBLE.hz[1];
  let x = (Math.sin(t * a) + Math.sin(t * b + 1.3)) / 2, y = (Math.sin(t * a + 2.1) + Math.sin(t * b + 0.4)) / 2;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  out.x = x * size; out.y = y * size;
}

// One stomp, the event `e` (`stomped`: x y speed radius figures): its contact is a blow of KNOCK.stomp of the landing speed, the
// console taken from below and the cockpit knocked; the camera stays. The dive under the ground and the push out are the hull's own.
function stomp(impact, e, panel, now, still, paid) {
  const v = e.speed * KNOCK.stomp;
  if (!(v > 0) || still) return;
  impact.told.stomps++;
  panel.vy -= Math.min(v, FULL) * KNOCK.panel;
  if (!paid) knockCockpit(Math.min(v, FULL) / KNOCK.perPoint, now);
}

// ------------------------------------------------------------------------------------------------------------------ the drawing

// With the bolts on the world's layer `r` (src/worldDraw.js, through `world.muzzleFlash`): the dust.
export function drawImpact(impact, world, r) {
  if (!impact.on || impact.still) return;
  const dust = impact.dust;
  for (let i = 0; i < impact.flying; i++) {
    const d = dust[i], u = d.t / d.life;
    r.glyph(d.ch, world.projectX(r, d.x), world.projectY(r, d.y), d.ink, 1 - u * u, d.size);
  }
}

// What the world is lent as `struckLook` (src/worldDraw.js): `thing`'s look on the world's layer `r` while it stands struck, or none.
// White for its hold, then its inks back in FLASH.steps steps over FLASH.fade; held where it was struck and shaken (STICK.shake px,
// less each frame, every other frame the other way), then caught up over STICK.back from where its drawing stood when let go.
function lookOf(impact, world, thing, r) {
  const S = impact.struck;
  for (let i = 0; i < impact.struckN; i++) {
    const e = S[i];
    if (e.thing !== thing) continue;
    const t = world.time, look = e.look, f = t - e.flashAt, s = t - e.stickAt;
    const share = f >= 0 && f < e.white ? 1 : f >= e.white && f < e.white + FLASH.fade ? Math.ceil((1 - (f - e.white) / FLASH.fade) * FLASH.steps) / FLASH.steps : 0;
    look.white = share > 0 ? whiteView(impact, r, share) : null;
    look.dx = look.dy = 0;
    if (e.hold > 0 && !impact.still && s >= 0) {
      if (s < e.hold) {
        const z = r.screen?.zoom ?? r.zoom ?? 1, k = (STICK.shake / z) * (1 - s / e.hold) * (e.frames % 2 ? 1 : -1);
        look.dx = gapX(world, e.sx, thing.x) + e.ux * k; look.dy = gapY(world, e.sy, thing.y) + e.uy * k;
      } else if (s < e.hold + STICK.back) {
        const k = 1 - easeOut((s - e.hold) / STICK.back);
        look.dx = e.lx * k; look.dy = e.ly * k;
      }
    }
    return look.white || look.dx || look.dy ? look : null;
  }
  return null;
}

// The world's layer `r` seen through the flash: every glyph's ink `share` of the way to FLASH.ink. One view, made at the first flash on
// `r` (its fields declared: one shape) and handed every struck thing in turn, its share set for each.
function whiteView(impact, r, share) {
  let v = impact.view;
  if (!v || v.base !== r) {
    v = impact.view = Object.create(r);
    v.base = r; v.share = 1; v.tints = impact.tints;
    v.glyph = function glyph(ch, x, y, ink, a = 1, size = 1) { return this.base.glyph(ch, x, y, tintOf(this, ink), a, size); };
    v.glyphRot = function glyphRot(ch, x, y, angle, ink, a = 1, size = 1) { return this.base.glyphRot(ch, x, y, angle, tintOf(this, ink), a, size); };
    v.glyphNow = function glyphNow(ch, x, y, ink, a = 1, size = 1) { return this.base.glyphNow(ch, x, y, tintOf(this, ink), a, size); };
  }
  v.share = share;
  return v;
}
// `ink` `view.share` of the way to FLASH.ink (a '#rrggbb' or '#rgb'; any other ink is white from half the way), each ink's steps made once.
function tintOf(view, ink) {
  const share = view.share;
  if (share >= 1) return FLASH.ink;
  let steps = view.tints.get(ink);
  if (!steps) view.tints.set(ink, steps = Array.from({ length: FLASH.steps + 1 }, (_, k) => mixInk(ink, FLASH.ink, k / FLASH.steps)));
  return steps[Math.round(share * FLASH.steps)];
}
const rgbOf = (ink) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(ink ?? '');
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16));
};
export function mixInk(ink, to, k) {
  const a = rgbOf(ink), b = rgbOf(to);
  if (!a || !b) return k >= 0.5 ? to : ink;
  return `#${a.map((c, i) => Math.round(c + (b[i] - c) * k).toString(16).padStart(2, '0')).join('')}`;
}
