// The lab's plate for the screens of the second kind (src/glScreen.js, `?screens=gl`): which look is on, of how many, and what it
// is, at each V. An element over the page, as the feel deck's plate is (labs/graphics/feel-switches.js): nothing of it is drawn on
// the game's canvas, so no screen bends it. It stands on the right, the feel deck's on the left.
import { FX_LOOKS, lookByFxCode, FX_TYPE_ORDER, FX_TYPES } from '../../src/screenFx.js';

const PLATE = { right: 16, pop: 900, says: 7000, rest: 0.6 };

export function showScreenPlate(game) {
  const doc = globalThis.document, crt = game.crt;
  if (!doc?.body || !crt) return;
  if (!game.screenPlate) {
    const el = doc.createElement('div'), head = doc.createElement('div'), says = doc.createElement('div');
    el.id = 'screen-plate';
    Object.assign(el.style, { position: 'fixed', right: `${PLATE.right}px`, top: '50%', transform: 'translateY(-50%)', transformOrigin: 'right center',
      zIndex: '50', pointerEvents: 'none', padding: '10px 14px', background: 'rgba(0, 0, 0, 0.78)', color: '#fff', maxWidth: '360px',
      font: '600 15px/1.3 "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace', letterSpacing: '0.06em', whiteSpace: 'pre' });
    Object.assign(says.style, { marginTop: '8px', font: '400 11px/1.6 "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
      color: 'rgba(255, 255, 255, 0.72)', whiteSpace: 'pre-wrap' });
    el.appendChild(head); el.appendChild(says); doc.body.appendChild(el);
    game.screenPlate = { el, head, says };
  }
  const look = lookByFxCode(crt.mode), at = FX_LOOKS.indexOf(look);
  const { el, head, says } = game.screenPlate;
  head.textContent = look ? `SCREEN ${at + 1}/${FX_LOOKS.length}   ${look.name}   V` : `SCREEN   ${crt.mode}   V`;
  const picks = crt.picks ?? look?.fx ?? {};
  const parts = FX_TYPE_ORDER.filter((t) => picks[t]).map((t) => `${FX_TYPES[t].label} ${picks[t]}`);
  says.textContent = [look?.says ?? 'Put together by hand.', parts.length ? parts.join(' + ') : 'no screen'].join('\n');
  el.animate?.([{ transform: 'translateY(-50%) scale(1.5)' }, { transform: 'translateY(-50%) scale(1)' }], { duration: PLATE.pop, easing: 'ease-out' });
  says.animate?.([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.8 }, { opacity: PLATE.rest, offset: 1 }], { duration: PLATE.says, fill: 'forwards' });
}
