import { CONFIG } from './config.js';

// The screens of the second kind (SX, 2026-12-13: «наши шейдеры преобразовать в подборку из 4 разных типов. Настройка их, выбор
// более визуальная, с небольшими параметрами. Примерно как в Рагнароке», meaning the Extra Options window of his Ragnarok client,
// `rustnarok-client/src/ui/extra_options.rs`: a rail of effects, ready LOOKS that put them together, each effect a page of Off / On,
// a row of presets and a few sliders). Four types, any of them together, at first: TUBE (the CRT), TAPE (the VHS), PANEL (the LCD) and
// LENS (a wide lens, new here; the Ragnarok client's drone lens for a flat picture); PANEL went with the looks SX did not keep
// (2026-12-13: «убрать их»), three stay. A look is a preset of each type, or none.
//
// Drawn by one WebGL pass (src/glScreen.js): the frame copied into a texture costs Chromium nothing on the GPU (SX plays in Comet),
// measured 2026-12-13 on the M1 Pro at 3024 x 1964, the frame's interval 2.7 ms without, 2.8 with the copy and a shader; Firefox
// still pays for the copy (8.3 -> 16.7 ms), so it keeps the screens of src/display.js. The formulas are the ones the Ragnarok client
// ported from ours to WGSL (`rustnarok-client/src/post.rs`), with its fix kept: the CRT's glow and gain on curves, so nothing near
// white clips. No screen moves a colour (SX, 2026-10-02: «за цвет у нас цветовые гаммы решают»).
//
// This file is the pure half: the types, their parameters, presets and looks, and where the screen shows a point of the picture
// (`screenToSource`, `sourceToScreen`) so that the pointer answers where the player sees a thing. Lab only, `?screens=gl`.

// A parameter a player sees: 0..100 on its slider, `to` says what the shader reads.
const pct = (label, says, to) => ({ label, says, to });

export const FX_TYPES = Object.freeze({
  tube: {
    label: 'TUBE', says: 'A television: the glass bends, lines between the rows, light spilling round what is bright.',
    params: {
      curve: pct('CURVE', 'how much the glass bends', (v) => v / 100),
      scan: pct('SCANLINES', 'the dark rows between the lines', (v) => v / 100),
      glow: pct('GLOW', 'light spilling round what is bright', (v) => v / 100),
      mask: pct('MASK', "the screen's own pattern: dither or phosphor stripes, by the preset", (v) => v / 100),
    },
    presets: {
      PSX: { curve: 52, scan: 5, glow: 15, mask: 36, kind: 'dither', corner: 3, vignette: 8, bright: 14 },
      TRINITRON: { curve: 30, scan: 30, glow: 30, mask: 40, kind: 'grille', corner: 2, vignette: 14, bright: 12 },
      ARCADE: { curve: 90, scan: 55, glow: 50, mask: 30, kind: 'grille', corner: 5, vignette: 30, bright: 20 },
    },
  },
  tape: {
    label: 'TAPE', says: 'A videotape: the lines sway and tear, red parts from cyan, snow over it all.',
    params: {
      wobble: pct('WOBBLE', 'how far the lines sway', (v) => (v / 100) * 3),
      tracking: pct('TRACKING', 'the band that rolls down tearing the picture', (v) => v / 100),
      split: pct('SPLIT', 'red running right and parting from cyan at the sides', (v) => (v / 100) * 3),
      noise: pct('NOISE', 'snow over the picture', (v) => v / 100),
    },
    presets: {
      FRINGE: { wobble: 25, tracking: 10, split: 9, noise: 10, soft: 10, curve: 62, vignette: 56 },
      WORN: { wobble: 55, tracking: 28, split: 18, noise: 18, soft: 35, curve: 62, vignette: 56 },
      CLEAN: { wobble: 12, tracking: 0, split: 8, noise: 8, soft: 5, curve: 40, vignette: 30 },
    },
  },

  lens: {
    label: 'LENS', says: 'A wide lens over the screen: the middle near, the edges drawn in, colour parting at the rim.',
    params: {
      strength: pct('STRENGTH', 'how wide the lens: the middle nearer, the edges drawn in', (v) => (5 + (v / 100) * 45) * (Math.PI / 180)),
      circle: pct('CIRCLE', 'how much of the screen the lens fills: 100 keeps the corners', (v) => 0.55 + (v / 100) * 0.45),
      fringe: pct('FRINGE', 'colour parting toward the rim', (v) => v / 100),
    },
    presets: {
      WIDE: { strength: 50, circle: 100, fringe: 10, fade: 20 },
      FISHEYE: { strength: 100, circle: 100, fringe: 50, fade: 30 },
      BOWL: { strength: 90, circle: 50, fringe: 60, fade: 40 },
    },
  },
});
export const FX_TYPE_ORDER = Object.freeze(['tube', 'tape', 'lens']);

// The looks: each type's preset, or none of it. OFF is the game as it draws itself. The first three are the types alone, SX's own
// settings where he had them (TUBE PSX = CRT C1, TAPE FRINGE = VHS V1); the rest put them together, as the Ragnarok client's Looks
// page does. SX kept these five (2026-12-13), PANEL, DRONE FEED, FISHBOWL and HANDHELD out on his word, «убрать их». Of the five:
// «нравится ... но там очень много нойза и хроматической аберрации»: the tape's snow, tracking and red parting (FRINGE, WORN) and
// the lens's colour parting (WIDE) turned down.
export const FX_LOOKS = Object.freeze([
  { code: 'OFF', name: 'OFF', says: 'Every effect off: the game as it draws itself.', fx: {} },
  { code: 'TUBE', name: 'TUBE', says: "The game's tube as SX set it (CRT C1 PSX): a soft bend, a PlayStation's dither, faint lines and glow.", fx: { tube: 'PSX' } },
  { code: 'TAPE', name: 'TAPE', says: 'The tape as SX set it (VHS V1 FRINGE): lines sway, red parts from cyan at the sides.', fx: { tape: 'FRINGE' } },
  { code: 'LENS', name: 'LENS', says: 'A wide lens: the middle near, the edges drawn in.', fx: { lens: 'WIDE' } },
  { code: 'TRINITRON', name: 'TRINITRON', says: 'A flatter tube with phosphor stripes, deeper lines and more glow.', fx: { tube: 'TRINITRON' } },
  { code: 'LATE', name: 'LATE SHOW', says: 'A worn tape on an old television: the tape through the tube.', fx: { tube: 'PSX', tape: 'WORN' } },
]);
export const lookByFxCode = (code) => FX_LOOKS.find((l) => l.code === code) || null;

// The old screens' names, for the pause's DISPLAY row and the lab's switch while the old and the new stand side by side.
export const OLD_MODE_LOOK = Object.freeze({ crt: 'TUBE', vhs: 'TAPE', lcd: 'TUBE', flat: 'OFF' });

// A look's numbers as the shader reads them: every type's values (sliders and the preset's hidden ones), or null where it is off.
// `tweak` overrides a type's sliders by name, 0..100 (the settings' own values, once a window sets them).
export function lookSettings(look, tweak = {}) {
  const out = {};
  for (const type of FX_TYPE_ORDER) {
    const presetName = look?.fx?.[type];
    if (!presetName) { out[type] = null; continue; }
    const t = FX_TYPES[type], preset = { ...t.presets[presetName], ...(tweak[type] || {}) };
    const values = { preset: presetName };
    for (const [k, p] of Object.entries(t.params)) values[k] = p.to(preset[k]);
    for (const [k, v] of Object.entries(preset)) if (!(k in t.params)) values[k] = v;
    out[type] = values;
  }
  return out;
}

// The glass the picture is bent through: the tube's when the TUBE is on, else the tape's own, else none. As src/filmGradeScreen.js:
// CURVE 100 % is the tube of 2026-09-30 (CONFIG.crt.bend), its inset with it up to 100 %.
export function glassOf(fx) {
  const by = fx.tube ?? fx.tape;
  if (!by) return null;
  // The tube's CURVE is a slider (0..1 here), the tape's a number of its preset (a percent).
  const curve = fx.tube ? fx.tube.curve : fx.tape.curve / 100;
  return {
    bend: CONFIG.crt.bend * curve,
    inset: CONFIG.crt.inset * Math.min(1, curve),
    corner: (fx.tube?.corner ?? 3) / 100,
    vignette: (by.vignette ?? 0) / 100,
  };
}

// The lens's numbers: the rim's angle `theta`, the circle's radius `radius` and the source's reach `reach`, both in units of the
// picture's height, the focal length `focal` (the source's rim is the picture's half-diagonal: at CIRCLE 100 % the lens keeps the
// corners and only draws them in).
export function lensOf(fx, aspect) {
  if (!fx.lens) return null;
  const half = 0.5 * Math.hypot(aspect, 1);
  const theta = fx.lens.strength;
  return { theta, radius: half * fx.lens.circle, reach: half, focal: half / Math.tan(theta), fade: (fx.lens.fade ?? 0) / 100, fringe: fx.lens.fringe };
}

// Where a point of the screen (CSS px of a w x h canvas) shows the flat picture, in the same px; null where it shows black.
export function screenToSource(x, y, w, h, fx) {
  let sx = (x / w) * 2 - 1, sy = (y / h) * 2 - 1;
  const glass = glassOf(fx);
  if (glass) {
    const g = 1 + glass.inset;
    const fy = sy * (1 + glass.bend * sx * sx) * g;
    sx = sx * (1 + glass.bend * fy * fy) * g; sy = fy;
    if (Math.abs(sx) > 1 || Math.abs(sy) > 1) return null;
  }
  const aspect = w / h, lens = lensOf(fx, aspect);
  if (lens) {
    const qx = sx * 0.5 * aspect, qy = sy * 0.5, rho = Math.hypot(qx, qy);
    if (rho > lens.radius) return null;
    if (rho > 1e-9) {
      const rs = lens.focal * Math.tan((rho / lens.radius) * lens.theta);
      sx = ((qx / rho) * rs) / (0.5 * aspect); sy = ((qy / rho) * rs) / 0.5;
    }
  }
  return { x: ((sx + 1) / 2) * w, y: ((sy + 1) / 2) * h };
}

// The inverse: where the screen shows a point of the flat picture.
export function sourceToScreen(x, y, w, h, fx) {
  let fx_ = (x / w) * 2 - 1, fy = (y / h) * 2 - 1;
  const aspect = w / h, lens = lensOf(fx, aspect);
  if (lens) {
    const qx = fx_ * 0.5 * aspect, qy = fy * 0.5, rs = Math.hypot(qx, qy);
    if (rs > 1e-9) {
      const rho = (Math.atan(rs / lens.focal) / lens.theta) * lens.radius;
      fx_ = ((qx / rs) * rho) / (0.5 * aspect); fy = ((qy / rs) * rho) / 0.5;
    }
  }
  const glass = glassOf(fx);
  if (glass) {
    const g = 1 + glass.inset;
    const sx = fx_ / ((1 + glass.bend * fy * fy) * g);
    fy = fy / ((1 + glass.bend * sx * sx) * g); fx_ = sx;
  }
  return { x: ((fx_ + 1) / 2) * w, y: ((fy + 1) / 2) * h };
}
