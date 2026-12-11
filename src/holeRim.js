// A black hole's rim and its way out (SX, 2026-12-10: «сделай их упругими на входе как облака по краям розовые, но все равно можно
// пробиться, а на выходе наоборот отталкивай как от бортика»).
//
// The way in: every hole wears a rim, the cloud islands' rope (src/islands.js, the edge's spring as stiff as an island's) round it, its
// front at `rim.front` of the disc, where the drawn cloud begins to thicken. A hull coming in is thrown back out as an island throws it,
// but there is no backstop: a hull `rim.give` u past the front has torn through, the rim holds nothing deeper, and the hole's pull takes
// it in. So a drift the pull brings in bounces off (or lies on the rim, the pull holding it there, until the engine takes it away), and
// a run at it breaks through.
//
// The way out: the hull comes up out of the dark inside the exit's cloud (`exit.from` horizons from its middle), on the heading it fell
// in with and at the speed it had, and until it is past `exit.to` of the disc that hole neither pulls it nor holds it by its rim: it
// pushes it out instead, a spring from the middle to there, as a rail throws a ball back. The spring is as stiff as a hull at rest
// needs to leave the rim `ejectMargin` times faster than the hole could hold it there; a hull coming out fast leaves faster still.
//
// The ship alone: the pirates still die in a hole and the cargo still takes the ship through (src/encounters.js, src/tow.js).
// State on the ship: `holeOut`, the hole it is being thrown out of, or null (src/ship.js).
import { CONFIG } from './config.js';
import { ISLANDS } from './islands.js';

// The rim's front of `h` (u from its middle) and how deep a hull goes before it tears through.
export const rimFront = (h) => h.disc * CONFIG.blackHole.rim.front;
// The same depth for every hole, so a run that breaks into one breaks into any: its spring is the same, and a bigger hole's stronger
// pull is felt mostly deeper in.
export const rimGive = (h) => Math.min(CONFIG.blackHole.rim.give, (rimFront(h) - h.horizon) * 0.8);

// Where the way out of `h` starts and ends (u from its middle), and its spring (1/s^2).
export const exitFrom = (h) => h.horizon * CONFIG.blackHole.exit.from;
export const exitTo = (h) => h.disc * CONFIG.blackHole.exit.to;
export function exitSpring(h) {
  const to = exitTo(h), run = to - exitFrom(h), leave = CONFIG.blackHole.ejectMargin * Math.sqrt((2 * h.mass) / to);
  return (leave * leave) / (run * run);
}
// The speed a hull starting out of `h` at `speed` has at the end of its way out, its own engine aside: the spring's work on top.
export function exitSpeed(h, speed) {
  const run = exitTo(h) - exitFrom(h);
  return Math.sqrt(speed * speed + exitSpring(h) * run * run);
}

// The rims of this sector's holes on the ship, into its speed (before it integrates, like gravity). Returns how deep it is in the one it
// is deepest in, 0 outside every one, and whether it is on its way back out, in `RIM.back`.
export const RIM = { back: false };
export function stepHoleRims(world, dt) {
  RIM.back = false;
  const ship = world.ship, topo = world.topology, stiff = ISLANDS.rope * ISLANDS.rope;
  let deepest = 0;
  for (const h of world.holes) {
    if (h === ship.holeOut) continue;
    const dx = topo.dx(h.x, ship.x), dy = topo.dy(h.y, ship.y), r = Math.hypot(dx, dy);
    const depth = rimFront(h) - r;
    if (depth <= 0 || depth >= rimGive(h) || r < 1e-6) continue;
    const ux = dx / r, uy = dy / r;                    // the way in
    const into = ship.vx * ux + ship.vy * uy;           // positive while heading in
    const a = world.constructor.ropeAccel(depth * stiff, into);
    ship.vx += a * ux * dt; ship.vy += a * uy * dt;
    if (depth > deepest) { deepest = depth; RIM.back = ship.vx * ux + ship.vy * uy < 0; }
  }
  return deepest;
}

// The way out on the ship, after gravity: the exit hole's pull taken off again and its spring put on, until the hull is past the end
// of the way out, or the hole is gone (another sector), or the ship is.
export function stepHoleExit(world, dt) {
  const ship = world.ship, h = ship.holeOut;
  if (!h) return;
  if (!ship.alive || !world.holes.includes(h)) { ship.holeOut = null; return; }
  const topo = world.topology, dx = topo.dx(ship.x, h.x), dy = topo.dy(ship.y, h.y), r = Math.hypot(dx, dy), to = exitTo(h);
  if (r >= to) { ship.holeOut = null; return; }
  const ux = r > 1e-6 ? dx / r : Math.cos(ship.angle), uy = r > 1e-6 ? dy / r : Math.sin(ship.angle);   // the way out
  const G = CONFIG.gravity, soft = G.softening;
  const pull = Math.min(h.mass / Math.max(r * r, soft * soft), G.maxAccel);
  const push = pull + exitSpring(h) * (to - r);
  ship.vx += ux * push * dt; ship.vy += uy * push * dt;
}
