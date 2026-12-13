// The first flight's keys (SX, 2026-10-21: «давай до того как пользователь открыл первую станцию и начал в нее вкладывать деньги, то вот
// эти пункты управления компактно написаны в левом верхнем углу», with his marks on the controls list: thrust, reverse, turn, brake, fire,
// jump, trick, the map, the pilot card and the way home). Shown while the opening has not had the pilot's first money in its ruin
// (src/opening.js beforeFirstMoney) and the ruins' tracker shows nothing (SX, 2026-10-22: «уже появилась шкала восстановления станции, но
// управление не пропало. Должно уже пропасть»), where the stations being built hang later; the rows the bindings table has for the mode and
// the hull (src/controls.js starterRows: SCOOTY JR. neither fires nor drifts). Since SX, 2026-12-13 a table in the top right corner under
// the wallet («копилку, инструкцию по управлению справа наверх ... сделай какой-то табличкой, знаешь, более конвенционально»): see
// STARTER_TABLE. A legend, not buttons: the caps answer no click (clicks.js unnoted). Presentation only: nothing here is read by the world.
import { ROLES } from '../../src/roles.js';
import { UI, uiMetrics } from '../../src/uiGrid.js';
import { starterRows, keyName, codeName } from '../../src/controls.js';
import { beforeFirstMoney } from '../../src/opening.js';
import { keycap, haloText, KEYCAP_PAD, keyMarkLeft } from './ui-parts.js';
import { unnoted } from './clicks.js';
import { keyTokens } from './swiss.js';
import { modernLines, MODERN } from './hud-modern.js';
import { radioSize } from './radio.js';
import { tr } from '../../src/lang.js';

export const starterKeysShown = (world, tracker = null) => beforeFirstMoney(world) && !tracker?.rows.length;
// How many rows the list has for the mode, the hull and the steering (hud-modern.js hangs the stations being built under them).
export const starterKeysRows = (scheme, can = null, steering = 'tank') => starterRows(scheme, can, steering).length;

const CAP = { ink: ROLES.textSecondary, reach: 0 };
// A key held now (SX, 2026-12-13: «они типа прозрачнее становятся, когда мы нажимаем, чтобы как будто отмечать в табличке контроля, что
// нажато сейчас»): its cap and letter fainter while it is down, and its row's words. `held`, the page's keys down by code (src/input.js `down`), each named as
// the caps write it (src/controls.js codeName).
const PRESSED = { ink: ROLES.textFaint, cap: ROLES.shadow, reach: 0 };
const pressedNow = (held, token) => { if (!held?.size) return false; for (const code of held) if (codeName(code) === token) return true; return false; };
const len = (s) => Array.from(s).length;
// A row's caps, from the left stroke of the first to the right stroke of the last (keycap: its letters, KEYCAP_PAD either side, the next
// letter a cell past the last's end and a pad).
function capsWidth(r, tokens) {
  let x = 0;
  for (let i = 0; i < tokens.length; i++) x += (i ? r.cellW - KEYCAP_PAD : 0) + len(tokens[i]) * r.cellW + 2 * KEYCAP_PAD;
  return x;
}
const cellWidth = (r, cell) => { const t = keyTokens(cell); return t ? capsWidth(r, t) : len(String(cell).trim()) * r.cellW; };

// The table (SX, 2026-12-13: «инструкцию по управлению ... сделай какой-то табличкой, знаешь, более конвенционально», and to the top right):
// a framed plate under the wallet's row, flush right on MODERN's side margin, at least as wide as the radio; its heading CONTROLS on a
// rule; a row each, the action's words on the left in the hint ink and its keys flush right as the column buttons draw theirs, a hairline
// between two rows. (A free list of caps and words in the top left corner until then.)
export const STARTER_TABLE = Object.freeze({ padX: 10, padY: 8, row: UI.row + 6, heading: 'CONTROLS' });
// The list for `scheme` (src/controls.js SCHEMES), the hull's `can` and the keys' `steering`; `place`, MODERN's top right corner
// (hud-modern.js `corner`): hung there as the stations being built hang (hangKeys), else the table. Returns the box it takes.
export function drawStarterKeys(r, { scheme, can = null, steering = 'tank', held = null }, place = null) {
  // (Their words in the pilot's language, src/lang.js tr; a key's letters as they are.)
  const rows = starterRows(scheme, can, steering).map(([cell, words]) => [keyTokens(cell) ? cell : tr(String(cell)), tr(words)]);
  if (!rows.length) return null;
  if (place) return hangKeys(r, rows, place, held);
  const T = STARTER_TABLE, m = uiMetrics(r), L = modernLines(r), cw = r.cellW, head = tr(T.heading);
  const keysW = Math.max(...rows.map(([cell]) => cellWidth(r, cell))), wordsW = Math.max(len(head), ...rows.map(([, w]) => len(w))) * cw;
  const w = Math.round(Math.max(radioSize(r).w, 2 * T.padX + wordsW + 2 * cw + keysW));
  const x = Math.round(r.width - MODERN.side - w), y = Math.round(L.keyRowT + L.ink.bottom + MODERN.c);
  const h = Math.round(2 * T.padY + T.row * (rows.length + 1));
  const ctx = r.ctx, line = (x0, y0, x1, y1, ink) => { ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  ctx.save(); ctx.lineWidth = 1;
  ctx.fillStyle = ROLES.backing; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = ROLES.structure; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  const rowY = (i) => y + T.padY + (i + 1) * T.row;       // the top of row i (the heading is row -1)
  line(x + 0.5, Math.round(rowY(0)) + 0.5, x + w - 0.5, Math.round(rowY(0)) + 0.5, ROLES.structure);
  for (let i = 1; i < rows.length; i++) line(x + T.padX, Math.round(rowY(i)) + 0.5, x + w - T.padX, Math.round(rowY(i)) + 0.5, ROLES.shadow);
  ctx.restore();
  const textAt = (top) => Math.round(top + (T.row - UI.row) / 2 + m.textY);
  unnoted(() => {
    haloText(r, head, x + T.padX - m.capLeft, textAt(rowY(-1)), ROLES.textSecondary);
    rows.forEach(([cell, words], i) => {
      const ty = textAt(rowY(i)), tokens = keyTokens(cell), right = x + w - T.padX;
      haloText(r, words, x + T.padX - m.capLeft, ty, ROLES.textHint);
      if (tokens) {
        let kx = right - capsWidth(r, tokens) + KEYCAP_PAD;
        for (const t of tokens) kx = keycap(r, t, kx, ty, CAP) + KEYCAP_PAD;
      } else haloText(r, String(cell).trim(), right - cellWidth(r, cell), ty, ROLES.textSecondary);
    });
  });
  return { x, y, w, h };
}

// MODERN's top right corner (SX, 2026-12-13: «Про внешнюю табличку нужно убрать у контроля ... контроль должен висеть вот по той же логике,
// и как будут висеть и статистика оплаты планеты, и как слева висят квесты. Также все выровнено»): no frame, no backing, no rules; the
// heading as the stations' B row and the quests' R row stand, its key (? opens the controls list) and CONTROLS in the hint ink on the top
// line at the column's left end; the rows hung under it from the stations' first row down, a keycap's line apart, each the action's words
// flush left on the column's left edge and its keys flush right on its right edge.
const HANG = Object.freeze({ pitch: UI.row + 6 });
function hangKeys(r, rows, place, held = null) {
  const m = uiMetrics(r), cw = r.cellW, key = keyName('help'), head = tr(STARTER_TABLE.heading);
  const keysW = Math.max(...rows.map(([cell]) => cellWidth(r, cell))), wordsW = Math.max(...rows.map(([, w]) => len(w))) * cw;
  // As wide as the column, or wider to the left when a row needs it (the right edge stays the screen's margin).
  const x1 = place.x1, x0 = Math.min(place.x0, Math.round(x1 - (wordsW + 2 * cw + keysW)));
  const y = place.rowTop + m.textY, capX = Math.round(keyMarkLeft(r, x0 + m.capLeft) - 0.5) + KEYCAP_PAD;
  const top = place.rowsTop + (HANG.pitch - UI.row) / 2;
  unnoted(() => {
    const next = keycap(r, key, capX, y, { ink: ROLES.textSecondary, reach: 0 });
    haloText(r, head, next, y, ROLES.textHint);
    rows.forEach(([cell, words], i) => {
      const ty = Math.round(top + i * HANG.pitch + m.textY), tokens = keyTokens(cell);
      const down = !!tokens && tokens.some((t) => pressedNow(held, t));
      haloText(r, words, x0 - m.capLeft, ty, down ? ROLES.textFaint : ROLES.textHint);
      if (tokens) {
        let kx = x1 - capsWidth(r, tokens) + KEYCAP_PAD;
        for (const t of tokens) kx = keycap(r, t, kx, ty, pressedNow(held, t) ? PRESSED : CAP) + KEYCAP_PAD;
      } else haloText(r, String(cell).trim(), x1 - cellWidth(r, cell), ty, ROLES.textSecondary);
    });
  });
  const bottom = Math.round(place.rowsTop + rows.length * HANG.pitch);
  return { x: x0 - KEYCAP_PAD, y: Math.round(place.rowTop - KEYCAP_PAD), w: x1 - x0 + 2 * KEYCAP_PAD, h: bottom - Math.round(place.rowTop - KEYCAP_PAD) };
}
