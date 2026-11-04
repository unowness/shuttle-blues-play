// One reference ship's quest as a page of its own, to send a friend (SX, 2026-11-04: «специальную для друга именно на квест с roxee и kwlsk»,
// «публичную ссылку»): clipper.html, the game's page with `data-quest="clipper"`. The game as it is, its title and its NEW GAME, but for its
// pilot: made up at every load (the opening skipped, the radio his, `RESTORED` ruins restored, no caches laid: game.js),
// the save a memory that goes with the page (game.js), so the friend's own game on the same address is never read or written. The flight
// begins on open ground with the ship standing in sight, waiting for as long as it takes. Nothing else asks for the pilot meanwhile: no
// squad by itself, no other reference ship, no ruin to restore next (src/nextRuin.js reads `world.questLink`); the quest's own pirates come.
// A reload is the same meeting again.
import { cheapestRuin } from '../../src/pacing.js';
import { skipOpening } from '../../src/opening.js';
import { offerSpecial } from '../../src/specials.js';
import { SPECIAL_IDS } from '../../src/specialShips.js';
import { CLIPPER_ID } from '../../src/clipper.js';
import { terraSpot, placeTerra } from '../../src/terra.js';
import { ruinIdsOf, ruinDef, isRestored } from '../../src/ruins.js';
import { visitScene } from './scenes.js';

// The ruins the page's pilot has restored, the cheapest first: the start ruin, FOUNDRY 2 and HOIST, so J-04, where the ship stands, is open and
// no ruin's guards fly in it, and the sectors round it are open for its quest's way.
const RESTORED = 3;
// How long the ship waits, s of the pilot's clock: a day, where one in the game goes after CONFIG.quests.special.stay.
const WAITS = 86400;
// The draws for its place and its quest's: nearly every one comes here, with no caches laid (game.js) to keep them off.
const TRIES = 40;

// The quest this page is for, or null: the game's own page has none, and the lab's reads its links instead (`?special=`).
export const questOfPage = (document) => (SPECIAL_IDS.includes(document.body.dataset.quest) ? document.body.dataset.quest : null);

// The pilot, in place of a new pilot's opening.
export function dressQuestPilot(world) {
  skipOpening(world);
  world.questLink = true;
  const L = world.ledger;
  for (let i = 0; i < RESTORED; i++) {
    const next = cheapestRuin(L);
    if (!next) break;
    L.restored.add(next.id);
    L.restoredAt.set(next.id, L.clock);
  }
  world.recastStations();
  world.pilot.grantRadio();
  world.autoSpecials = false;
  world.pirateReadyAt = Infinity;
}

// TERRA's place, drawn at once (the quest takes the place it finds standing, src/clipper.js plan) in a sector with no ruin's guards on the way:
// a squad of five to nine is no part of the crew's trip, and J-06's woke on the straight way in two runs of five.
function settleTerra(world) {
  const L = world.ledger, rng = world.rng('quest');
  const guarded = (sectorId) => ruinIdsOf(L).some((id) => { const def = ruinDef(id, L); return def.sectorId === sectorId && !isRestored(L, def); });
  for (let i = 0; i < TRIES; i++) {
    const at = terraSpot(world, world.sector.id, rng);
    if (at && !guarded(at.sector)) return placeTerra(world, at);
  }
  return null;
}

// The flight's start: the ship on open ground, the quest's standing in sight. Returns the special.
export function meetQuest(game) {
  const { world, renderer, questLink } = game;
  visitScene(world, renderer, 'open');
  if (questLink === CLIPPER_ID) settleTerra(world);
  let met = null;
  for (let i = 0; i < TRIES && !met; i++) met = offerSpecial(world, { id: questLink, near: true });
  if (met) met.leaveAt = world.ledger.clock + WAITS;
  return met;
}
