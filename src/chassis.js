// Trusted physical profiles.
//
// Everything here is in world units and seconds, and nothing in it is derived
// from artwork, font metrics or visual scale. A drawing decides how a ship
// looks; a chassis decides how it moves, how large its body is and how far its
// weapon reaches. An imported model file cannot reach these numbers.
//
// This is the file to edit when flight feel needs tuning. It is deliberately
// separate from CONFIG.render, which holds presentation settings that must
// never affect play.
//
// Every top speed is two thirds of what it was until 2026-10-04 (SX, after flying the world twice as wide: «в космосе скорость
// слишком большая ... тысяча максимальная наверное ... баланс скорости и времени, которое ты летишь, до квеста мне нравится»; chat
// W2): the standard 1,500 -> 1,000 u/s and every other hull in proportion, so each keeps its place among them. Pushes, turns, drag
// and the brake are as they were (the pulls of planets and holes are measured against the push), so a hull reaches its lower top
// sooner. The world is smaller to match (src/worldScale.js, WORLD_SCALE 2 -> 1.5): the start's routes take the seconds they took.
//
// Then every top 0.85 of that (SX, 2026-10-05, after flying it: «скорость полета слишком высокая некомфортно»): the standard
// 1,000 -> 850 u/s, every other hull in proportion, the push, turn, drag and brake as they were, and the world as it is: the start's
// ten routes flown flat out take 72.4 s where they took 64.5 (the push to the top is as quick, so a short route loses less than
// 1/0.85), and the delivery's par and the timed runs' clocks go as the tops do (src/economyConfig.js parPace, CONFIG.quests.special),
// so their bonus is no harsher.
//
// Then 0.8 of the W2 tops (SX, 2026-10-05, after comparing them on `?top=`: «скорость можно смело делать 800»): the standard 850 -> 800
// u/s, every other hull 0.8 of its W2 top to 5 u/s (COURIER 880, HAULER 720, the six reference ships 665-1,015, SCOOTY JR. 585), the
// rest as above: the pars, the timed runs, the pirates' tops and the planets' cushion at 0.8 too. The start's routes take about 5 %
// longer than at 850 (the push to the top is as quick).
//
// Then 0.9 of the W2 tops (SX, 2026-10-06: «Скорость у корабля надо делать 900 все-таки», and «только космос не увеличивай»): the
// standard 800 -> 900 u/s, every other hull 0.9 of its W2 top to 5 u/s (COURIER 990, HAULER 810, the six reference ships 745-1,145,
// SCOOTY JR. 655), the danger thrust floor 0.22 x 0.9; the pars, the timed runs and the pirates' tops at 0.9 too. The world as it is:
// the sector, the places, the gaps and the edges untouched (no save step).
//
// Then 0.999 of the W2 tops (SX, the same day, after flying 900: «в целом на 900 корабль все еще медленный сейчас, наверное, надо
// тысячу делать. Или 999 давай делать ... корабль поощущается медленно»): the standard 900 -> 999 u/s (three figures on the gauge),
// every other hull 0.999 of its W2 top to 5 u/s, which is its W2 top (COURIER 1,100, HAULER 900, the six reference ships 830-1,270,
// SCOOTY JR. 730), the danger thrust floor 0.22 x 0.999; the pars, the timed runs and the pirates' tops at 0.999 too. The world as it
// is (no save step).
//
// Then 1.2 of the W2 tops (SX, 2026-12-02: «Давай поставим изначальную максимальную скорость на 1200, а с кофе 1500 будет»): the standard
// 999 -> 1,200 u/s, every other hull 1.2 of its W2 top to 5 u/s (COURIER 1,320, HAULER 1,080, the seven reference ships 995-1,525, SCOOTY
// JR. 875), the danger thrust floor 0.22 x 1.2; the pars, the timed runs, the pirates' tops and the planets' cushion with them; a cup of
// coffee 1,500 (CONFIG.coffee.top). The reverse top stays SX's 600 u/s (`reverseShare` 600 / 1,200: every hull's reverse top as it was).
// The world as it is (no save step).

import { smoothstep } from './util.js';

export const CHASSIS = {
  standard: {
    id: 'standard',
    label: 'STANDARD',

    // Flight
    thrust: 780,           // world units / s^2, at full spool, below the danger taper
    retro: 650,            // 520 until SX, 2026-10-08 («думаю в целом кораблю стоит тормозить чуть резче», «Я про тормоз когда типо задним
                           // ходом тормозишь»): every hull's retro a quarter up
    turnRate: 3.4,        // rad / s at full deflection
    turnAccel: 16,        // how quickly the turn rate is reached, 1/s; how quickly it is let go is LAB.turnStop's, below (the same today)
    drag: 0.16,           // per second
    damperDrag: 2.6,      // per second, while the brake (SPACE) is held
    maxSpeed: 1200,        // 1,500 until 2026-10-04, 1,000 and then 850 until 2026-10-05, 800 and then 900 until 2026-10-06, 999 until 2026-12-02 (above)
    // Backward the retro pushes no faster than this share of the top (Ship.step): 600 u/s for the standard, every other hull in
    // proportion (SX, 2026-10-17: «Корабль задом наперед не должен летать с такой же скоростью, как и вперед ... максимальная скорость задом
    // должна быть типа 600»). 600 / 999 until the top went to 1,200 (2026-12-02): SX's 600 kept, so every hull's reverse top is as it was.
    reverseShare: 600 / 1200,

    // Engine spool. SX, 2026-09-26: acceleration read as "too sharp", so
    // forward thrust stopped being all-or-nothing. SX, 2026-09-29: the spool
    // read as "слишком плавным ... где-то между", and the THR/RET gauge should
    // rise with how long the key is held. So thrust sits between the old 1150
    // and the 540 of 09-26, and the spool climbs slowly enough to be seen.
    // The instant W is pressed, spool snaps to `spoolFloor` (a tap is never
    // dead), then climbs at a constant rate of 1/spoolUpTime while held,
    // reaching 1 in (1 - spoolFloor) * spoolUpTime seconds from the floor
    // (0.8 s here); spoolUpTime is the hypothetical 0-to-1 time the rate is
    // defined against. Released, it falls at 1/spoolDownTime and reaches 0
    // in exactly spoolDownTime, the way a turbine spools down quicker than it
    // spools up. Retro (S) spools the same way from the same floor, only
    // quicker (full in 0.4 s), so RET rises with the hold too; the brake on
    // SPACE (the dampers) never spools. See Ship.step().
    spoolFloor: 0.6,
    spoolUpTime: 2,        // seconds; climb rate is 1/spoolUpTime (see above)
    spoolDownTime: 0.15,   // seconds, spool -> 0 once W is released
    retroSpoolFloor: 0.6,
    retroSpoolUpTime: 1,   // seconds; retro climbs from the floor to 1 in 0.4 s

    // Speed steps (SX, 2026-09-26): SAFE up to the real docking threshold,
    // DANGER across the top two of the speed gauge's segments, CRUISE
    // between. Eight segments since 2026-10-01 (SX: the speed gauge «чуть-чуть
    // уменьшим»), so the top two start at 3/4 of top speed (7/9 with nine). `safeSpeed` anchors to the same real number as
    // CONFIG.station.dockSpeed (SAFE is a speed a station takes the ship at), not an
    // invented one; it was the rocks' bump speed too until the docking went to 200 (SX, 2026-10-03). `dangerFraction` is resolved against whatever maxSpeed is
    // in play (see dangerSpeedOf/speedStep below), so "top two of eight" holds
    // for a chassis with a different maxSpeed. Past dangerSpeed,
    // forward thrust authority tapers from 1 down to
    // `dangerThrustFloor` at maxSpeed: entering red costs a deliberate extra
    // push, and holding it to true top speed takes seconds more. On a straight
    // ramp until 2026-10-07, on an ease-out since (quick as the red begins,
    // slow into the floor: the push's curve below has why).
    safeSpeed: 200,
    dangerFraction: 6 / 8,
    // 0.35 until the tops went to two thirds (2026-10-04): with the same push the last stretch to a top of 1,000 took 0.72 s; at
    // 0.22 it takes 1.1 s again (1.57 to 1,500), and the push at the top (172 u/s^2) still beats the drag there (160).
    // In proportion to the top since (2026-10-05): 0.22 x 0.85 = 0.187 at the top 850, 0.22 x 0.8 = 0.176 at 800, 0.22 x 0.9 = 0.198
    // at 900 and 0.22 x 0.999 at 999 (2026-10-06), and 0.22 x 1.2 at 1,200 (2026-12-02), so the push at the top (206) beats the drag
    // there (192) by the same 7 %; the last stretch from red is 300 u/s (250 at 999 and 1,000, 225 at 900, 200 at 800, 212 at 850).
    dangerThrustFloor: 0.264,

    // Weapon
    fireInterval: 0.13,   // seconds between shots
    muzzleSpeed: 900,     // world units / s, added to the ship's velocity
    muzzleOffset: 72,     // world units forward of the pivot

    // Body
    colliderRadius: 44,   // world units

    // After touching a planet's orbit the hull answers weakly: these shares
    // of turn and thrust authority are left at full jolt, easing back to 1.
    joltTurnGrip: 0.5,
    joltThrustGrip: 0.8,

    // Hull points and tank: the standard's are CONFIG.hull.max and
    // CONFIG.fuel.tank; a chassis of its own kind names its own (World.hullMax,
    // World.fuelTank). `burn` scales CONFIG.fuel's burn rates.
    burn: 1,

    // What the hull can do besides flying (F1d, SX 2026-10-04): drift (src/drift.js, the brake in a turn), fire (Ship.wantsToFire)
    // and jump (src/trick.js). Each reader asks this one place; the controls list says only what the flown hull can
    // (src/controls.js helpColumns).
    can: Object.freeze({ drift: true, fire: true, jump: true }),
  },
};

// Ships to buy (E4; SX, 2026-09-29: «покупные корабли с характеристиками»,
// looks COURIER B and HAULER B). The numbers are the proposal on the sheet
// (labs/graphics/sketches/ships.html) until SX flies them: each moves one way
// from the standard by about a tenth to a fifth, so none is simply better. The
// drawings (ships/courier.json, ships/hauler.json) decide nothing here. Only
// what differs from the standard is written; the spool, the speed steps, the
// weapon and the brake (SX likes it as it is) are the standard's.
CHASSIS.courier = {
  ...CHASSIS.standard,
  id: 'courier',
  label: 'COURIER',
  thrust: 860,           // a tenth more push
  retro: 700,
  turnRate: 4.1,         // a fifth quicker to turn
  turnAccel: 20,
  maxSpeed: 1320,        // a tenth faster; red from 990 (dangerFraction)
  colliderRadius: 40,    // light and narrow
  hull: 80,              // a fifth less hull (6 of 8 until the hull went to 10, 2026-10-01; 8 of 10 until 100),
  tank: 80,              // a fifth less tank,
  burn: 1.2,             // and it burns a fifth more
};

CHASSIS.hauler = {
  ...CHASSIS.standard,
  id: 'hauler',
  label: 'HAULER',
  thrust: 700,           // a tenth less push
  retro: 590,
  turnRate: 2.7,         // a fifth slower to turn
  turnAccel: 12,
  maxSpeed: 1080,        // a tenth slower; red from 810
  colliderRadius: 50,    // broad
  hull: 150,             // half as much hull again (12 of 8 until 2026-10-01; 15 of 10 until the hull went to 100),
  tank: 160,             // most of twice the tank,
  burn: 0.85,            // burning 15 % less: nearly three times the range
};

// The six reference ships the pilot flies in their rare quests (src/specials.js; SX, 2026-10-02: «И у каждого из этого
// корабля есть свои плюсы»). Each moves one way from the standard by a good deal more than the hangar's ships do, and
// none is simply better: they are borrowed for a quest, not kept. `gun` is what a shot costs a pirate (the standard's is
// one hit point, CONFIG.pirates.hurt.shot), `tank` and `burn` are kept easy so a quest is never a fuel puzzle, and no ship has more
// hull than the HAULER's 150 (the HULL bar is a segment to ten points and the cockpit's screen holds fifteen). Only what
// differs from the standard is written.
//   DELOREAN         fast: a tenth over the top speed of the COURIER and quick to push, light and fragile
//   SWORDFISH II     a fighter: quick to turn, and a gun that fires twice as often and hits twice as hard
//   PLANET EXPRESS   slow and strong: a broad hull with the most points of any ship, heavy to turn
//   MILLENNIUM FALCON  tough: much hull, a fast gun, a sulky turn
//   SERENITY         fragile: a big drawing and a thin hull (it is going down, besides: src/specialQuests.js)
//   X-WING           agile: the quickest turn there is, a quick gun, a small body
//   MYSTERY MACHINE  small: quick to answer and to turn, slower at the top, a soft hull
CHASSIS['special-delorean'] = {
  ...CHASSIS.standard, id: 'special-delorean', label: 'DELOREAN',
  thrust: 1050, retro: 780, turnRate: 3.6, turnAccel: 18, maxSpeed: 1525, colliderRadius: 36,
  hull: 60, tank: 100, burn: 0.5,
};
CHASSIS['special-swordfish'] = {
  ...CHASSIS.standard, id: 'special-swordfish', label: 'SWORDFISH II',
  thrust: 920, retro: 700, turnRate: 4.4, turnAccel: 22, maxSpeed: 1405, colliderRadius: 46,
  fireInterval: 0.065, muzzleSpeed: 1100, gun: 2, hull: 110, tank: 100, burn: 0.5,
};
CHASSIS['special-express'] = {
  ...CHASSIS.standard, id: 'special-express', label: 'PLANET EXPRESS',
  thrust: 640, retro: 540, turnRate: 2.3, turnAccel: 10, maxSpeed: 995, colliderRadius: 62,
  hull: 150, tank: 160, burn: 0.6,
};
CHASSIS['special-falcon'] = {
  ...CHASSIS.standard, id: 'special-falcon', label: 'MILLENNIUM FALCON',
  thrust: 820, retro: 650, turnRate: 3.0, turnAccel: 13, maxSpeed: 1285, colliderRadius: 58,
  fireInterval: 0.1, gun: 1, hull: 140, tank: 100, burn: 0.5,
};
CHASSIS['special-serenity'] = {
  ...CHASSIS.standard, id: 'special-serenity', label: 'SERENITY',
  thrust: 720, retro: 590, turnRate: 2.6, turnAccel: 12, maxSpeed: 1165, colliderRadius: 56,
  hull: 70, tank: 100, burn: 0.5,
};
CHASSIS['special-xwing'] = {
  ...CHASSIS.standard, id: 'special-xwing', label: 'X-WING',
  thrust: 980, retro: 750, turnRate: 4.8, turnAccel: 24, maxSpeed: 1440, colliderRadius: 34,
  fireInterval: 0.09, hull: 90, tank: 100, burn: 0.5,
};
// The MYSTERY MACHINE (SX, 2026-10-21): a small van on a trail of snacks, quick to answer and to turn so it keeps to the trail's bends,
// slower at the top than the standard, a soft hull, no gun of its own.
CHASSIS['special-scooby'] = {
  ...CHASSIS.standard, id: 'special-scooby', label: 'MYSTERY MACHINE',
  thrust: 900, retro: 760, turnRate: 4.2, turnAccel: 22, maxSpeed: 1055, colliderRadius: 34,
  hull: 80, tank: 100, burn: 0.5,
};
// All seven are reference ships: whatever the dock has, one docks outside (src/docking.js), and so does a crew's ship below.
const REFERENCE_IDS = ['delorean', 'swordfish', 'express', 'falcon', 'serenity', 'xwing', 'scooby'];
for (const id of REFERENCE_IDS) CHASSIS[`special-${id}`].reference = true;

// The crews' ships in the pilot's hangar once their run is won (src/hangar.js CREW_SHIPS): each its quest's chassis (its top, its turn,
// its body, its hull), with the STANDARD's tank and gun (SX's W6 «B», 2026-10-15, labs/graphics/sketches/firefox-checks.html: the
// quest's tank and burn gave twice the STANDARD's range, 11:07 to 5:33, and SWORDFISH II's gun four times its fire). In its quest the
// ship is borrowed and keeps all of its own (`special-<id>`).
const STANDARD_TANK_AND_GUN = ['tank', 'burn', 'fireInterval', 'muzzleSpeed', 'gun'];
for (const id of REFERENCE_IDS) {
  const own = { ...CHASSIS[`special-${id}`], id: `crew-${id}` };
  for (const key of STANDARD_TANK_AND_GUN) if (key in CHASSIS.standard) own[key] = CHASSIS.standard[key]; else delete own[key];
  CHASSIS[`crew-${id}`] = own;
}

// SCOOTY JR., the mechanic's courtesy shuttle of the opening (src/loaner.js; SX, 2026-10-04: «нет scooty jr.», its look L01 SCOOTER
// of labs/graphics/sketches/loaner-shuttle.html, whose line on its feel is «nimble and light; turns on a coin, tops out early»). Flown
// once, HOME to the first station, by a pilot who has not flown before: quick to turn and to answer, slower at the top than any
// ship the pilot will own, so the first leg is short and forgiving; the brake is the standard's (the leg's braking practice is the
// brake the pilot keeps), and its hull as much as the standard's, so a missed approach is not the end of it. Its drawing decides
// nothing here (ships/scooty-jr.json).
// It only jumps (SX, 2026-10-04: «скути не умеет заносы и стрелять он умеет только прыгать»): the brake in a turn stays the brake,
// and there is no gun.
CHASSIS.loaner = {
  ...CHASSIS.standard, id: 'loaner', label: 'SCOOTY JR.',
  thrust: 700, retro: 650, turnRate: 4.4, turnAccel: 24, maxSpeed: 875, colliderRadius: 32,
  hull: 100, tank: 60, burn: 0.6,
  can: Object.freeze({ drift: false, fire: false, jump: true }),
};

export const DEFAULT_CHASSIS = 'standard';

// What a lab link or a check may set in place of the chassis's own numbers, in one object (three until 2026-12-12: ACCEL, TURN and
// TRY_BODIES). Each field stands here at the game's own value and the game's page writes none: the lab's one writer is
// labs/graphics/feel-switches.js, as its link asks, and a check that sets a field puts it back. One object for every world of a page,
// and in Node for every page of a process: a page puts it back to the game's own before it reads its link (ownLab, below), so a page
// made after another never flies what that one's link asked.
//   curve      the push by speed (thrustShare, below); false is the even push, a check's alone
//   turnStop   how quickly the STANDARD lets its turn rate go, 1/s (turnStopOf, below); 32, twice its start's, since 2026-12-13
//   bodies     a body to try in place of a row of LOOK_BODIES, by chassis and then by the drawing's file id (bodyRadius, below); none
//   swing      CONTROL's swing of the nose, a set's (CONTROL, below): null, the hull's own turn rate at every speed and its own stop
//   keel       CONTROL's keel under the engine, a share of the speed across the nose a second (src/shipStep.js keelStep): 0, none
//   brake      CONTROL's bite of the brake, a set's: null, the hull's own drag under the brake and no floor
const labOwn = () => ({ curve: true, turnStop: 32, bodies: { standard: {} }, swing: null, keel: 0, brake: null });
export const LAB = labOwn();
export function ownLab() { Object.assign(LAB, labOwn()); }

// The nose's stop, apart from its start (FL2 STOP of the physics direction, reports/2026-12-12-physics-direction.md: «нос останавливается с
// рукой»; the game's 32 since 2026-12-13). `turnAccel` has always both started and stopped the nose, so the nose ran on after the
// key: 10.5 degrees after a held turn, and 6.5 was the smallest step a tap of two frames gave, wider than a pirate 800 u off
// (probes/02-turn.mjs). `LAB.turnStop` is how quickly the STANDARD lets its turn rate go, 1/s as its `turnAccel` is: the nose eases at it
// where the hands ask no turn or the other way (the key let go, the other key, a steer swung past its mark), and at `turnAccel`
// otherwise (Ship.step): a steer asking the same way, only less, is left as it was tuned (with the stop there too, the pointer and
// SCREEN came onto a mark 90 degrees round a fifth later: 0.48 -> 0.57 s). Every other hull and look stops in the same proportion to
// its own `turnAccel` (turnStopOf), so each keeps its character. 32 is the game's since took the flight's feel into the game on 2026-12-13 («Да, вносим»), LIGHT's of
// round 1); 16, the STANDARD's own `turnAccel`, one number both ways, was the game's until then.
// The lab's `?turnstop=16 | 48` (labs/graphics/feel-switches.js) sets it; a check sets it and puts it back. Measured on MODERN
// (probes/11-turnstop.mjs; reports/2026-12-12-feel-sim.md has the rest), the run-on after a held turn and the smallest tap's turn:
//   16   10.5 and 6.5 degrees      32   4.5 and 3.8      48   2.4 and 3.0
// With CONTROL's swing laid (below) the stop is the swing's where that is quicker, so the quicker nose never runs on further.
export const turnStopOf = (P) => P.turnAccel * (Math.max(LAB.turnStop, LAB.swing?.stop ?? 0) / CHASSIS.standard.turnAccel);

// CONTROL, round 3 of the flight's feel (the physics director's spec, reports/2026-12-13-feel-round3/direction.md, section 5): the
// hand's power to change the momentum, paid in momentum. Lab levers, `LAB`'s, laid by labs/graphics/feel-switches.js; nothing of it is
// the game's until SX has flown it. SX, 2026-12-13: «немножко контроля не хватает»; asked where, «Нос поворачивается вяло», «Сносит
// инерцией», «Трудно точно встать». Three levers in two sets, CRISP (the director's pick) and TIGHT:
//   swing  the nose's rate is the hull's own times a share, `rest` at a stand falling to `fast` at `from` u/s and over (swingShare);
//          what is over 1 comes in over `over` s of the turn held one way (Ship.turnHeld), on a smoothstep, so a tap turns as today.
//          The nose's stop is `stop` (1/s, as LAB.turnStop, and never slower than it: turnStopOf), so the quicker nose does not run on
//   keel   while the engine pushes, the hull's speed across its nose is taken off at `keel` a second times the spool: thrown away, not
//          turned along, so a turn under W costs speed and a straight run nothing. Not without W, in a drift or on its way out, in the
//          air, nor jolted; with cargo in tow its rate is shared by the mass towed (src/shipStep.js keelStep, keelRate)
//   brake  the brake's `drag` (1/s; 2.6 is the STANDARD's own `damperDrag`) and its `floor`, the least it takes, u/s2, down to a dead
//          stand (Ship.step). Not in a drift: the drift's glide never brakes
// Every hull and look takes the same shares of its own numbers: the swing of its turn rate, the stop by its `turnAccel` (turnStopOf),
// the brake by its `damperDrag`. `from` and the keel are the same for every hull. Measured on MODERN, today at LIGHT's stop of 32, by
// the round's probe (reports/2026-12-13-feel-round3/probes/01-control.mjs) flown on these levers; checks/feel-control.mjs holds the
// rules:
//                                                                             today   CRISP   TIGHT
//   a half turn at a stand, s                                                  0.98    0.78    0.66
//   a quarter turn under W from 929 u/s: the course on the new heading after, s 6.43    1.53    1.09
//     and the slowest on the way, u/s                                           929     758     664
//   the brake held from 1,200 u/s to a stand, s                                2.70    1.27    0.91
export const CONTROL = Object.freeze({
  crisp: Object.freeze({
    swing: Object.freeze({ rest: 1.35, fast: 1.1, from: 600, over: Object.freeze([0.06, 0.22]), stop: 44 }),
    keel: 0.9,
    brake: Object.freeze({ drag: 2.6, floor: 300 }),
  }),
  tight: Object.freeze({
    swing: Object.freeze({ rest: 1.7, fast: 1.25, from: 600, over: Object.freeze([0.06, 0.22]), stop: 56 }),
    keel: 1.8,
    brake: Object.freeze({ drag: 3.4, floor: 480 }),
  }),
});

// The levers laid by set: `set` a set's name (or none), and each lever by itself a set's name over it (or none: the set's). A lever no
// set names is the game's own. The lab's one writer of them (labs/graphics/feel-switches.js); ownLab puts them back.
export function layControl({ set, swing = set, keel = set, brake = set } = {}) {
  LAB.swing = CONTROL[swing]?.swing ?? null;
  LAB.keel = CONTROL[keel]?.keel ?? 0;
  LAB.brake = CONTROL[brake]?.brake ?? null;
}

// The swing's share of a hull's turn rate at `speed` u/s with the turn held one way for `held` s: 1 with no swing laid, and 1 for the
// turn's first `over[0]` s whatever is laid.
export function swingShare(speed, held, S = LAB.swing) {
  if (!S) return 1;
  const most = S.rest + (S.fast - S.rest) * Math.min(1, speed / S.from);
  return 1 + (most - 1) * smoothstep((held - S.over[0]) / (S.over[1] - S.over[0]));
}

export function resolveChassis(id) {
  return CHASSIS[id] || CHASSIS[DEFAULT_CHASSIS];
}

// The body a hull has in the drawing it wears (SX, 2026-10-08, of the pilot's ship looks then: «боксы рисуй по их размеру», each look's
// hit box at its own drawing's size). A look is a drawing (src/shipLooks.js) and the body is still the chassis's: this table, by chassis and
// then by the drawing's file id (`id` in ships/<id>.json, src/asciiModel.js), is the only way a drawing reaches `colliderRadius`, and only by
// naming a row the chassis wrote. A file cannot put a number here; a hull or a drawing with no row has the chassis's own body (CLIPPER, SX's
// ships/spaceship.json, 44 u; the COURIER, the HAULER, SCOOTY JR. as the loaner and the six reference ships, whatever they wear).
//
// Each number is the drawing's farthest painted point from its pivot at the game's scale, in u (1 px a unit at scale 1): the farthest
// corner of the farthest cell, `hypot((|x| + 0.5) cellW s, (|y| + 0.5) cellH s)` over the drawing's idle cells, with the cell the page's font
// gives (9.2724609375 x 15 px, CONFIG.render.fontSize) and s the file's scale, rounded. Not typed by eye: checks/art.mjs recomputes it
// from each file and fails when a row is not the drawing's reach, so a redrawn look gets its number from the check.
//   modern 61 (SX's MODERN of 2026-10-16, 6 x 4 cells at 1.5: the wing tips; its brake pose the same span)   scooty-jr 33 (3 x 3 at 1.25)
// against the STANDARD's 44 u in SX's CLIPPER: MODERN's hit circle 1.4 times as wide, SCOOTY JR.'s three quarters. Everything that asks the
// ship's size reads `Ship.radius`, so the contact, the way in and the pirates' shots follow. (THUNDER 83, EDGES 74 and BLACKBIRD 77 went
// with their looks, 2026-10-16.)
export const LOOK_BODIES = Object.freeze({
  standard: Object.freeze({ modern: 61, 'scooty-jr': 33 }),
});

// A body to try in place of a row above: `LAB.bodies`, shaped as the table is (FL5 FORGIVE of the physics direction,
// reports/2026-12-12-physics-direction.md; for SX to fly, nothing of it picked). MODERN's 61 u is a circle round its drawing's farthest
// corners, while the drawing is 41.7 u to a side: a touch counts with up to 19 u of open space seen between the hull and a rock. The
// lab's `?body=52 | 46` puts MODERN's number there (labs/graphics/feel-switches.js); the table and its rule (checks/art.mjs) stay as they
// are, and the game, which lays nothing there, reads the table alone. What each number would make of the rule, and everything that
// follows `Ship.radius`: reports/2026-12-12-feel-sim.md.

// How far the drawing whose file id is `drawingId` reaches from its pivot on `chassis`, u: its row of the table, which is that very
// measure (checks/art.mjs), or the chassis's own body for a hull or a drawing with no row (SX's CLIPPER on the STANDARD, 44 u). The
// number a drawing is laid out by (the jump's lift and shade, the smoke off the tail, a hint's place by the hull), whatever body is
// tried or taken: no body tried in the lab reaches it.
export function drawnReach(chassis, drawingId) {
  return LOOK_BODIES[chassis.id]?.[drawingId] ?? chassis.colliderRadius;
}

// The body of `chassis` in the drawing whose file id is `drawingId` (null for a drawing without one): the one tried, or the drawing's
// reach.
export function bodyRadius(chassis, drawingId) {
  return LAB.bodies[chassis.id]?.[drawingId] ?? drawnReach(chassis, drawingId);
}

// How a hull flies in the drawing it wears, where a look has a character of its own (SX, 2026-12-02, of CLIPPER: «Кораблю Клипер давай
// дадим немножко свои характеристики, пусть он будет побыстрее, пошустрее, да, побольше прыгает, быстрее летает, побыстрее у него
// стрельба»). As LOOK_BODIES: by chassis and then by the drawing's file id, so a drawing reaches these numbers only through a row the chassis
// wrote here; a hull or a drawing with no row flies as its chassis (MODERN, SCOOTY JR., every other hull). Only what differs is written; the
// hull points, the tank, the burn, the brake and the body are the chassis's. Moderate steps, for SX to tune once he has flown it:
//   spaceship (CLIPPER)  a tenth faster at the top (1,320 against 1,200) and a tenth more push (860, the retro 700), a turn an eighth
//                        quicker (3.8 rad/s, reached at 19 /s, against 3.4 and 16), a shot every 0.1 s against 0.13 (a third more fire),
//                        and `jump` 1.2: its hang 1.2 times as long at any speed (src/trick.js hangOf; the longest 1.5 s against 1.25)
// A cup of coffee raises the top the look gives (Ship.params).
export const LOOK_FLIGHT = Object.freeze({
  standard: Object.freeze({
    spaceship: Object.freeze({ maxSpeed: 1320, thrust: 860, retro: 700, turnRate: 3.8, turnAccel: 19, fireInterval: 0.1, jump: 1.2 }),
  }),
});
// Each row laid over its chassis once, here, so the flight's step asks for a profile without making one (the id stays the chassis's: the
// hangar, the save and every rule that asks which hull it is see the same hull).
const LOOK_PROFILES = Object.freeze(Object.fromEntries(Object.entries(LOOK_FLIGHT).map(([id, rows]) => [id,
  Object.freeze(Object.fromEntries(Object.entries(rows).map(([drawing, own]) => [drawing, Object.freeze({ ...CHASSIS[id], ...own })])))])));
// The profile `chassis` flies in the drawing whose file id is `drawingId`: its look's row laid over it, or the chassis itself.
export function flownChassis(chassis, drawingId) {
  return LOOK_PROFILES[chassis.id]?.[drawingId] ?? chassis;
}

// The one place "top two of nine speed-gauge segments" becomes a number.
// `maxSpeed` is whatever is actually in play (the chassis's own), so the fraction,
// not a fixed speed, is what stays true.
export function dangerSpeedOf(maxSpeed, chassis = CHASSIS[DEFAULT_CHASSIS]) {
  return maxSpeed * chassis.dangerFraction;
}

// SAFE / CRUISE / DANGER for a given speed. Shared by the flight model (the
// thrust taper) and the lab speed gauge (segment colour), so the boundary
// between them is defined exactly once.
export function speedStep(speed, maxSpeed, chassis = CHASSIS[DEFAULT_CHASSIS]) {
  if (speed < chassis.safeSpeed) return 'safe';
  if (speed < dangerSpeedOf(maxSpeed, chassis)) return 'cruise';
  return 'danger';
}

// The push's curve: the share of a hull's forward thrust at `speed`, against the hull's own top, so every hull's curve is the same
// against its top. A1 S-CURVE (SX, 2026-10-07, after flying the lab's three S-shapes against the J: «Вариант A устраивает больше всего
// по управлению, я бы максимальную скорость еще подольше брал, особенно чтобы дрифт не выкручивал быстро скорость в максимальную»):
// `lo` of the thrust at rest, rising on a smoothstep to `hi` at `mid` of the top and holding it there: a firm start, the strongest
// push in the middle. `hi` is 1 (the lab's A1 had 0.95): the even push at the top, which the danger floor was tuned against, so every
// hull still reaches its own top (at 0.95 the MILLENNIUM FALCON and the SERENITY never did). The ease into the top is the danger
// taper's, past 3/4 of the top (Ship.step), on an ease-out since the same day: the push falls quickly as the red begins and slowly
// into the floor, so 900 -> 990 u/s takes 2.4 s where A1's straight taper took 0.9 (the J's 0.2), and 999 comes 1.5 s later still.
// A drift gains no more than flying straight would from the same speed (src/drift.js stepGlide), so it never reaches the top first.
// `pull` (the gravity on the hull over its thrust, src/shipStep.js) raises the floor by as much, so near a planet or a hole the hull
// climbs out as it did: the push left over after the pull is never less than `lo` of the thrust. An empty tank's limp keeps the even
// push (Ship.step). Head-on from rest, the standard hull in a quiet world, seconds to each speed:
//                           100    300    600    900    950    990    999
//   J (the game until now)  0.76   1.66   2.41   2.80   2.89   2.99   3.02
//   A1 in the lab           0.51   1.08   1.61   2.22   2.49   3.13   4.01
//   A1, the game            0.51   1.07   1.57   2.32   3.01   4.76   5.49
// Before it: the even push (share 1 at every speed) until the morning of 2026-10-07, 0 -> 300 u/s in half a second, too soon to use a
// station's menu on the way; then the J, `0.2 x e^(v / 0.4 top)` at most 3 (SX: «сделай разгон корабля медленнее, пусть он будет по
// экспаненьте»), flown the same day: «сейчас слишком медленный старт, потом линейный разгон до максимума ... последние 100 вроде должны
// уже медленнее набираться». The lab's A2 FIRM START and A3 STRONG MIDDLE flew beside A1; they went with the J and the lab's `?accel=`
// once SX had picked (docs/playbook/movement-feel.md has all four).
export const THRUST_SHAPE = Object.freeze({ lo: 0.35, hi: 1, mid: 0.6 });
// `LAB.curve` false is the even push, the same at every speed: the game never sets it; checks set it to measure something else on it
// (the tether's mass, a limp).
export function thrustShare(speed, top, pull = 0) {
  if (!LAB.curve) return 1;
  const S = THRUST_SHAPE;
  return Math.max(S.lo + (S.hi - S.lo) * smoothstep(speed / (S.mid * top)), Math.min(1, S.lo + pull));
}
