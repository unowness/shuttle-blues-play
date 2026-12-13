// The towed cargo: a body on a tether (SX, 2026-10-01: «физику грузов, они должны одергивать и
// влиять на корабль, они должны сталкиваться с препятствиями, если ты грузом снес пирата ему
// наносится дамаг, когда ты тормозишь тяжелый груз может врезаться в твой корабль и задамажить
// его на 1-2»; «Груз задамажится сам при столкновении не может»).
//
// Until then the container was a follower eased toward a point behind the hull: it touched
// nothing and the load was a flat share of the engine. Now it has a mass (CONFIG.cargo.sizes,
// in ships) and a velocity, and the tether between it and the hull only pulls:
//
//   slack   the container coasts on its own drag, gravity, a planet's cushion and a dead
//           edge's current, as the hull does. A hull that brakes is overtaken by it.
//   taut    the stretch is taken out of both ends by their masses: the part of the closing
//           speed that would stretch it is removed, with a little snap back, and the hull
//           gets its share. That share is the tug a pilot feels: a load that runs out of
//           slack yanks the hull back and, pulling across it, turns it.
//
// The container's body is a capsule along its own heading (its pull end toward the hull). It
// meets rocks, planets' surfaces, pirates, droids and the hull itself, and gives back part of
// the closing speed; what it costs is the other side's: a pirate loses hit points, the hull
// one or two points, a rock and a droid are shoved. The container itself is never hurt; a
// station's body holds it out as it holds the hull (since 2026-10-01). A container that falls
// past a black hole's horizon takes the ship through with it.
//
// Nothing here reads artwork: the anchor, the body and the masses are CONFIG numbers in world
// units, like the chassis's.
//
// A snake since 2026-12-02 (SX: «карго, грузы можно собирать змейкой и развозить по очереди»): the world's `cargos`, a container for
// each cargo the ledger carries (`carried`, in the same order, each tow its contract's `id`), the first on its tether to the hull, each
// next on a tether of its own from the tail of the one before it (CONFIG.cargo.chain.link). A tether between two containers is the
// same spring as the hull's, its pull taken out of both ends by their masses, so the hull feels the whole snake through the first.
// Every container meets what one always met; two containers are held apart and neither is hurt. A container delivered from the middle
// is unhitched and the one behind it is let out to its new front and reeled in (syncTows).

import { CONFIG } from './config.js';
import { cargoLifted } from './trick.js';
import { carryPull } from './drift.js';
import { TAU, clamp } from './util.js';
import { cargoOf, cargoSize } from './contracts.js';
import { stationDefById } from './sectors.js';

const SHIP_MASS = 1;

// The job of a container in tow (`tow`, the first in the snake when not given), or null.
const jobOf = (world, tow = world.cargos?.[0]) => (tow?.id != null ? world.ledger.job(tow.id) : null) ?? world.ledger.activeJob();
// The size record of a container in tow (CONFIG.cargo.sizes): the first in the snake when not given.
export const towSize = (world, tow) => cargoOf(jobOf(world, tow));

// A job's container body, { r, half } in u: its sending station's own cargo's (CONFIG.cargo.bodies, by the station's look), or the plain
// container's by its size. `reach` is the circle round it (what the one plane meets, src/groundPlane.js).
export function cargoBody(job) {
  const own = CONFIG.cargo.bodies[stationDefById(job?.from)?.look]?.[['small', 'medium', 'large'].indexOf(cargoSize(job))];
  if (own) return { r: own[0], half: own[1], reach: Math.max(own[0], own[1]) };
  const T = CONFIG.cargo.tow, k = cargoOf(job).scale;
  return { r: T.radius * k, half: T.half * k, reach: Math.max(T.radius, T.half) * k };
}
export const towBody = (world, tow) => cargoBody(jobOf(world, tow));

// The tether's length at rest, from the anchor to the container's middle: a bigger container
// hangs further back, as it always has (CONFIG.cargo.trailDistance). Behind another container (`body`, the container's own), from
// that one's tail: CONFIG.cargo.chain.link to its pull end, and its half.
export function restLength(size, body = null) {
  const C = CONFIG.cargo;
  if (body) return C.chain.link + body.half;
  return C.trailDistance * (1 + (size.scale - 1) * 0.6) - C.tow.anchor;
}

// Where a container's tail is, where the next one's tether is made fast: its middle, `half` back from its pull end's way.
export function tailOf(tow, body) {
  return { x: tow.x - Math.cos(tow.angle) * body.half, y: tow.y - Math.sin(tow.angle) * body.half };
}

// Where the tether is made fast on the hull: `anchor` u behind the pivot.
export function anchorOf(ship) {
  const a = CONFIG.cargo.tow.anchor;
  return { x: ship.x - Math.cos(ship.angle) * a, y: ship.y - Math.sin(ship.angle) * a };
}

// A container at (x, y), still, its pull end toward the hull, on a tether no shorter than
// the distance to the anchor (it is reeled in from there); behind `front`, a container of the snake, to that one's tail.
export function makeTow(world, x, y, size = towSize(world), front = null, frontBody = null, body = null) {
  const at = front ? tailOf(front, frontBody) : anchorOf(world.ship);
  const d = world.delta(at.x, at.y, x, y);
  return {
    x, y, vx: 0, vy: 0,
    angle: Math.atan2(d.y, d.x), spin: 0,
    length: Math.max(front ? restLength(size, body) : restLength(size), Math.hypot(d.x, d.y)),
  };
}

// A container hanging straight behind the hull at rest, moving with it; behind `front`, a container in the snake (its job's body
// `frontBody`, this one's `body`), straight behind that one's tail.
export function towBehind(world, size = towSize(world), front = null, frontBody = null, body = null) {
  const ship = world.ship;
  const at = front ? tailOf(front, frontBody) : anchorOf(ship), L = front ? restLength(size, body) : restLength(size);
  const angle = front ? front.angle : ship.angle, back = angle + Math.PI;
  return {
    x: at.x + Math.cos(back) * L, y: at.y + Math.sin(back) * L,
    vx: front ? front.vx : ship.vx, vy: front ? front.vy : ship.vy, angle, spin: 0, length: L,
  };
}

// The world's containers kept to the ledger's snake (World.updateCargo, every step): one for each cargo carried, in its order, a tow
// made for a cargo just taken (hung at rest behind the one before it), a tow gone with its cargo. A container whose front changed (the
// one before it delivered) keeps its place and is let out to its new front, then reeled in.
export function syncTows(world) {
  const carried = world.ledger.carried ?? (world.ledger.active ? [world.ledger.active] : []);
  const had = world.cargos;
  if (had.length === carried.length && had.every((t, i) => t.id === carried[i].id)) return;
  const byId = new Map(had.map((t) => [t.id, t]));
  const out = [];
  for (const r of carried) {
    const front = out[out.length - 1] ?? null;
    const frontBody = front ? cargoBody(world.ledger.job(front.id)) : null, job = r.job, body = cargoBody(job);
    let tow = byId.get(r.id);
    if (!tow) tow = towBehind(world, cargoOf(job), front, frontBody, body);
    else if ((tow.front ?? null) !== (front?.id ?? null)) {
      const at = front ? tailOf(front, frontBody) : anchorOf(world.ship), d = world.delta(tow.x, tow.y, at.x, at.y);
      tow.length = Math.max(front ? restLength(cargoOf(job), body) : restLength(cargoOf(job)), Math.hypot(d.x, d.y));
    }
    tow.id = r.id; tow.front = front?.id ?? null;
    out.push(tow);
  }
  world.cargos = out;
}

// The whole snake hung at rest behind the hull again (a black hole's passage, src/holePassage.js), in its order.
export function restackTows(world) {
  const out = [];
  for (const t of world.cargos) {
    const front = out[out.length - 1] ?? null, job = world.ledger.job(t.id);
    const tow = towBehind(world, cargoOf(job), front, front ? cargoBody(world.ledger.job(front.id)) : null, cargoBody(job));
    out.push(Object.assign(tow, { id: t.id, front: front?.id ?? null }));
  }
  world.cargos = out;
}

// The container's capsule (its body, `cargoBody`): the segment between the centres of its two end caps, and their radius.
export function capsuleOf(tow, body) {
  const r = body.r;
  const h = Math.max(0, body.half - r);
  const ux = Math.cos(tow.angle), uy = Math.sin(tow.angle);
  return { ax: tow.x - ux * h, ay: tow.y - uy * h, bx: tow.x + ux * h, by: tow.y + uy * h, r, h };
}

// The point of the capsule's segment nearest to (px, py), in the world's own frame.
function nearestOn(world, cap, px, py) {
  const sx = cap.bx - cap.ax, sy = cap.by - cap.ay;
  const len2 = sx * sx + sy * sy;
  const d = world.delta(px, py, cap.ax, cap.ay);
  const t = len2 > 1e-9 ? clamp((d.x * sx + d.y * sy) / len2, 0, 1) : 0;
  return { x: cap.ax + sx * t, y: cap.ay + sy * t };
}

// The container's own turn from an impulse `dv` (u/s, on the container) at `at`: a rod's
// moment of inertia, so a blow at an end spins it and one at the middle does not.
function kick(tow, cap, at, dvx, dvy) {
  const lx = at.x - tow.x, ly = at.y - tow.y;
  const k2 = (cap.h * cap.h) / 3 + (cap.r * cap.r) / 2;
  tow.spin += (lx * dvy - ly * dvx) / Math.max(1, k2);
}

// One step of the towed cargo: the snake, container by container from the hull back. The world calls it after the hull, the rocks
// and the pirates have moved, while a cargo is in tow and the ship is alive.
export function stepTow(world, dt) {
  const list = world.cargos;
  for (let i = 0; i < list.length; i++) {
    const front = i ? list[i - 1] : null;
    if (stepOne(world, list[i], front, front ? towBody(world, front) : null, dt)) return;    // a black hole took the ship and the snake
    if (!world.ship.alive || world.cargos !== list) return;
  }
  meetEachOther(world, list);
}

// One container on its tether: to the hull's anchor (`front` null) or to the tail of the container before it. True when a black hole
// took it, and the ship with it.
function stepOne(world, tow, front, frontBody, dt) {
  const ship = world.ship;
  const T = CONFIG.cargo.tow;
  const size = towSize(world, tow), body = towBody(world, tow);

  // Docked, it rides in the berth behind the hull: nothing moves it and nothing is hit.
  if (world.docked) { Object.assign(tow, towBehind(world, size, front, frontBody, body)); return false; }

  const m = size.mass;

  // What moves it on its own: gravity, a planet's cushion and a dead edge's current, the
  // same accelerations the hull feels, and its drag.
  const g = world.gravityAt(tow.x, tow.y);
  const o = world.orbitAccel(tow.x, tow.y, tow.vx, tow.vy);
  const b = world.topology.mode === 'plane' ? world.boundaryAccel(tow.x, tow.y, tow.vx, tow.vy) : { ax: 0, ay: 0 };
  tow.vx += (g.x + o.ax + b.ax) * dt;
  tow.vy += (g.y + o.ay + b.ay) * dt;
  const k = Math.max(0, 1 - T.drag * dt);
  tow.vx *= k; tow.vy *= k;
  tow.x += tow.vx * dt;
  tow.y += tow.vy * dt;

  // A tether let out further than it should be is reeled in.
  const rest = front ? restLength(size, body) : restLength(size);
  if (tow.length > rest) tow.length = Math.max(rest, tow.length - T.reel * dt);

  // The tether. It only pulls: shorter than its length it is slack and does nothing. Taut, it
  // stretches (SX, 2026-10-01: «Грузы должны чуть плавнее двигаться в космосе, сейчас ощущение что у
  // них вообще нет веса»): until then it was rigid, and a hull that pulled had its load moving with it
  // within the step. Now the pull grows with the stretch and with how fast the ends part, a spring of
  // `spring` rad/s damped at `damping` of critical, so a load takes a moment to follow, swings on and is
  // caught back: it is felt to have weight. Past `give` of its length it is rigid again, as before, so a
  // load never runs away from the hull; that catch, and a tether snapping taut, are what is heard.
  // Behind another container the front is that one's tail, moving with it, of its own mass; only the hull turns with a pull.
  const at = front ? tailOf(front, frontBody) : anchorOf(ship);
  const d = world.delta(tow.x, tow.y, at.x, at.y);
  const dist = Math.hypot(d.x, d.y);
  // The front end's velocity, and its arm from the hull's pivot (the hull's anchor swings with its turn).
  const rx = front ? 0 : at.x - ship.x, ry = front ? 0 : at.y - ship.y;
  const avx = front ? front.vx : ship.vx - ship.angVel * ry, avy = front ? front.vy : ship.vy + ship.angVel * rx;
  const frontMass = front ? towSize(world, front).mass : SHIP_MASS;
  let taut = false;
  if (dist > tow.length && dist > 1e-6) {
    taut = true;
    const nx = d.x / dist, ny = d.y / dist;
    const inv = 1 / frontMass + 1 / m;
    let apart = (tow.vx - avx) * nx + (tow.vy - avy) * ny;
    const stretch = dist - tow.length;
    const w = T.spring, limit = tow.length * T.give;
    // The spring's share: an impulse on the pair by their masses, and only ever a pull.
    let j = Math.max(0, (w * w * stretch + 2 * T.damping * w * apart) * dt / inv);
    apart -= j * inv;
    // Past its give it is a rigid line again: the parting speed left is taken out at once, with a
    // little snap back, and the stretch beyond the give with it.
    let caught = 0;
    if (stretch > limit && apart > 0) {
      const e = apart > 30 ? T.snap : 0;
      caught = ((1 + e) * apart) / inv;
      j += caught;
    }
    if (j > 0) {
      tow.vx -= (nx * j) / m; tow.vy -= (ny * j) / m;
      const dv = j / frontMass;
      if (front) { front.vx += nx * dv; front.vy += ny * dv; }
      else {
        // A held drift may give the hull back part of what the pull takes along its course (src/drift.js carryPull; none in the game).
        carryPull(world, nx * dv, ny * dv);
        ship.vx += nx * dv; ship.vy += ny * dv;
        // Pulled at the tail, the hull turns: the arm from the pivot to the anchor across the pull.
        const arm = T.anchor || 1;
        ship.angVel += T.yaw * ((rx / arm) * ny - (ry / arm) * nx) * dv;
        world.towPull = Math.max(world.towPull || 0, dv);
      }
    }
    // A hard snap is heard, at most every `snapCue.every` s: the catch at the give, or a slack tether
    // pulled taut by ends parting at `snapCue.speed` u/s or more.
    const snap = caught / frontMass >= T.snapCue.pull || (!tow.taut && apart + j * inv >= T.snapCue.speed);
    if (snap && world.time - world.tetherCueAt >= T.snapCue.every) {
      world.tetherCueAt = world.time;
      world.emit('tetherSnapped', { sectorId: world.sector.id, x: at.x, y: at.y, pull: Math.round(Math.max(caught / frontMass, T.snapCue.pull)) });
    }
    // Back onto the give: only the container moves, so the hull is never shoved into anything by
    // it; the tug above is how the hull feels the pull.
    if (stretch > limit) {
      tow.x -= nx * (stretch - limit);
      tow.y -= ny * (stretch - limit);
    }
  }
  tow.taut = taut;

  // The swing is damped (SX, 2026-10-01, late: «Грузы сейчас слишком активно летают вокруг ... как будто вообще
  // невесомые, крутятся»): the container's speed round the anchor, across the tether, is taken out at `swing` 1/s, as
  // a heavy load hangs back in a trailer's way instead of circling the hull. Only the container is slowed; the hull
  // still feels the pull through the tether above. Along the tether nothing changes.
  if (T.swing && dist > 1e-6) {
    const nx = d.x / dist, ny = d.y / dist;
    const across = (tow.vx - avx) * -ny + (tow.vy - avy) * nx;
    const k = Math.min(1, T.swing * dt);
    tow.vx -= -ny * across * k; tow.vy -= nx * across * k;
  }

  // The container's heading: toward the anchor while it pulls, tumbling on its own while slack.
  // A heavy load never turns faster than `maxSpin` rad/s, pulled round or tumbling (SX, 2026-10-01, late: «крутятся»).
  const top = T.maxSpin ?? Infinity;
  if (taut) {
    const want = Math.atan2(-d.y, -d.x);
    const diff = Math.atan2(Math.sin(want - tow.angle), Math.cos(want - tow.angle));
    const turn = clamp(diff * Math.min(1, T.align * dt), -top * dt, top * dt);
    tow.angle += turn;
    // A step of no time (the lab's scenes call updateCargo(0) to set a cargo in place) turns nothing and keeps the spin it
    // had: turn / 0 was a NaN that spread from the container to the hull through the tether (chat R, 2026-10-04).
    if (dt > 0) tow.spin = turn / dt;
  } else {
    tow.spin = clamp(tow.spin, -top, top);
    tow.angle += tow.spin * dt;
    tow.spin *= Math.max(0, 1 - T.spinDrag * dt);
  }
  if (tow.angle > Math.PI) tow.angle -= TAU;
  if (tow.angle < -Math.PI) tow.angle += TAU;

  return collide(world, tow, size, body);
}

// Two containers of the snake that meet are held apart along the line between their capsules' nearest points, by their masses, and
// give back the tow's `bounce` of their closing speed: neither is hurt (SX, 2026-10-01: «Груз задамажится сам при столкновении не может»).
function meetEachOther(world, list) {
  if (list.length < 2 || world.docked) return;
  const T = CONFIG.cargo.tow;
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) {
    const a = list[i], b = list[k];
    const ba = towBody(world, a), bb = towBody(world, b);
    const ca = capsuleOf(a, ba), cb = capsuleOf(b, bb);
    const near = segmentsNearest(world, ca, cb);
    if (!near) continue;
    const touch = ca.r + cb.r;
    if (near.dist >= touch) continue;
    const ma = towSize(world, a).mass, mb = towSize(world, b).mass;
    // n from a to b.
    const nx = near.dist > 1e-6 ? near.dx / near.dist : Math.cos(a.angle + Math.PI / 2), ny = near.dist > 1e-6 ? near.dy / near.dist : Math.sin(a.angle + Math.PI / 2);
    const depth = touch - near.dist, share = mb / (ma + mb);
    a.x -= nx * depth * share; a.y -= ny * depth * share;
    b.x += nx * depth * (1 - share); b.y += ny * depth * (1 - share);
    const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (closing <= 0) continue;
    const j = ((1 + T.bounce) * closing) / (1 / ma + 1 / mb);
    a.vx -= (nx * j) / ma; a.vy -= (ny * j) / ma;
    b.vx += (nx * j) / mb; b.vy += (ny * j) / mb;
    world.cargoBumped({ x: near.ax + nx * ca.r, y: near.ay + ny * ca.r, speed: closing, what: 'cargo', tow: a });
  }
}

// The nearest points of two capsules' segments (a's at ax, ay), the offset from a's to b's and its length; null for none.
function segmentsNearest(world, a, b) {
  // In a's frame, b's ends through the world's delta (the snake never spans a seam by more than it is long).
  const b1 = world.delta(b.ax, b.ay, a.ax, a.ay), b2 = world.delta(b.bx, b.by, a.ax, a.ay);
  const ux = a.bx - a.ax, uy = a.by - a.ay, vx = b2.x - b1.x, vy = b2.y - b1.y;
  const wx = -b1.x, wy = -b1.y;
  const A = ux * ux + uy * uy, B = ux * vx + uy * vy, C = vx * vx + vy * vy, D = ux * wx + uy * wy, E = vx * wx + vy * wy;
  const den = A * C - B * B;
  let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0;
  let t = C > 1e-9 ? clamp((B * s + E) / C, 0, 1) : 0;
  s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0;
  const px = ux * s, py = uy * s, qx = b1.x + vx * t, qy = b1.y + vy * t;
  const dx = qx - px, dy = qy - py;
  return { ax: a.ax + px, ay: a.ay + py, dx, dy, dist: Math.hypot(dx, dy) };
}

// What a container meets, row by row in this order (the order is kept: one seed is one world): the hull, rocks, planets, stations,
// pirates, droids. A row says
//   what      the name its bump is said with (World.cargoBumped)
//   when      whether its kind is met at all this step: in a jump (src/trick.js) the hull is over its load and meets it not, and the load,
//             lifted after the hull with the tether's delay, passes over rocks, stations, pirates and droids; a planet still sends it off
//   things    what of its kind is there, as a list
//   tries     the places along the capsule a thing is tried at (one, the nearest point, unless the row says)
//   touch     where the capsule `cap` touches a thing: `touchAt(P, nx, ny, push)`, the capsule's point, the normal from the container to
//             the thing and how far the container is put back along it; or null
//   still     the thing does not move (a planet, a station): met at no speed, and it takes none of the blow
//   mass      the thing's mass in hulls (Infinity for one moored)
//   shove     the thing's share of the blow, (dvx, dvy) u/s on it along the normal (nx, ny)
//   struck    what a closing contact does in place of the bump alone; false ends the container's step (the hull wrecked)
// collide runs them in one loop. (The one plane's contacts, src/groundPlane.js, are another pass and no row of this table.)
const AT = { P: null, nx: 0, ny: 0, push: 0 };              // a touch, written by a row and read at once
function touchAt(P, nx, ny, push) { AT.P = P; AT.nx = nx; AT.ny = ny; AT.push = push; return AT; }
const NONE = Object.freeze([]), ONCE = Object.freeze([0]), ENDS_AND_MIDDLE = Object.freeze([0, 0.5, 1]);
const HULL = [null];                                        // the hull's row's list of one, kept
const onGround = (world, lifted) => !lifted;
const shoved = (thing, dvx, dvy) => { thing.vx += dvx; thing.vy += dvy; };
const MEETS = Object.freeze([
  // The hull. Its tail reaches further back than its collider (the drawing is longer than the
  // circle the rocks meet), so its own load meets it at `shipReach`, and as much further out as the look worn adds to the body
  // (Ship.bodyExtra, src/chassis.js LOOK_BODIES: 0 for SX's ship and every hull without a look of its own).
  { what: 'ship', tries: ONCE,
    when: (world, lifted) => world.ship.alive && !lifted && world.ship.airborne !== true,
    things: (world) => { HULL[0] = world.ship; return HULL; },
    touch(world, tow, cap, ship) {
      const P = nearestOn(world, cap, ship.x, ship.y);
      const d = world.delta(ship.x, ship.y, P.x, P.y);
      const dist = Math.hypot(d.x, d.y), touch = cap.r + CONFIG.cargo.tow.shipReach + ship.bodyExtra;
      if (!(dist < touch)) return null;
      return touchAt(P, dist > 1e-6 ? d.x / dist : Math.cos(tow.angle), dist > 1e-6 ? d.y / dist : Math.sin(tow.angle), touch - dist);
    },
    mass: () => SHIP_MASS, shove: shoved,
    // A heavy blow costs the hull a point or two (CONFIG.cargo.hit.ship).
    struck(world, tow, ship, m, closing, x, y) {
      const H = CONFIG.cargo.hit, blow = m * closing;
      const points = blow >= H.ship[1] ? H.shipPoints[1] : blow >= H.ship[0] ? H.shipPoints[0] : 0;
      if (points) world.damageShip(points, 'cargo', { x, y });
      world.cargoBumped({ x, y, speed: closing, what: 'ship', tow });
      return ship.alive;
    } },
  // Rocks: a moored one does not move, a free one is shoved by its mass (its area against the hull's).
  { what: 'rock', tries: ONCE, when: onGround,
    things: (world) => world.asteroids,
    touch(world, tow, cap, a) {
      const P = nearestOn(world, cap, a.x, a.y);
      const d = world.delta(P.x, P.y, a.x, a.y);
      const dist = Math.hypot(d.x, d.y);
      if (dist > a.radius + cap.r) return null;
      const touch = a.radiusAt(Math.atan2(d.y, d.x) - a.angle) + cap.r;
      if (dist >= touch) return null;
      // n from the container to the rock.
      return touchAt(P, dist > 1e-6 ? -d.x / dist : 1, dist > 1e-6 ? -d.y / dist : 0, touch - dist);
    },
    mass: (a) => (a.moored ? Infinity : (a.radius / CONFIG.cargo.tow.rockUnit) ** 2), shove: shoved },
  // Planets' surfaces: held out, and bounced off.
  { what: 'planet', tries: ONCE, still: true,
    when: () => true,
    things: (world) => world.planets,
    touch(world, tow, cap, p) {
      const P = nearestOn(world, cap, p.x, p.y);
      const d = world.delta(P.x, P.y, p.x, p.y);
      const dist = Math.hypot(d.x, d.y), touch = p.radius * 0.97 + cap.r;
      if (dist >= touch) return null;
      return touchAt(P, dist > 1e-6 ? -d.x / dist : 1, dist > 1e-6 ? -d.y / dist : 0, touch - dist);
    },
    mass: () => Infinity },
  // Stations' bodies (CONFIG.station.bodies, solid since 2026-10-01): held out and bounced off, as from a
  // planet. The berth the ship has just left lets the container through with it. The capsule is tried at its
  // two ends and its middle.
  { what: 'station', tries: ENDS_AND_MIDDLE, still: true, when: onGround,
    things: (world) => world.stations,
    touch(world, tow, cap, st, k) {
      if (st.id === world.leavingStation) return null;
      const P = { x: cap.ax + (cap.bx - cap.ax) * k, y: cap.ay + (cap.by - cap.ay) * k };
      const c = st.contact(P.x, P.y, cap.r, world.delta.bind(world));
      // n from the container into the station.
      return c ? touchAt(P, -c.nx, -c.ny, c.depth) : null;
    },
    mass: () => Infinity },
  // Pirates: knocked away by their mass, and hurt by the blow (CONFIG.cargo.hit.pirate).
  { what: 'pirate', tries: ONCE, when: onGround,
    things: (world) => [...world.pirates],
    touch(world, tow, cap, p) {
      if (!world.pirates.includes(p)) return null;
      const P = nearestOn(world, cap, p.x, p.y);
      const d = world.delta(p.x, p.y, P.x, P.y);
      const dist = Math.hypot(d.x, d.y), touch = cap.r + p.radius;
      if (dist >= touch) return null;
      const nx = dist > 1e-6 ? d.x / dist : 1, ny = dist > 1e-6 ? d.y / dist : 0;
      // The pirate is moved out of the container rather than the other way round: it is the
      // lighter thing in the way of a load.
      p.x += nx * (touch - dist); p.y += ny * (touch - dist);
      return touchAt(P, nx, ny, 0);
    },
    mass: () => CONFIG.cargo.hit.pirate.mass, shove: shoved,
    struck(world, tow, p, m, closing, x, y, nx, ny) {
      const H = CONFIG.cargo.hit;
      if ((p.cargoGrace || 0) > 0) return true;
      p.cargoGrace = H.pirate.grace;
      world.cargoBumped({ x, y, speed: closing, what: 'pirate', tow });
      if (closing < H.pirate.speed) return true;
      const amount = clamp(Math.round((m * closing) / H.pirate.per), 1, H.pirate.max);
      world.hurtPirate(p, 'cargo', { amount, x, y, aim: Math.atan2(-ny, -nx) });
      return true;
    } },
  // Droids (src/droids.js): shoved, never hurt.
  { what: 'droid', tries: ONCE, when: onGround,
    things: (world) => world.droids || NONE,
    touch(world, tow, cap, dr) {
      const P = nearestOn(world, cap, dr.x, dr.y);
      const d = world.delta(dr.x, dr.y, P.x, P.y);
      const dist = Math.hypot(d.x, d.y), touch = cap.r + CONFIG.droids.radius;
      if (dist >= touch) return null;
      return touchAt(P, dist > 1e-6 ? d.x / dist : 1, dist > 1e-6 ? d.y / dist : 0, touch - dist);
    },
    mass: () => CONFIG.droids.mass,
    shove: (dr, dvx, dvy, nx, ny) => { dr.vx += dvx; dr.vy += dvy; dr.spin += (dvx * ny - dvy * nx) * 0.02; } },
]);

// What the container meets, in the table's order (MEETS), then a hole. True when a black hole took it, and the ship with it.
function collide(world, tow, size, body) {
  const T = CONFIG.cargo.tow;
  const ship = world.ship;
  const m = size.mass;
  let cap = capsuleOf(tow, body);
  const lifted = world.stunts ? cargoLifted(world) : false;

  // Two bodies apart along n (from the container to the other, `thing` of the row `row`), the other of mass `other`
  // (Infinity for a thing that does not move). Returns the closing speed it had.
  const meet = (P, nx, ny, vx, vy, other, push, row, thing) => {
    const closing = (tow.vx - vx) * nx + (tow.vy - vy) * ny;
    tow.x -= nx * push; tow.y -= ny * push;
    if (closing <= 0) return 0;
    const inv = 1 / m + (Number.isFinite(other) ? 1 / other : 0);
    const j = ((1 + T.bounce) * closing) / inv;
    const dvx = (-nx * j) / m, dvy = (-ny * j) / m;
    tow.vx += dvx; tow.vy += dvy;
    kick(tow, cap, P, dvx, dvy);
    if (row.shove && Number.isFinite(other)) row.shove(thing, (nx * j) / other, (ny * j) / other, nx, ny);
    cap = capsuleOf(tow, body);
    return closing;
  };

  for (const row of MEETS) {
    if (!row.when(world, lifted)) continue;
    for (const thing of row.things(world)) {
      for (const k of row.tries) {
        const at = row.touch(world, tow, cap, thing, k);
        if (!at) continue;
        const P = at.P, nx = at.nx, ny = at.ny;
        const closing = meet(P, nx, ny, row.still ? 0 : thing.vx, row.still ? 0 : thing.vy, row.mass(thing), at.push, row, thing);
        if (!(closing > 0)) continue;
        // Where the two touched: the capsule's point, its cap's radius out along the normal.
        const x = P.x + nx * cap.r, y = P.y + ny * cap.r;
        if (!row.struck) world.cargoBumped({ x, y, speed: closing, what: row.what, tow });
        else if (row.struck(world, tow, thing, m, closing, x, y, nx, ny) === false) return false;
      }
    }
  }

  // A black hole takes the container, and the ship with it.
  if (ship.alive && ship.holeGrace <= 0) {
    for (const h of world.holes) {
      const d = world.delta(tow.x, tow.y, h.x, h.y);
      if (Math.hypot(d.x, d.y) < h.horizon) { world.transitHole(h); return true; }
    }
  }
  return false;
}
