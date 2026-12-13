// FL3 PULSE (the lab's `?pulse=1|off|2`, labs/graphics/feel-switches.js; reports/2026-12-12-feel-page.md; level 1 the game's since 2026-12-13): a
// drawn sign for the engine's start, a shot and a blow. The page's alone: the world is asked nothing and steps as it did, and no sound
// is made (SX, 2026-12-12: «ощущается все по звуку нормально»). Each effect's numbers stand with their kin:
//
//   level 1   E1  the ignition's flash: the flame at a larger share for the first moment of a thrust begun from nothing
//                 (labs/graphics/ship-motion.js MOTION.ignite)
//             E4  the muzzle's flash: the bolt's own glyph at the muzzle, turned to the nose as the bolts are, for two frames at each
//                 of the pilot's shots (MUZZLE below; drawn with the bolts, src/worldDraw.js)
//   level 2   with them:
//             E3  the console nudged as that thrust begins, E6 at each shot (labs/graphics/stunt-fx.js NUDGE, into the console's springs)
//             E5  the camera's recoil at a shot, E8 its kick along a blow that knocked the ship, by the hull's points lost
//                 (labs/graphics/ship-kick.js KICK.recoil, KICK.blow)
//             E9  one last puff of the drift's smoke where the way out ends (stunt-fx.js, the trail's own puff)
//             E11 the drive's puffs reaching a fifth farther at the top (ship-motion.js MOTION.top)
//
// Reduced motion: what moves the camera and the console (E3, E5, E6, E8) is silent; the flashes, the puff and the exhaust stay.
// Nothing is made in a frame: the state below is kept, the world's events are read in place.
//
// The shot with weight (the flight's feel, round 2: the lab's `?shots=on`, labs/graphics/feel-switches.js;
// reports/2026-12-13-feel-expressive/direction.md, section 3) is this file's too, as `heavy`: whatever the level, the muzzle's flash
// stands at MUZZLE_HEAVY, the camera's recoil is KICK.recoilHeavy and the console is nudged at each of the pilot's bolts. Round 1's
// flash and recoil were the ones SX did not notice (2026-12-13: «незаметно как-то изменения прошли»).
import { CONFIG } from '../../src/config.js';
import { ROLES } from '../../src/roles.js';
import { NUDGE } from './stunt-fx.js';
import { recoilKick, blowKick, KICK } from './ship-kick.js';

// E4: the frames the flash stands, its size against a bolt's glyph, and its ink. The glyph is the bolt's own (CONFIG.bullet.glyph),
// turned to the nose by the bolts' own call: the flash reads as the bolt's birth (the physics director's ruling P1,
// reports/2026-12-12-physics-direction/consult-1.md; an upright stroke by the nose's eighth lay up to 22.5 degrees off the bolt).
export const MUZZLE = Object.freeze({ frames: 2, size: 1.4, ink: ROLES.highlight });
// The same flash under the shot with weight: a frame longer, larger.
export const MUZZLE_HEAVY = Object.freeze({ frames: 3, size: 2, ink: ROLES.highlight });

export const PULSE_LEVELS = Object.freeze({ off: 0, 1: 1, 2: 2 });
// `level`: 0 today's picture, 1 or 2 (above). `heavy`: the shot with weight (above). `flash`: the frames the muzzle's flash still
// stands; `reach`: the muzzle from the ship's middle, u, as the last shot left it; `ignitions`: the thrusts begun from nothing the page
// has answered (the art counts them); `vx`, `vy`: the ship's way before the frame's steps (a blow's kick goes the way the ship was knocked).
export function createPulse(level = 0) {
  return { level, heavy: false, flash: 0, reach: 0, ignitions: 0, vx: 0, vy: 0 };
}

// Before the frame's steps: the ship's way as it is.
export function notePulse(pulse, ship) {
  pulse.vx = ship.vx; pulse.vy = ship.vy;
}

// After the frame's steps, before the kick's own step and before the notices take the world's events: what this frame's shots, blow
// and ignition do. `kick` the camera's (ship-kick.js), `panel` the console's springs (stunt-fx.js), `ignitions` the thrusts begun
// from nothing as the ship's art has counted them (labs/graphics/world-art.js, a frame behind: it counts as it draws), `still`
// reduced motion, `told` whether the knock has thrown the camera for this frame's blow already (labs/graphics/impact.js: E8 then
// stands down, one kick a blow).
export function stepPulse(pulse, world, kick, panel, ignitions = 0, still = false, told = false) {
  if (!pulse.level && !pulse.heavy) return;
  const ship = world.ship, moves = pulse.level >= 2 && !still;
  let shots = 0, lost = 0;
  const events = world.events;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.type === 'shotFired' && e.owner === 'pilot') shots++;
    else if (e.type === 'shipDamaged') lost += e.amount;
  }
  if (pulse.flash > 0) pulse.flash--;
  if (shots > 0) {
    pulse.flash = (pulse.heavy ? MUZZLE_HEAVY : MUZZLE).frames;
    pulse.reach = ship.params().muzzleOffset;
    if (pulse.heavy ? !still : moves) { recoilKick(kick, ship.angle, shots, pulse.heavy ? KICK.recoilHeavy : KICK.recoil); panel.vy += NUDGE.shot * shots; }
  }
  // (A blow that wrecks has the wreck's own picture; one that did not knock the ship, a shot, has no way to throw it: the world's
  // event names no side, KICK.blow.least.)
  if (lost > 0 && moves && ship.alive && !told) blowKick(kick, ship.vx - pulse.vx, ship.vy - pulse.vy, lost);
  if (ignitions !== pulse.ignitions) {
    // (A burn the garage or a dock flies for the pilot, src/home.js and src/docking.js, is not his press: the flame flashes, the console is still.)
    if (ignitions > pulse.ignitions && moves && !world.home && !world.berth) panel.vy += NUDGE.thrust;
    pulse.ignitions = ignitions;
  }
}

// E4, drawn with the bolts on the world's layer `r` (src/worldDraw.js, lent as `world.muzzleFlash`): the bolt's glyph at the muzzle,
// along the nose, while the flash stands.
export function drawMuzzle(pulse, world, r) {
  const ship = world.ship;
  if (pulse.flash <= 0 || !ship.alive) return;
  const a = ship.angle, M = pulse.heavy ? MUZZLE_HEAVY : MUZZLE;
  r.glyphRot(CONFIG.bullet.glyph, world.projectX(r, ship.x + Math.cos(a) * pulse.reach), world.projectY(r, ship.y + Math.sin(a) * pulse.reach), a, M.ink, 1, M.size);
}
