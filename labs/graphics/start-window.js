// The job said at a new pilot's start, in a window (SX, 2026-12-12: «сделай небольшое текстовое описание задачи при старте там в окне»): the
// opening's first leg (src/opening.js START, said at `openingBrief`): there is work at A, and the damaged engine wants A's service first.
// On the organism (labs/graphics/organism.js): a dialog the ladder's XS wide (480), as tall as its words; the head its title with the story's
// purple mark and A's name at its right, the lines wrapped to the pane, the foot ENTER GOT IT in the corner where a window's way out stands.
//
// It stands over the flight and takes nothing from it: not a screen (the ship's keys fly it, labs/graphics/screens.js POPUPS are what lets
// them go), so the first W the pilot presses flies the ship. It goes on Enter (the flight's notice key, labs/graphics/input-router.js), a
// click on it, the repair at A, or once the ship is `away` u from where it stood when the window came.
//
// Where it stands (START_PLACES, the contact sheet's variants of 2026-12-12; the game's START_WINDOW.place): W1 LOW across the screen's middle
// in its lower third, between the ship's cross and the bottom notch; W2 SIDE left of the ship, its middle at the ship's height, clear of the
// cross; W3 TOP under the top notch, its middle over the ship's; W4 OVER QUESTS, the game's, SX's after the sheet (2026-12-12: «пусть рамка
// первого квеста появляется слева, как бы над квестом. Понимаешь, тогда мы сразу обратим внимание на то, и что делать, и где находятся
// квесты»): over the quests' column a container's air (ORG.C) above its first plate, flush with the column's edge on its side of the
// screen; where the column leaves it no room (or no column is drawn), as W2. Held `UI.pad` inside the screen. Measured in the real page
// (2026-12-12), W1 at 1280 x 960 covers the bottom of the rim, where the first job's mark stands when A lies south of HOME.
import { UI } from '../../src/uiGrid.js';
import { START } from '../../src/opening.js';
import { wrap } from '../../src/pilotPanel.js';
import { noteAction } from './clicks.js';
import { Win, INK, SIZES, ORG } from './organism.js';

export const START_WINDOW = Object.freeze({ size: 'XS', key: 'ENTER', words: 'GOT IT', away: 700, place: 'W4', lines: 6 });
export const START_PLACES = Object.freeze({
  W1: Object.freeze({ code: 'W1', name: 'LOW' }),
  W2: Object.freeze({ code: 'W2', name: 'SIDE' }),
  W3: Object.freeze({ code: 'W3', name: 'TOP' }),
  W4: Object.freeze({ code: 'W4', name: 'OVER QUESTS' }),
});

// The window's top left for its size `w` x `h`, the ship drawn at `ship` (px), its cross's reach `reach` (px from the ship's middle) and the
// quest list `board` as drawn this frame (labs/graphics/quest-list.js: its `box` from the head to the last plate, its plates' `boxes`), or
// null. Its frame on the plates' edge, not the box's (the head's key reaches a pad past it).
function placeOf(code, r, w, h, ship, reach, board) {
  const inside = (x, y) => ({ x: Math.max(UI.pad, Math.min(r.width - w - UI.pad, x)), y: Math.max(UI.pad, Math.min(r.height - h - UI.pad, y)) });
  const list = board?.box, edge = board?.boxes?.[0] ?? list;
  if (code === 'W4' && list && list.y - ORG.C - h >= UI.pad) {
    const leftSide = edge.x + edge.w / 2 < r.width / 2;
    return inside(leftSide ? edge.x : edge.x + edge.w - w, list.y - ORG.C - h);
  }
  if (code === 'W2' || code === 'W4') return inside(ship.x - reach - w, ship.y - h / 2);
  if (code === 'W3') return inside(ship.x - w / 2, ship.y - reach - h - 2 * UI.row);
  return inside(ship.x - w / 2, ship.y + reach + 2 * UI.row);
}

function layoutOf(r, label, at) {
  const win = new Win(r, { size: [SIZES[START_WINDOW.size][0], null], id: 'start' }), p = win.p;
  const lines = START.lines(label).flatMap((s, i) => (i ? ['', ...wrap(s, p.cols, START_WINDOW.lines)] : wrap(s, p.cols, START_WINDOW.lines)));
  win.fit(p.yb(lines.length - 1)).place(at);
  return { win, lines };
}

// Drawn: `label` A's name, `ship` where the ship is drawn (px) and `reach` its cross's, `quests` the quest list as drawn this frame, `place`
// a START_PLACES code. Returns the window's box.
export function drawStartWindow(r, label, { ship, reach, quests = null, place = START_WINDOW.place, onClose = null } = {}) {
  const { win, lines } = layoutOf(r, label, (w, h) => placeOf(place, r, w, h, ship, reach, quests)), p = win.p;
  win.sheet();
  win.head([['+ ', INK.purple], [START.title, INK.text]], { meta: [{ runs: [[label, INK.label]] }] });
  lines.forEach((s, k) => { if (s) win.text(s, p.cx, p.y(k), INK.text); });
  win.foot([{ key: START_WINDOW.key, words: START_WINDOW.words, id: 'key:start', tier: 'key' }], []);
  if (onClose) noteAction(win.box, onClose);
  return win.box;
}
