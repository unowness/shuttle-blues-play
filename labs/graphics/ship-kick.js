// The ship's kick on the screen (SX, 2026-10-02: «Когда мы кликаем во время полета корабль должен чуть чуть подрываться в
// сторону клика и медленно возвращаться на место, а при тормозе наоборот замедляется плавно назад отъезжает, и откатывается
// быстро ... то есть метод easy in easy out и наоборот»):
// - a press of the left button in flight: the ship darts `click.px` toward the pointer in `click.out` s, easing out (quick,
//   then slowing), and comes home in `click.back` s, easing in and out (slowly);
// - the brake (SPACE) at speed: the ship slides back against its way, up to `brake.px` at `brake.speed` and more, in
//   `brake.out` s, easing in and out (slowly), holds there while braking, and comes home in `brake.back` s (quickly) when the
//   brake is let go or the ship has all but stopped.
// Then the press's (SX, 2026-10-03: «сейчас это сделано очень резко, он очень странно дергается ... Он и отскакивает как-то
// быстро ... должен ... довольно медленно так как парусник с небольшим ускорением немного двинуться»; 12 px in 0.14 s easing
// out, home in 0.8 s, until then): `click.px` toward the pointer over `click.out` s and home over `click.back` s, both easing
// in and out, a sail filling and letting go.
// - the pause let go (main.js letPauseGo; SX: «очень неестественно корабль возвращается»): `carry` takes the world under the
//   pause's ship to where the toy's ship stands while the window flies off (carryKick), so the two meet with no jump, and
//   brings it back over `carry.back` s once the world plays on, as the camera catching the ship up.
// It is the camera that moves, by the kick and against it, only while the frame is drawn: the ship, its cargo, its shots
// and what it meets stay together on the screen, and the flight never sees it. None for reduced motion.
// - the drift (chat F1, src/drift.js, the M0 page: «занос — крен наружу»): the camera leans `drift.px` out of the turn and back as the
//   drift ends, on a critically damped spring at `drift.rate` 1/s, so it eases in and out with no step in its speed at either end (SX,
//   2026-10-05, «вот это думаю можно вносить»: it followed at 4/s on an exponential, which set off at 72 px/s in a frame); a jump's contact nods it `nod.px` down and back over `nod.time` s (the brief's
//   «the camera nods 3 px over 80 ms at contact», docs/plans/2026-10-04-jump-motion.md). Both only where the lab turned them on.
export const KICK = Object.freeze({
  click: { px: 7, out: 0.7, back: 1.5 },
  brake: { px: 26, out: 0.45, back: 0.18, speed: 600, least: 60 },
  carry: { back: 0.9 },
  drift: { px: 18, rate: 8.5 },
  nod: { px: 3, time: 0.08 },
  // FL3 PULSE (the lab's `?pulse=2`, labs/graphics/pulse.js; silent with reduced motion). A shot's recoil (E5): the ship `px` back
  // against its nose a shot, `most` px however fast the fire, home on a critically damped spring at `rate` 1/s.
  recoil: { px: 1.5, most: 4, rate: 20 },
  // The shot with weight (the flight's feel, round 2: the lab's `?shots=on`, labs/graphics/feel-switches.js): the same recoil at a size
  // the eye catches (SX, 2026-12-13, of round 1: «незаметно как-то изменения прошли»), whatever the pulse's level.
  recoilHeavy: { px: 2.5, most: 7, rate: 20 },
  // A blow's kick (E8): the ship thrown the way the blow knocked it, `px` and `perPoint` px a point of hull lost, `most` at the most,
  // out and home on the drift's spring (`drift.rate`: at its farthest 0.12 s after the blow); a blow that knocked the ship less than
  // `least` u/s has no way to throw it along (a shot: the world's event names no side).
  blow: { px: 2, perPoint: 0.35, most: 14, least: 20 },
});

const ZERO = Object.freeze({ x: 0, y: 0 });
const easeInOut = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

const tween = (from, to, dur, ease, next = null) => ({ from: { x: from.x, y: from.y }, to, dur, ease, t: 0, next });
// Where a tween stands now, written into `out` and handed back (the middle for none). `out` is one of the three pairs below, kept: a
// place is read and used at once (summed, or copied as the next tween's start), so nothing is made a frame.
function valueOf(tw, out) {
  if (!tw) return ZERO;
  const e = tw.ease(Math.min(1, tw.t / tw.dur));
  out.x = tw.from.x + (tw.to.x - tw.from.x) * e; out.y = tw.from.y + (tw.to.y - tw.from.y) * e;
  return out;
}
const S1 = { x: 0, y: 0 }, S2 = { x: 0, y: 0 }, S3 = { x: 0, y: 0 };
// The tweens a step runs, in their order.
const TWEENS = Object.freeze(['click', 'brake', 'carry', 'nod']);
const zero = (p) => { p.x = p.y = 0; };

export function createKick() {
  return { click: null, brake: null, carry: null, held: false, sliding: false, x: 0, y: 0, applied: { x: 0, y: 0 }, cam: null,
    // What rides on a spring, each a place and its speed, kept (nothing made a frame): the drift's lean, and FL3 PULSE's recoil and
    // blow's kick.
    lean: { x: 0, y: 0 }, leanV: { x: 0, y: 0 }, nod: null,
    recoil: { x: 0, y: 0 }, recoilV: { x: 0, y: 0 }, recoilRate: KICK.recoil.rate, blow: { x: 0, y: 0 }, blowV: { x: 0, y: 0 },
    // The knock's (labs/graphics/impact.js): its place, its speed and the rate it comes home at, as the knock gave it.
    knock: { x: 0, y: 0 }, knockV: { x: 0, y: 0 }, knockRate: 0,
    // IMPACT's HEAVY rumble (labs/graphics/impact.js, round 3): its shift this frame, px, set by the knock's step before this one's.
    rumble: { x: 0, y: 0 } };
}

// A place `p` and its speed `v` on a critically damped spring at `w` 1/s toward (wx, wy), stepped exactly over `dt` (whatever its
// length), in place: it eases in and out with no step in its speed at either end.
function spring(p, v, wx, wy, w, dt) {
  const e = Math.exp(-w * dt), ax = p.x - wx, ay = p.y - wy, bx = v.x + w * ax, by = v.y + w * ay;
  p.x = wx + (ax + bx * dt) * e; p.y = wy + (ay + by * dt) * e;
  v.x = (v.x - w * bx * dt) * e; v.y = (v.y - w * by * dt) * e;
}
// All but home and all but still: home.
function rest(p, v) {
  if (Math.hypot(p.x, p.y) < 0.05 && Math.hypot(v.x, v.y) < 0.5) p.x = p.y = v.x = v.y = 0;
}
// One of PULSE's two, or the knock's, home on its spring at `w` 1/s.
function home(p, v, w, dt) {
  if (!(p.x || p.y || v.x || v.y)) return;
  spring(p, v, 0, 0, w, dt);
  rest(p, v);
}
// `shots` of the pilot's fired this frame, the nose at `angle`: the ship back against it, by `R` (KICK.recoil, or KICK.recoilHeavy).
export function recoilKick(kick, angle, shots = 1, R = KICK.recoil) {
  const s = kick.recoil;
  s.x -= Math.cos(angle) * R.px * shots; s.y -= Math.sin(angle) * R.px * shots;
  const len = Math.hypot(s.x, s.y);
  if (len > R.most) { s.x *= R.most / len; s.y *= R.most / len; }
  kick.recoilRate = R.rate;
}
// A blow that took `points` of hull and knocked the ship (dx, dy) u/s: the ship thrown that way (KICK.blow). The spring is set off by
// a speed, so the throw has no step in it: `amp` px out at 1 / rate s, then home.
export function blowKick(kick, dx, dy, points) {
  const B = KICK.blow, w = KICK.drift.rate, d = Math.hypot(dx, dy), s = kick.blowV;
  if (!(d >= B.least) || !(points > 0)) return;
  const most = B.most * w * Math.E, v = Math.min(B.most, B.px + B.perPoint * points) * w * Math.E;
  s.x += (dx / d) * v; s.y += (dy / d) * v;
  const len = Math.hypot(s.x, s.y);
  if (len > most) { s.x *= most / len; s.y *= most / len; }
}

// The knock (labs/graphics/impact.js, the flight's feel, round 2): the ship thrown `px` along the unit way (ux, uy), never set off
// faster than a throw of `most` px, home on a critically damped spring at `rate` 1/s. Set off by a speed, as the blow's kick is: no
// step in it, at its farthest 1 / rate s after the blow.
export function knockKick(kick, ux, uy, px, most, rate) {
  const s = kick.knockV, k = rate * Math.E, top = most * k;
  s.x += ux * px * k; s.y += uy * px * k;
  const len = Math.hypot(s.x, s.y);
  if (len > top) { s.x *= top / len; s.y *= top / len; }
  kick.knockRate = rate;
}

// A jump's contact: the camera nods down and back (the ship then stands a little higher on the screen for a moment).
export function nodKick(kick) {
  const N = KICK.nod, peak = { x: 0, y: -N.px };
  kick.nod = tween(ZERO, peak, N.time / 2, easeInOut, () => tween(peak, ZERO, N.time / 2, easeInOut));
}

// A press in flight, (dx, dy) px from the ship on the screen to the pointer.
export function kickToward(kick, dx, dy) {
  const d = Math.hypot(dx, dy), C = KICK.click;
  if (d < 1) return;
  const peak = { x: (dx / d) * C.px, y: (dy / d) * C.px };
  kick.click = tween(valueOf(kick.click, S1), peak, C.out, easeInOut, () => tween(peak, ZERO, C.back, easeInOut));
}
// The pause let go: the camera carried (dx, dy) px over `out` s (the ship then stands that far off its place), then home.
export function carryKick(kick, dx, dy, out) {
  const to = { x: dx, y: dy };
  kick.carry = tween(valueOf(kick.carry, S1), to, Math.max(0.01, out), easeInOut, () => tween(to, ZERO, KICK.carry.back, easeInOut));
}

// One frame of `dt` s: `braking` whether the brake is held, (vx, vy) the ship's velocity, u/s (the screen's axes are the world's).
export function stepKick(kick, dt, { braking = false, vx = 0, vy = 0, still = false, drift = null } = {}) {
  if (still) {
    kick.click = kick.brake = kick.carry = kick.nod = null; kick.sliding = false; kick.x = kick.y = 0; kick.held = braking;
    zero(kick.lean); zero(kick.leanV); zero(kick.recoil); zero(kick.recoilV); zero(kick.blow); zero(kick.blowV); zero(kick.knock); zero(kick.knockV);
    zero(kick.rumble);
    return kick;
  }
  const B = KICK.brake, speed = Math.hypot(vx, vy);
  if (braking && !kick.held && speed > B.least) {
    const k = (B.px * Math.min(1, speed / B.speed)) / speed;
    kick.brake = tween(valueOf(kick.brake, S1), { x: -vx * k, y: -vy * k }, B.out, easeInOut);
    kick.sliding = true;
  } else if (kick.sliding && (!braking || speed < B.least)) {
    kick.brake = tween(valueOf(kick.brake, S1), ZERO, B.back, easeInOut);
    kick.sliding = false;
  }
  kick.held = braking;
  // The drift's lean, (dx, dy) a unit vector out of the turn, or none: on its spring toward where the lean wants to be.
  if (drift || kick.lean.x || kick.lean.y) {
    const D = KICK.drift;
    spring(kick.lean, kick.leanV, drift ? drift.x * D.px : 0, drift ? drift.y * D.px : 0, D.rate, dt);
    if (!drift) rest(kick.lean, kick.leanV);
  }
  for (const id of TWEENS) {
    const tw = kick[id];
    if (!tw) continue;
    tw.t += dt;
    if (tw.t < tw.dur) continue;
    // A finished tween hands over to the next (the dart's way home), or rests where it ended, its time held at its end (in place: a
    // held brake's slide was a copy of itself every frame): the brake's slide is held.
    if (tw.next) kick[id] = tw.next();
    else if (tw.to === ZERO) kick[id] = null;
    else tw.t = tw.dur;
  }
  const a = valueOf(kick.click, S1), b = valueOf(kick.brake, S2), c = valueOf(kick.carry, S3);
  kick.x = a.x + b.x + c.x;
  kick.y = a.y + b.y + c.y;
  // (Added only when there is one, so a kick without them is the same sum it always was.)
  if (kick.nod) { const n = valueOf(kick.nod, S1); kick.x += n.x; kick.y += n.y; }
  if (kick.lean.x || kick.lean.y) { kick.x += kick.lean.x; kick.y += kick.lean.y; }
  home(kick.recoil, kick.recoilV, kick.recoilRate, dt); home(kick.blow, kick.blowV, KICK.drift.rate, dt); home(kick.knock, kick.knockV, kick.knockRate, dt);
  if (kick.recoil.x || kick.recoil.y) { kick.x += kick.recoil.x; kick.y += kick.recoil.y; }
  if (kick.blow.x || kick.blow.y) { kick.x += kick.blow.x; kick.y += kick.blow.y; }
  if (kick.knock.x || kick.knock.y) { kick.x += kick.knock.x; kick.y += kick.knock.y; }
  // The rumble rides on the knock's throw (it is set, not stepped: labs/graphics/impact.js keeps its clock).
  if (kick.rumble.x || kick.rumble.y) { kick.x += kick.rumble.x; kick.y += kick.rumble.y; }
  return kick;
}

// The kick cut where it would slide the ship out of `room` (FL1 LOOK: the room a lead of the lab's holds the ship in, the world layer's
// measures, `zoom` px each; labs/graphics/flight-frame.js camLook), the ship standing at (x, y) on the screen before it: the brake's
// slide rides on the lead, and stops with it at the room's edge. A ship that stands out of the room already is not slid further.
export function keepKick(kick, x, y, room, zoom = 1) {
  kick.x = Math.max(Math.min(0, room.x0 * zoom - x), Math.min(Math.max(0, room.x1 * zoom - x), kick.x));
  kick.y = Math.max(Math.min(0, room.y0 * zoom - y), Math.min(Math.max(0, room.y1 * zoom - y), kick.y));
}

// The camera moved against the kick for the frame's drawing (the ship then stands `kick` px off its place), and back
// before the world steps. A camera replaced meanwhile (a respawn, a sector loaded) is not moved back.
// (`zoom` the camera's height, src/zoom.js: the kick is in the screen's px, a unit of the world `zoom` of them.)
export function putKick(world, kick, zoom = 1) {
  const x = kick.x / zoom, y = kick.y / zoom;
  world.cam.x -= x;
  world.cam.y -= y;
  kick.applied.x = x; kick.applied.y = y;
  kick.cam = world.cam;
}
export function liftKick(world, kick) {
  if (kick.cam === world.cam) { world.cam.x += kick.applied.x; world.cam.y += kick.applied.y; }
  zero(kick.applied);
  kick.cam = null;
}
