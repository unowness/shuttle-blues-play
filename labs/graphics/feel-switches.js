// The lab's feel switches, in one place: the flight's feel to fly beside today's. Round 1 (the physics direction of 2026-12-12,
// reports/2026-12-12-physics-direction.md, its rounds FL1 to FL5; what each was measured at is in reports/2026-12-12-feel-page.md and
// reports/2026-12-12-feel-sim.md) and round 2, the four expressive groups (reports/2026-12-13-feel-expressive/direction.md; what was
// built and flown of the page's side, reports/2026-12-13-feel-page.md). SX flew the three rounds and took his picks into the game on
// 2026-12-13 («Да, вносим»): round 1's LIGHT (camlead ar, turnstop 32, pulse 1, towcarry 0.6, hardfrom 600), round 2's four groups,
// round 3's STRUCK and the camera SOFT. The world's numbers moved where they live (src/world.js feel, src/chassis.js LAB.turnStop,
// src/flightConfig.js the drift's carry and the jump's hardFrom, src/audio.js SOUND_LAB); the page's (the camera, the pulse, the knock)
// are the rows' first values, which every page lays as it is made, the game's too.
//
// A row is a switch: its `name` in the lab's link, the `round` it belongs to, the `values` it takes (the first is the game's own, and
// asking for it changes nothing; the others are the feel before 2026-12-13 or what SX did not take), and what a value `set`s. The game's
// page reads no link: createGame (labs/graphics/game.js) hands this the lab's query and the game no query at all.
//
//   ?camlead=ar|0|a|b|br  FL1 LOOK     the camera's lead (CONFIG.camera.leads; `ar` the game's, `0` the one before, CONFIG.camera's), with the
//                                      room the ship's middle is held in, which the flight's frame keeps (labs/graphics/flight-frame.js
//                                      camLook; src/worldDraw.js updateCamera)
//   ?pulse=1|off|2        FL3 PULSE    a drawn sign for the engine's start, a shot and a blow (labs/graphics/pulse.js; `1` the game's,
//                                      `off` none, as before): 1 the ignition's flash and the muzzle's; 2 with them the console's nudges, the
//                                      camera's recoil and its kick along a blow, the drift's last puff and the longer exhaust at the
//                                      top. The flight's frame steps it; the muzzle's flash is drawn with the bolts (world.muzzleFlash)
//   ?turnstop=32|16|48    FL2 STOP     how quickly the nose's turn is let go, the STANDARD's, 1/s (src/chassis.js LAB.turnStop; 32
//                                      the game's, 16 its start's and the one before)
//   ?towcarry=0.6|0|0.9   FL4 CARRY    the share of the tether's pull against the course a held drift gives back to the hull (the
//                                      drift's `carry`, src/drift.js)
//   ?drifthop=off|on      FL4 CARRY    a jump pressed in a held drift is taken at once and ends the drift (the drift's `hop`)
//   ?hardfrom=600|0|400   FL5 FORGIVE  the take-off speed under which a jump never drops hard and its scale has no red (the jump's
//                                      `scale.hardFrom`, src/trick.js)
//   ?body=61|52|46        FL5 FORGIVE  MODERN's body, u (src/chassis.js LAB.bodies; 61 its table's, the drawing's farthest corner).
//                                      What is drawn by the hull's size stays where it is (Ship.drawnReach)
//
// Round 3's CONTROL (reports/2026-12-13-feel-round3/direction.md, section 5): the hand's power to change the momentum, paid in
// momentum. Three levers of the chassis (src/chassis.js CONTROL, laid on LAB by layControl; Ship.step, src/shipStep.js keelStep):
//
//   ?control=off|crisp|tight  CONTROL  a set's three levers at once: CRISP, the director's pick, or TIGHT, the stronger
//   ?turn=off|1|2         CONTROL      the swing alone: the nose quicker the longer the turn is held, most at a stand, and its stop
//   ?keel=off|1|2         CONTROL      the keel alone: the speed across the nose taken off under W
//   ?stop=off|1|2         CONTROL      the brake's bite alone: its drag and its floor, down to a dead stand
//                                      Each lever 1 CRISP's or 2 TIGHT's over whatever `control` lays, `off` that set's (or the
//                                      game's), so "TIGHT's brake, CRISP's keel" is `?stop=2&keel=1`, and a lever the link picked
//                                      stays as it asked when the deck sets `control` at a step
//
// Round 2: momentum is the one currency. Each group is a switch on the world (`world.feel`, src/world.js; its numbers CONFIG.feel,
// src/feelConfig.js, and FLIGHT.trick.stomp) and, on the page, the knock that draws its blows (labs/graphics/impact.js). All four the
// game's; `=off` flies a world without one:
//
//   ?rocks=off            ROCKS        a rock answers the hull by its mass, spins when struck off its middle, and one just thrown
//                                      breaks on what it meets (src/hits.js, src/field.js)
//   ?shots=off            SHOTS        a bolt pushes the hull back, knocks what it hits and splits a rock across its line
//                                      (src/world.js, src/encounters.js, src/hits.js); the muzzle's flash and the camera's recoil at
//                                      their heavy size whatever the pulse (labs/graphics/pulse.js `heavy`)
//   ?gun=single|twin|spread SHOTS     the gun SHOTS fires (src/feelConfig.js guns; the pilot card's GUN row steps it in flight)
//   ?rockhard=stone|off|heavy ROCKS   how hard a rock is to the hull (src/feelConfig.js rockHard, the world's `rockHard`): STONE (the
//                                      game's, SX's of 2026-12-13) eight times as heavy and gripping the hull's slide; `off` the rocks
//                                      before; HEAVY three times as heavy
//   ?tricks=off           TRICKS       the stomp: the brake pressed in the air lands the hull at once, its landing a ring that throws
//                                      what is near, the hull diving under the ground and springing out faster (src/trick.js);
//                                      the dive drawn (labs/graphics/stunt-fx.js airLook)
//   ?meets=off            MEETS        a pirate rammed answers by its mass and every contact of the hull is told (src/contact.js,
//                                      src/encounters.js); no hold at a heavy blow (SX, 2026-12-13: it read as a lag)
//
// Round 3 (reports/2026-12-13-feel-round3/direction.md; SX, 2026-12-13, after flying round 2: «мы должны ощущать больше импакта ...
// камера могла бы быть интереснее ... Скучновато, типа»): one impulse, three witnesses, and nothing stops to tell it. The page's
// IMPACT and CAMERA (CONTROL's rows are the hull's, beside the chassis's):
//
//   ?impact=struck|off|heavy IMPACT    STRUCK (the game's): the hull's bump played at the blow's size (src/audio.js SOUND_LAB), the struck rock,
//                                      pirate or droid flashed white, the dust more and longer; HEAVY: STRUCK and the camera's rumble
//                                      after a hull's blow (labs/graphics/impact.js)
//   ?stick=on             IMPACT       under HEAVY, the struck thing's drawing held where it was struck a moment, then caught up
//                                      (STICK; the world lent `world.struckLook`, src/worldDraw.js). The world never stands
//   ?cam=soft|off|nose|rush|streaks|mid  CAMERA  SOFT (the game's): the dust before the world streaked along the course at speed
//                                      (CONFIG.camera.rush, labs/graphics/depth.js streakOf) and a nose that leads the view only at
//                                      speed (CONFIG.camera.leads.soft, in place of `camlead`'s lead); `off` the camera before; NOSE:
//                                      the view where the nose points at any speed and leaning to the nearest hunter (.nose and
//                                      CONFIG.camera.threat); RUSH: NOSE and the streaks; STREAKS: the streaks alone; MID: between SOFT
//                                      and RUSH, half the lean (CONFIG.camera.threatMid)
//
// Not built: round 3's BREATH (the world's pace slowed at the hardest blows, `?breath=`): the nearest kin of the hold SX threw out.
// Cut: RUSH's camera climbing with the speed; flown headless, each of its steps read as a jump of the whole picture (CONFIG.camera.rush).
//
//   ?feel=1|2             the deck     [ and ] in flight: the game as it flies, and its rocks before STONE (FEEL_DECK, at the
//                                      file's end); `?feel=2` opens the page on SOFT ROCKS
//
// Two things are called a feel here: `game.feel` is the deck's state (which step is flown, its plate); `world.feel` is the four
// groups' switches.
//
// The drift's and the jump's are laid on a copy of the world's own preset, so the game's preset (FLIGHT, src/flightConfig.js) is never
// touched. The chassis's two (LAB) are the module's, one for every world of the page: a lab page sets them once, as it is made.
import { CONFIG } from '../../src/config.js';
import { LAB, ownLab, CONTROL, layControl } from '../../src/chassis.js';
import { SOUND_LAB, ownSoundLab } from '../../src/audio.js';
import { createPulse, drawMuzzle, PULSE_LEVELS } from './pulse.js';
import { createImpact, drawImpact, clearImpact } from './impact.js';

const row = (name, round, values, set) => Object.freeze({ name, round, values: Object.freeze(values), set });
export const FEEL_SWITCHES = Object.freeze([
  row('camlead', 'FL1 LOOK', ['ar', '0', ...Object.keys(CONFIG.camera.leads).filter((k) => k !== 'ar')], (v, game) => {
    const lead = CONFIG.camera.leads[v];
    game.camLook = lead ? { ...lead, room: { x0: 0, y0: 0, x1: 0, y1: 0 } } : null;
  }),
  // (The page's parts hold the pulse they were made with, labs/graphics/flight-frame.js: a level set in flight is laid on that one, its
  // flash put out and its count of ignitions brought up to the art's, so nothing it missed is answered late.)
  row('pulse', 'FL3 PULSE', ['1', 'off', '2'], (v, game, world) => {
    const level = PULSE_LEVELS[v];
    Object.assign(game.pulse, { level, flash: 0, ignitions: game.presentation?.shipIgnitions ?? game.pulse.ignitions });
    lendSigns(game, world);
    if (game.presentation) game.presentation.pulse = level;
  }),
  row('turnstop', 'FL2 STOP', ['32', '16', '48'], (v) => { LAB.turnStop = +v; }),
  row('towcarry', 'FL4 CARRY', ['0.6', '0', '0.9'], (v, game, world) => {
    if (world.stunts.drift) world.stunts.drift = { ...world.stunts.drift, carry: +v };
  }),
  row('drifthop', 'FL4 CARRY', ['off', 'on'], (v, game, world) => {
    if (world.stunts.drift) world.stunts.drift = { ...world.stunts.drift, hop: v === 'on' };
  }),
  row('hardfrom', 'FL5 FORGIVE', ['600', '0', '400'], (v, game, world) => {
    const trick = world.stunts.trick;
    if (trick) world.stunts.trick = { ...trick, scale: { ...trick.scale, hardFrom: +v } };
  }),
  // (61 is MODERN's own row of LOOK_BODIES: asked for, no body is laid in its place.)
  row('body', 'FL5 FORGIVE', ['61', '52', '46'], (v) => { if (v === '61') delete LAB.bodies.standard.modern; else LAB.bodies.standard.modern = +v; }),
  // Round 3's CONTROL: `control` a set (src/chassis.js CONTROL), and each lever a set of its own by its place there (1 CRISP, 2 TIGHT;
  // `off` none: the set's), over it. The page's picks are `game.controlPicks`, laid whole at each one, so the deck setting `control`
  // leaves a lever the link picked as it asked.
  row('control', 'CONTROL', ['off', ...Object.keys(CONTROL)], (v, game) => {
    layControl(game.controlPicks = { ...game.controlPicks, set: v });
  }),
  row('turn', 'CONTROL', ['off', '1', '2'], (v, game) => {
    layControl(game.controlPicks = { ...game.controlPicks, swing: Object.keys(CONTROL)[v - 1] });
  }),
  row('keel', 'CONTROL', ['off', '1', '2'], (v, game) => {
    layControl(game.controlPicks = { ...game.controlPicks, keel: Object.keys(CONTROL)[v - 1] });
  }),
  row('stop', 'CONTROL', ['off', '1', '2'], (v, game) => {
    layControl(game.controlPicks = { ...game.controlPicks, brake: Object.keys(CONTROL)[v - 1] });
  }),
  // Round 2's four groups: the world's switch, and what the page's signs need of it (the page's parts hold the pulse and the knock
  // they were made with, so a value set in flight is laid on those).
  row('rocks', 'ROCKS', ['on', 'off'], (v, game, world) => { world.feel.rocks = v === 'on'; lendSigns(game, world); }),
  row('shots', 'SHOTS', ['on', 'off'], (v, game, world) => {
    world.feel.shots = v === 'on';
    Object.assign(game.pulse, { heavy: v === 'on', flash: 0 });
    lendSigns(game, world);
  }),
  // SHOTS' gun (CONFIG.feel.guns; SX, 2026-12-13), the one the pilot card's GUN row steps: a link's start, which no step of the deck
  // names, so the deck leaves it where the card put it.
  row('gun', 'SHOTS', [...CONFIG.feel.guns.order], (v, game, world) => { world.gun = v; }),
  // How hard a rock is to the hull (CONFIG.feel.rockHard; SX, 2026-12-13: «пожестче ... Хотя, может, и нет»): `off` today's rocks.
  row('rockhard', 'ROCKS', ['stone', 'off', 'heavy'], (v, game, world) => { world.rockHard = v === 'off' ? null : v; }),
  row('tricks', 'TRICKS', ['on', 'off'], (v, game, world) => { world.feel.tricks = v === 'on'; lendSigns(game, world); }),
  row('meets', 'MEETS', ['on', 'off'], (v, game, world) => { world.feel.meets = v === 'on'; lendSigns(game, world); }),
  // Round 3's IMPACT and CAMERA, the page's (the knock's level and the sound's lab number; the camera's look and the dust's streak).
  // A level set in flight starts the knock clean: no struck thing and no rumble left from the one before.
  row('impact', 'IMPACT', ['struck', 'off', 'heavy'], (v, game) => {
    game.impact.level = v; clearImpact(game.impact);
    SOUND_LAB.bumpBySize = v !== 'off';
  }),
  // `look`: the lead flown in place of the base's (none: the base's own, `camlead`); `lean`: toward a hunter (CONFIG.camera.threat);
  // `rush`: the dust streaked along the course. NOSE the nose's lead and the lean; RUSH and the streaks; STREAKS the streaks alone on
  // the base's camera; SOFT the streaks and a nose that leads only at speed, no lean (SX's verdict on round 3, 2026-12-13); MID between
  // SOFT and RUSH, with half the lean (SX, having flown both: «Хочется что-то между»).
  row('cam', 'CAMERA', ['soft', 'off', 'nose', 'rush', 'streaks', 'mid'], (v, game) => {
    const C = CONFIG.camera;
    const lead = v === 'nose' || v === 'rush' ? C.leads.nose : v === 'soft' ? C.leads.soft : v === 'mid' ? C.leads.mid : null;
    game.cam = v === 'off' ? null : { level: v, look: lead && { ...lead, threat: null, room: { x0: 0, y0: 0, x1: 0, y1: 0 } },
      lean: v === 'nose' || v === 'rush' ? C.threat : v === 'mid' ? C.threatMid : null, rush: v !== 'nose', run: { n: 0, ux: 0, uy: 0, gap: 0 } };
  }),
  row('stick', 'IMPACT', ['off', 'on'], (v, game) => { game.impact.stick = v === 'on'; }),
]);

// What the page draws in the world's layer for the switches as they stand now: the muzzle's flash and the knock's dust and rings,
// one painter lent to the world with its bolts (`world.muzzleFlash`, src/worldDraw.js), none while nothing of them flies.
// The knock is on while any of the four groups is; switched off, what it had flying goes with it.
function lendSigns(game, world) {
  const f = world.feel, impact = game.impact;
  impact.on = f.rocks || f.shots || f.tricks || f.meets;
  if (!impact.on) { clearImpact(impact); world.struckLook = null; }
  world.muzzleFlash = game.pulse.level || game.pulse.heavy || impact.on ? game.feelSigns : null;
}

// The page's feel as its link asks: `params` the lab's query, null for the game (which flies its own whatever its link says). Called
// once, by createGame, when the world's drift and jump are made (world.stunts). The chassis's and the sound's lab numbers are put back
// to the game's own (ownLab, ownSoundLab: each one object for a whole process, so a page made after another starts from the game's),
// and every row's first value, the game's, is laid (the camera's look, the pulse, the knock and the signs lent to the world); then
// the link's; a value a switch does not name is no switch. `?feel=1..N` opens the deck below on that step, over whatever
// the other switches asked. Returns the switches flown, by name.
export function readFeelSwitches(game, world, params = null) {
  const flown = {};
  ownLab(); ownSoundLab();
  game.camLook = null; game.cam = null; game.feel = null;
  game.pulse = createPulse(0); game.impact = createImpact();
  game.feelSigns = (r) => { drawMuzzle(game.pulse, world, r); drawImpact(game.impact, world, r); };
  for (const s of FEEL_SWITCHES) s.set(s.values[0], game, world);
  if (params) {
    for (const s of FEEL_SWITCHES) {
      const v = params.get(s.name);
      if (v === null || !s.values.includes(v)) continue;
      s.set(v, game, world);
      flown[s.name] = v;
    }
  }
  const at = params ? Number(params.get('feel')) - 1 : NaN;
  if (Number.isInteger(at) && at >= 0 && at < FEEL_DECK.length) { game.feel = { at, plate: null }; Object.assign(flown, flyFeel(game, world, FEEL_DECK[at].values)); showFeelPlate(game); }
  return flown;
}

// The deck: the feels to fly side by side in one page (SX, 2026-12-12, to a sheet of links and numbers: «я так не могу представить
// вообще. Либо сделай разные сборки, либо одну сборку, где я могу переключать конфиг физики, типа на квадратные скобки влево-вправо»),
// stepped by [ and ] (the lab drawer's own key listener, labs/graphics/lab-drawer.js; the lab's alone) and laid on the flying world at
// once. Round 1's deck was the game as it is, LIGHT and STRONG; SX flew it, took LIGHT as his base and could not name what had
// changed (2026-12-13: «нравится Light ... но что конкретно ты доработал мне трудно сказать незаметно как-то изменения прошли»). So
// round 2's deck was LIGHT and what is laid on it: BASE, each of the four groups alone, and all four. SX flew it and took all four as
// his base (2026-12-13: «мне нравится, когда все 4»), and asked for more impact, a livelier camera and more control. So round 3's deck
// (the physics director's spec, reports/2026-12-13-feel-round3/direction.md, section 2) is round 2's ALL and, laid on it, each of round
// 3's steps in the order of SX's sentence: impact, camera, control. Every step flies FEEL_BASE underneath and `adds` its own to it;
// BASE and the four groups alone left the deck, their switches stay, by link. `says`: the plate's lines, what to DO to feel the step
// (the director's). `staging`: how the proving ground is staged for the step (labs/graphics/scenes.js PROVING; there a step of the deck
// is a visit of the scene): the `lane` the ship's nose is laid to, and the `pirates` that come by themselves, by kind. The deck sets
// `control` at every step and none of CONTROL's single levers, so a lever the link picked stays as it asked.
//
// SX flew round 3 (2026-12-13): «Страк вроде прикольная тема. Heavy. Не понимаю, о чем это ... Ноус. Вот ноус не делаем. Слишком
// резко ... Rush мне, в принципе, понравился ... Крисп вообще не понял, как будто не надо. Тайт ... мне кажется лишнее. Раунд 3 ...
// из-за ноуза слишком как бы бешеная камера становится. Корабль мотает по всему экрану слишком сильно». So STRUCK is in the base, and
// the deck is the camera alone. SX flew BASE, STREAKS, SOFT and RUSH: «И rush, и soft. Хочется что-то между». So: the base, SOFT,
// MID between, and RUSH: «SOFT берем», and of the set, «Да, вносим». So the game flies the set (the rows' first values), and the
// deck is the game as it flies and the feel before the rounds, the one SX knew on 2026-12-12, to feel what changed. The switches
// stay, by link, and a next round's steps go here.
// Then, flying the game (2026-12-13): «Что-то немножко мне столкновение с камнями не нравится. Мне кажется, они пожестче должны быть.
// Хотя, может, и нет». So the deck is the game and two harder rocks, HEAVY and STONE (`rockhard`); BEFORE (the feel of 2026-12-12)
// left it, SX's notes on it taken. He flew it and took STONE («Stone»): the game's now, and the deck the game and the rocks before.
export const FEEL_BASE = Object.freeze({});
const feel = (name, adds, says, lane, pirates = []) => Object.freeze({ name, adds: Object.freeze(adds), values: Object.freeze({ ...FEEL_BASE, ...adds }),
  says: Object.freeze(says), staging: Object.freeze({ lane, pirates: Object.freeze(pirates) }) });
export const FEEL_DECK = Object.freeze([
  feel('GAME', {}, ['THE GAME AS IT FLIES NOW', 'THE THREE ROUNDS AS YOU PICKED THEM'], 'rocks', ['brute', 'maw']),
  feel('SOFT ROCKS', { rockhard: 'off' }, ['THE ROCKS BEFORE STONE', 'A SMALL ONE FLIES OFF LIKE A BALL'], 'rocks'),
]);
// The switches the deck flies: each is set at every step, to the step's value or to the game's own. One no step names (the body, the
// drift's hop) is left as the link asked.
const DECK_SWITCHES = FEEL_SWITCHES.filter((s) => FEEL_DECK.some((f) => Object.hasOwn(f.values, s.name)));
// The step the page's deck stands on, or none (no deck opened).
export const feelStep = (game) => (game.feel ? FEEL_DECK[game.feel.at] : null);

// A feel laid on a flying page: every switch of the deck set, to the value `values` names or, where it names none, to the game's own
// (a row's first). Returns what was set, by name.
export function flyFeel(game, world, values = {}) {
  const flown = {};
  for (const s of DECK_SWITCHES) {
    const v = Object.hasOwn(values, s.name) && s.values.includes(values[s.name]) ? values[s.name] : s.values[0];
    s.set(v, game, world);
    flown[s.name] = v;
  }
  return flown;
}

// [ and ]: the step before and the next, round the deck. A page whose link opened no deck opens it with the first press: ] on the
// second step, [ on the last.
export function stepFeelDeck(game, by) {
  const deck = (game.feel ??= { at: 0, plate: null });
  deck.at = ((deck.at + by) % FEEL_DECK.length + FEEL_DECK.length) % FEEL_DECK.length;
  flyFeel(game, game.world, FEEL_DECK[deck.at].values);
  showFeelPlate(game);
  return FEEL_DECK[deck.at];
}

// The deck's plate, the lab's own (an element over the page, as the drawer is: nothing of it is drawn on the game's canvas): which
// step is flown, of how many, and the keys; under it what to do to feel it. The lines stand (a thing to do is read again in flight),
// a step quieter (`rest`) a few seconds after the step.
const PLATE = { left: 16, pop: 900, says: 7000, rest: 0.6 };
function showFeelPlate(game) {
  const doc = globalThis.document, deck = game.feel;
  if (!doc?.body || !deck) return;
  if (!deck.plate) {
    const el = doc.createElement('div'), head = doc.createElement('div'), says = doc.createElement('div');
    el.id = 'feel-plate';
    Object.assign(el.style, { position: 'fixed', left: `${PLATE.left}px`, top: '50%', transform: 'translateY(-50%)', transformOrigin: 'left center',
      zIndex: '50', pointerEvents: 'none', padding: '10px 14px', background: 'rgba(0, 0, 0, 0.78)', color: '#fff',
      font: '600 15px/1.3 "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace', letterSpacing: '0.06em', whiteSpace: 'pre' });
    Object.assign(says.style, { marginTop: '8px', font: '400 11px/1.6 "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace', color: 'rgba(255, 255, 255, 0.72)' });
    el.appendChild(head); el.appendChild(says); doc.body.appendChild(el);
    deck.plate = { el, head, says };
  }
  const f = FEEL_DECK[deck.at], { el, head, says } = deck.plate;
  head.textContent = `FEEL ${deck.at + 1}/${FEEL_DECK.length}   ${f.name}   [ ]`;
  says.textContent = f.says.join('\n');
  // (Where the browser animates: the plate grows for a moment at a step, and the lines under the name go a step quieter after a while.)
  el.animate?.([{ transform: 'translateY(-50%) scale(1.5)' }, { transform: 'translateY(-50%) scale(1)' }], { duration: PLATE.pop, easing: 'ease-out' });
  says.animate?.([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.8 }, { opacity: PLATE.rest, offset: 1 }], { duration: PLATE.says, fill: 'forwards' });
}
