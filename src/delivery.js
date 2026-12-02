// Freight at a station (cut out of src/world.js, PLAN D3, 2026-10-09; the code is as it was, `this` now `world`): a job accepted at the
// station that offers it, a cargo delivered where it is bound, with the answers the ledger gives (src/contracts.js) said as events, the finder's
// fee of another pilot's cargo, and the chapter's hook (src/opening.js). World keeps a one-line method of each name.
import { strangerByContract } from './strangers.js';
import { payFor } from './pacing.js';
import { openingDelivered } from './opening.js';
import { noteDelivered } from './stationTalk.js';
import { stationDefById } from './sectors.js';
import { legTo } from './navigation.js';
import { syncTows } from './tow.js';

// The cargo led to (SX's C1 NEAREST on labs/graphics/sketches/cargo-snake-sheet, 2026-12-02: «C1 NEAREST»): of the snake, the one whose
// station is nearest the ship now, by the bearing's own way (src/navigation.js legTo; one past a closed border last), the first in the
// snake on a tie. Chosen when a cargo is taken, taken back or delivered and when a save is loaded, never in flight, so the mark does not
// jump while the pilot flies; a cargo's plate picked in the quests leads to it instead (World.leadCargoTo). Returns the lead's id.
export function pickLead(world) {
  const L = world.ledger;
  let best = null, bestD = Infinity;
  for (const r of L.carried) {
    const st = stationDefById(r.job?.to);
    const leg = st ? legTo(world, st.sectorId, st.x * world.width, st.y * world.height) : null;
    const d = leg ? leg.distance : Infinity;
    if (!best || d < bestD) { best = r; bestD = d; }
  }
  return L.setLead(best?.id ?? null);
}

// The DELIVER rows of a station's menu: one for each cargo of the snake bound for it, in the snake's order, in the cargo's tone (`row`,
// what each row carries besides).
export function deliverRows(world, station, row = {}) {
  return world.ledger.carried.filter((r) => r.job?.to === station.id)
    .map((r) => ({ label: `DELIVER ${r.job.label}`, ...row, run: () => world.deliver(station, r.id) }));
}

export function acceptContract(world, contract) {
  const res = world.ledger.accept(contract);
  if (!res.ok) { world.emit('actionRefused', { reason: res.reason }); return false; }
  pickLead(world);
  world.emit('contractAccepted', {
    contractId: contract.id, label: contract.label,
    destination: world.stationLabelOf(contract.to), reward: res.quote, par: res.job.par,
  });
  return true;
}

// A cargo of the snake delivered at `station`: `contractId`'s, else the first bound here, else the led one (refused where it is not bound).
export function deliver(world, station, contractId = null) {
  const L = world.ledger;
  const record = (contractId ? L.carriedRecord(contractId) : L.carried.find((r) => r.job?.to === station.id)) ?? L.active;
  const active = record?.job ?? null;
  if (!active) { world.emit('actionRefused', { reason: 'NO CARGO' }); return; }
  if (active.to !== station.id) {
    world.emit('actionRefused', { reason: `DELIVER TO ${world.stationLabelOf(active.to)}` });
    return;
  }
  const res = world.ledger.complete(active);
  if (!res.ok) { world.emit('actionRefused', { reason: res.reason }); return; }
  // Its container unhitched, the ones behind it let out to their new front (src/tow.js syncTows), and the next led to.
  syncTows(world);
  pickLead(world);
  // Another pilot's cargo (src/strangers.js), delivered: a rescue, and their thanks,
  // once each. The counters move only on the delivery that paid, never on a repeat.
  const stranger = res.alreadySettled ? null : strangerByContract(active.id);
  if (stranger) { world.pilot.rescued += 1; world.pilot.thanks += 1; }
  // A finder's fee on top of the cargo's freight (the quest economy), grown with the stations restored.
  const fee = stranger ? payFor('strangerFee', world.ledger.restored.size) : 0;
  if (fee) world.ledger.credits += fee;
  world.emit('delivered', {
    contractId: active.id, label: active.label,
    stationId: station.id, x: station.x, y: station.y, sectorId: world.sector.id,
    reward: res.reward, credits: res.credits, alreadySettled: res.alreadySettled,
    timing: res.timing || null,
    rescued: !!stranger, author: stranger?.author ?? null, thanks: stranger?.thanks ?? null, fee,
  });
  // The receiver's word on it, in the station's talk (src/stationTalk.js; an authored cargo's, delivered here and paid).
  if (!res.alreadySettled) noteDelivered(world, active);
  // The opening's first freight (src/opening.js): its receipt, B's words, its stage passed.
  openingDelivered(world, active, res);
}
