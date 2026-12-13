// The flight's feel, round 2: the numbers of the expressive pass (SX, 2026-12-13, after flying round 1's deck: «повыразительнее решения
// ... апгрейд столкновений с астероидами, стрельба, новые трюки, апгрейд системы врезания в объекты, через группы, свести все чтобы
// было иммерсивная приятная инерция и баланс между всеми элементами»). The physics director's spec:
// reports/2026-12-13-feel-expressive/direction.md. Its one law: momentum is the one currency. Every verb is an impulse, shared between
// two bodies by their masses, drawn at its size, and what the hull gives the world it pays out of its own speed.
//
// Merged into CONFIG as `CONFIG.feel`, the same object. SX flew the four groups and took them into the game on 2026-12-13 («Да,
// вносим»): each runs where its switch on the world is set (`world.feel.rocks | shots | tricks | meets`, all on in the game and in a
// check's world; the lab's `=off` flies one without, labs/graphics/feel-switches.js), and SHOTS' guns only where SHOTS flies. The stomp's numbers are the jump's
// and live with it (FLIGHT.trick.stomp).
export const FEEL = Object.freeze({
  // ROCKS, billiards: a rock answers the hull by its mass, spins when struck off its middle, and one the pilot has just thrown breaks
  // on what it meets. `unit` u: the radius of a rock as heavy as the hull (mass = (radius / unit)^2); `spin` rad/s given per u/s of
  // slide along the contact, over the rock's mass, `spinMost` rad/s the most one blow gives; `ramRadius` u: the radius at which a ram
  // costs the whole of `CONFIG.asteroid.ram.loss` (a smaller rock costs in proportion); `shatter` u/s: the closing speed at which a
  // thrown rock breaks the lighter of two; `live` s: how long a rock counts as thrown (Asteroid.shovedAt).
  rocks: Object.freeze({ unit: 60, spin: 0.004, spinMost: 3, ramRadius: 130, shatter: 220, live: 3 }),
  // How hard a rock is to the hull, beside ROCKS' own (SX, 2026-12-13, having flown it in the game: «Что-то немножко мне столкновение с
  // камнями не нравится. Мне кажется, они пожестче должны быть. Хотя, может, и нет»). Two answers, flown on the lab's deck beside
  // the rocks before (`world.rockHard`, the lab's `?rockhard=`); SX flew them and took STONE («Stone»), the game's: `mass` times every rock's mass against the hull
  // (ROCKS' (radius / unit)^2; a rock against a rock keeps its own, the shares being the same), and `grip` the share of the hull's slide
  // along the rock a blow takes off it (the hull scrapes rather than glances; never more than the blow's own impulse).
  // HEAVY: a rock three times as heavy, so a small one no longer flies off like a ball and the hull stops on a large one. STONE: eight
  // times, nearly a wall, and gripping, so even a glancing blow costs the hull a third of its way along the rock.
  rockHard: Object.freeze({
    heavy: Object.freeze({ name: 'HEAVY', mass: 3, grip: 0 }),
    // `harm`: STONE's blow paid by the rock's size (SX, taking it: «нО от размера зависит вес и урон, сильно опасный урон именно от
    // камней не делай»): the hull's rule's points (CONFIG.hull) times radius / `full` u, never under `least`, never over 1, so no rock
    // costs more than every rock did before, and a small one half (0.35 at first; SX, «Между мелким и средним»: the small one's blow
    // raised to between what the small and the middle one cost). Whether a blow breaks the rock is still the whole rule's
    // (CONFIG.asteroid.bump.ram), by the speed alone.
    stone: Object.freeze({ name: 'STONE', mass: 8, grip: 0.35, harm: Object.freeze({ full: 130, least: 0.5 }) }),
  }),
  // SHOTS, the shot has weight: `recoil` u/s taken off the hull against its nose by each bolt; `knock` u/s given along the bolt to a
  // body of the hull's mass (a pirate: over its mass); a rock broken by the pilot's bolt is split across the bolt's line, its pieces
  // sent `carry` u/s along the bolt and `fan` u/s to its two sides, each laid `gap` u clear of the line.
  shots: Object.freeze({ recoil: 12, knock: 30, carry: 110, fan: 130, gap: 6 }),
  // SHOTS' guns, picked on the pilot card's GUN row (labs/graphics/windows.js; the world's `gun`, never saved), SX after flying SHOTS,
  // 2026-12-13: «Добавь еще, в карточку пилота разные слоты для пушек. Там, типа одиночные. Вот такие, как сейчас, типа пулемет. Или,
  // например, 2 струи, но стреляет реже. Или стреляет редко, но сразу по 3 пули рядом. Тестировать стрельбу еще будем.» Read only
  // while SHOTS flies (`world.feel.shots`); without it the gun is today's one bolt whatever the card says. `order`: the card's, ← and →
  // step round it. Each gun: its `name` on the card, `every` its interval as a multiple of the chassis's `fireInterval`, `bolts` a
  // volley, `gap` u between neighbouring bolts across the nose (the volley symmetric about it), `fan` rad between neighbouring bolts'
  // ways (the middle's along the nose). Each bolt weighs SHOTS' `recoil`, so a volley pushes the hull back by its bolts.
  // SINGLE is today's gun, the machine gun. TWIN two streams, a little slower than SINGLE's cadence: more fire for more recoil (at 2,
  // SINGLE's weight of fire in pairs, SX after flying it: «двойной должен побыстрее стрелять»). SPREAD three bolts, seldom, fanning
  // out wider the farther they fly (SX, the same day: «тройной должен вширь расходиться, чем дальше отлетает от корабля»; at 0.1 rad
  // they read as three side by side): it clears a field ahead and is weak far off. Measured: reports/2026-12-13-feel-expressive/probes/06-guns.mjs.
  guns: Object.freeze({
    order: Object.freeze(['single', 'twin', 'spread']),
    single: Object.freeze({ name: 'SINGLE', every: 1, bolts: 1, gap: 0, fan: 0 }),
    twin: Object.freeze({ name: 'TWIN', every: 1.25, bolts: 2, gap: 22, fan: 0 }),
    spread: Object.freeze({ name: 'SPREAD', every: 3.5, bolts: 3, gap: 8, fan: 0.3 }),
  }),
  // MEETS, one answer for every thing: `from` u/s, the least change of the hull's speed in a contact that is told (the event `knocked`).
  meets: Object.freeze({ from: 40 }),
});
