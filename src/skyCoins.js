// The sky coins (SX, 2026-12-02: «Давай попробуем придумать какую-то цель для прыжков, да, чтобы мотивировать игрока прыгать ... Надо как-то
// обозначить высоту. Да, что предметы на высоте»; his H1 SHADOW of sheet 767, 2026-12-03, with «Давай монетки но редкие»;
// labs/graphics/sketches/jump-goals.html): now and then a sector holds one arc of loose coins standing high, laid as a jump at
// CONFIG.skyCoins.speed would pass through them, each as high as that jump is where it stands. A hull takes one only up in a jump and at
// least about as high as the coin (src/trick.js `ship.air`); on the ground it passes under them. Each coin's shadow lies on the ground beside
// it, as far off as it stands high, and the coin is drawn grown by its height as the hull is (src/trick.js LIFT): the things' shadow, the hull
// keeps none (SX, 2026-10-04: «Тень не нужна»).
//
// Rare: rolled at each entry into a sector (World.spawnField, a seam crossed), with CONFIG.skyCoins.chance, from the world's `skyCoins`
// stream, once the pilot has made a first delivery, never in the hidden sector, and only where the rocks are laid (a check's quiet world has
// none). Never saved, as the rocks are not: a sector entered again rolls again. A coin is the loose coin (sprites/credit.json), paid as one
// (Ledger.collectDrop) and said as one (`pickupClaimed`, `sky`).
import { CONFIG } from './config.js';
import { FLIGHT } from './flightConfig.js';
import { hangOf, heightAt, LIFT } from './trick.js';
import { TAU, hypot2 } from './util.js';
import { drawSprite } from './sprites.js';
import { ROLES } from './roles.js';

const K = () => CONFIG.skyCoins;

// The arc of a jump at `speed` taken at (x, y) toward `angle`: the coins over the part of it at least `low` high, from `from` of the hang to
// `to` of the fall (the hang held to its end, the jump J2's), each `below` of the jump's height there, at most `top`.
export function skyArc(world, x, y, angle, speed = K().speed) {
  const S = K(), J = FLIGHT.trick.presets.J2, M = FLIGHT.trick.motion, hang = hangOf(J, speed);
  const ux = Math.cos(angle), uy = Math.sin(angle), t0 = S.from * hang, t1 = hang + S.to * M.fall, out = [];
  for (let i = 0; i < S.count; i++) {
    const t = t0 + ((t1 - t0) * i) / (S.count - 1), h = Math.min(S.top, heightAt(t, hang) * S.below);
    if (h < S.low) continue;
    out.push({ id: `sky-${++world.skyCoinSerial}`, x: x + ux * speed * t, y: y + uy * speed * t, h, value: S.value, phase: i / S.count });
  }
  return out;
}

// A sector entered: its arc, if the roll gives one and a clear place is found (the whole arc `clear` u off every planet's, hole's and
// station's body, `edge` of the sector in from its sides).
export function laySkyCoins(world, sector = world.sector) {
  world.skyCoins = [];
  if (!world.autoRocks || sector.hidden || world.ledger.completed.size === 0) return;
  const S = K(), rng = world.rng('skyCoins');
  if (rng() >= S.chance) return;
  const J = FLIGHT.trick.presets.J2, M = FLIGHT.trick.motion, run = (hangOf(J, S.speed) + M.fall) * S.speed;
  const inside = (x, y) => x > S.edge * world.width && x < (1 - S.edge) * world.width && y > S.edge * world.height && y < (1 - S.edge) * world.height;
  for (let tries = 0; tries < S.tries; tries++) {
    const x = (S.edge + rng() * (1 - 2 * S.edge)) * world.width, y = (S.edge + rng() * (1 - 2 * S.edge)) * world.height, a = rng() * TAU;
    let clear = true;
    for (let k = 0; k <= 8 && clear; k++) {
      const px = x + Math.cos(a) * run * (k / 8), py = y + Math.sin(a) * run * (k / 8);
      clear = inside(px, py) && world.clearance(px, py, S.clear);
    }
    if (!clear) continue;
    world.skyCoins = skyArc(world, x, y, a);
    return;
  }
}

// What a hull up in a jump takes this step: a coin within the reach a loose coin is taken in, and no higher than the hull is (less `slack`).
export function takeSkyCoins(world) {
  const list = world.skyCoins, ship = world.ship;
  if (!list.length || !ship.alive || !ship.airborne) return;
  const reach = CONFIG.pickup.collectRadius + ship.radius, topo = world.topology, slack = K().slack;
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    if (ship.air < c.h - slack || hypot2(topo.dx(ship.x, c.x), topo.dy(ship.y, c.y)) > reach) continue;
    list.splice(i, 1);
    const res = world.ledger.collectDrop(c.value);
    if (!res.ok) continue;
    world.emit('pickupClaimed', { pickupId: c.id, reward: res.reward, credits: res.credits, x: c.x, y: c.y, sectorId: world.sector.id, drop: true, sky: true });
  }
}

// The coins as drawn (src/worldDraw.js, over the field and under the hull): each its shadow, a small clump of the rocks' half shade on the
// ground `shadow` u off it for each step of height (down and to the right, as the light falls), and the coin grown by its height.
const CLUMP = Object.freeze([[-4, 0], [4, 0], [0, 5]]);
export function drawSkyCoins(world, r, t, art) {
  const list = world.skyCoins;
  if (!list.length) return;
  const S = K(), sh = S.shadow, scale = CONFIG.asteroid.drops.coinScale;
  for (const c of list) {
    const s = world.project(r, c.x, c.y);
    if (!r.onScreen(s.x, s.y, sh.x + sh.y)) continue;
    const gx = s.x + sh.x * c.h, gy = s.y + sh.y * c.h;
    for (const [ox, oy] of CLUMP) r.glyph('▒', gx + ox, gy + oy, ROLES.material, sh.alpha, 0.9);
    const grow = 1 + LIFT.grow * c.h;
    if (art) drawSprite(r, art, t + c.phase, s.x, s.y, { scale: scale * grow });
    else r.glyph('¤', s.x, s.y, CONFIG.pickup.sparkColor, 1, 1.2 * grow);
  }
}
