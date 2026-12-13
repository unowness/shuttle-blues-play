import { FX_LOOKS, FX_TYPES, FX_TYPE_ORDER, OLD_MODE_LOOK, lookByFxCode, lookSettings, glassOf, lensOf, screenToSource, sourceToScreen } from './screenFx.js';

// The screens of the second kind (src/screenFx.js says what and why), drawn by one WebGL2 pass over the finished frame. The face is
// src/display.js's: render(), project(), unproject(), enabled, mode, setMode(), next(), so the page talks to either. Lab only,
// `?screens=gl`; `?screen=LATE` starts on a look by its code.
//
// Each frame: the game's canvas copied into a texture (on the GPU in Chromium), mipmapped when the tube glows (the glow is the picture
// read at a coarse level), then one fragment shader: the glass (tube or tape) and the tape's swaying lines bend where a screen point
// reads; the lens remaps it; the tape's softness and colour split and the lens's fringe read the picture; the tube's glow, gain,
// lines and mask and the snow are laid; the veil (rounded corners, vignette) last. (The PANEL type, the LCD's cells and smear, went on
// SX's word, 2026-12-13: «убрать их».)
// Colours stay as the canvas has them (encoded), as src/filmGradeScreen.js works: the shader moves no hue.

const VERT = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSrc;
uniform vec2 uSize;      // the canvas in device px
uniform vec2 uCss;       // the canvas in CSS px
uniform float uDpr, uTime, uFrame;
uniform float uGlass, uBend, uInset, uCorner, uVignette;
uniform float uLens, uTheta, uRadius, uFocal, uFade, uLensFringe;
uniform float uTape, uWobble, uTracking, uSplit, uSoft, uNoise;
uniform float uTube, uScan, uGlow, uMask, uMaskKind, uBright;
out vec4 outColor;

const float PI = 3.14159265;

float hash(float a, float b, float c) {
  uint v = uint(int(a)) * 747796405u + uint(int(b)) * 2891336453u + uint(int(c)) * 1181783497u + 2654435769u;
  v = v ^ (v >> 16u); v = v * 2246822519u; v = v ^ (v >> 13u); v = v * 3266489917u; v = v ^ (v >> 16u);
  return float(v) / 4294967295.0;
}

// The picture at frame px p (y down), black outside it.
vec3 pic(vec2 p) {
  if (p.x < 0.0 || p.y < 0.0 || p.x > uSize.x || p.y > uSize.y) return vec3(0.0);
  return textureLod(uSrc, p / uSize, 0.0).rgb;
}

// Softened along the line (the tape).
vec3 soft(vec2 p, float spread) {
  if (spread <= 0.01) return pic(p);
  vec2 d = vec2(spread * 0.5, 0.0);
  return 0.25 * pic(p - d) + 0.5 * pic(p) + 0.25 * pic(p + d);
}

// Where the lens shows frame px p from: rho scaled by k (the fringe's channels).
vec2 lensAt(vec2 p, float k) {
  if (uLens < 0.5) return p;
  float aspect = uSize.x / uSize.y;
  vec2 q = (p / uSize - 0.5) * vec2(aspect, 1.0);
  float rho = length(q) * k;
  if (rho < 1e-6) return p;
  float th = min(rho / uRadius * uTheta, uTheta * 1.1);
  vec2 s = normalize(q) * uFocal * tan(th) / vec2(aspect, 1.0);
  return (s + 0.5) * uSize;
}

// The veil's black (0..1) at frame point f (-1..1): rounded corners and the vignette eased in from 200 points of each edge.
float veil(vec2 f, float corner, float vignette, vec2 pixel) {
  vec2 wh = uSize;
  float r = corner * min(wh.x, wh.y);
  float qx = abs(f.x) * wh.x * 0.5 - (wh.x * 0.5 - r);
  float qy = abs(f.y) * wh.y * 0.5 - (wh.y * 0.5 - r);
  float cover = 1.0;
  if (qx > 0.0 || qy > 0.0) {
    float d = (qx > 0.0 && qy > 0.0) ? length(vec2(qx, qy)) - r : max(qx, qy) - r;
    cover = clamp(0.5 - d, 0.0, 1.0);
  }
  float e = 1.0 - sqrt(1.0 - vignette);
  vec2 reach = min(vec2(1.0), 200.0 / (uCss * 0.5));
  vec2 u = clamp((abs(f) - (1.0 - reach)) / reach, vec2(0.0), vec2(1.0));
  float vig = 1.0 - (1.0 - e * u.x * u.x) * (1.0 - e * u.y * u.y);
  float a = 1.0 - cover * (1.0 - vig);
  float n = fract(52.9829189 * fract(0.06711056 * pixel.x + 0.00583715 * pixel.y));
  return min(1.0, floor(a * 255.0 + n) / 255.0);
}

const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

void main() {
  vec2 screen = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 pixel = floor(screen);
  vec2 f = screen / uSize * 2.0 - 1.0;
  // The glass: the flat picture this screen point shows.
  if (uGlass > 0.5) {
    float g = 1.0 + uInset;
    float fy = f.y * (1.0 + uBend * f.x * f.x) * g;
    f = vec2(f.x * (1.0 + uBend * fy * fy) * g, fy);
    if (abs(f.x) > 1.0 || abs(f.y) > 1.0) { outColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  }
  vec2 p = (f + 1.0) * 0.5 * uSize;
  float dpr = uDpr, t = uTime, frame = uFrame;
  // The tape's lines: each slice of 2 points sways, tears in the rolling band, drags at the head switch; the picture jumps.
  vec2 q = p;
  float bandTop = 0.0, band = 0.0;
  if (uTape > 0.5) {
    float slice = max(2.0, floor(2.0 * dpr + 0.5));
    float row = floor(p.y / slice), y0 = row * slice;
    band = (34.0 + 60.0 * uTracking) * dpr;
    bandTop = fract(t / 8.5) * (uSize.y + 2.0 * band) - band;
    float head = 7.0 * dpr, dx = 0.0;
    if (uWobble > 0.0) dx += uWobble * dpr * (0.6 * sin(y0 * 0.018 / dpr + t * 6.1) * (0.55 + 0.45 * sin(t * 0.83)) + 0.4 * (hash(frame, row, 1.0) * 2.0 - 1.0));
    if (uTracking > 0.0 && y0 >= bandTop && y0 < bandTop + band) {
      float v = (y0 - bandTop) / band;
      dx += uTracking * 26.0 * dpr * sin(PI * v) * (0.55 * sin(v * 19.0 + t * 31.0) + 0.45 * (hash(frame, row, 2.0) * 2.0 - 1.0));
    }
    if (uTracking > 0.0 && y0 >= uSize.y - head) dx += (5.0 + 10.0 * uTracking) * dpr * ((y0 - (uSize.y - head)) / head) + hash(frame, row, 3.0) * 2.0 * dpr;
    float jump = (uTracking > 0.0 && mod(t, 6.3) < 0.09) ? floor(3.0 * uTracking * dpr + 0.5) : 0.0;
    q = vec2(p.x - floor(dx * 2.0 + 0.5) / 2.0, p.y - jump);
  }
  // The lens's rim.
  float edge = 1.0, vignetteLens = 1.0, r01 = 0.0;
  if (uLens > 0.5) {
    float aspect = uSize.x / uSize.y;
    float rho = length((q / uSize - 0.5) * vec2(aspect, 1.0));
    float w = max(uFade * 0.12 * uRadius, 1e-4);
    edge = 1.0 - smoothstep(uRadius - w, uRadius, rho);
    if (edge <= 0.0) { outColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    float c = cos(rho / uRadius * uTheta);
    vignetteLens = mix(1.0, c * c * c * c, uFade * 0.6);
    r01 = clamp(rho / uRadius, 0.0, 1.0);
  }
  // The colour: red apart by the tape's split, the three apart by the lens's fringe.
  float spread = uTape > 0.5 ? uSoft * 3.0 * dpr : 0.0;
  vec2 red = q;
  if (uTape > 0.5 && uSplit > 0.0) {
    float k = 2.0 * uSplit * dpr / uSize.x;
    red = (vec2(q.x - uSplit * dpr, q.y) - uSize * 0.5) / (1.0 + k) + uSize * 0.5;
  }
  float kf = uLens > 0.5 ? 0.015 * uLensFringe * r01 * r01 : 0.0;
  vec3 c;
  if (kf <= 0.0 && red == q) c = soft(lensAt(q, 1.0), spread);
  else c = vec3(soft(lensAt(red, 1.0 - kf), spread).r, soft(lensAt(q, 1.0), spread).g, soft(lensAt(q, 1.0 + kf), spread).b);
  c *= vignetteLens * edge;
  // The tube: glow laid as a screen, the gain on a curve (nothing near white clips), lines bent with the glass, the mask fixed to the
  // screen.
  if (uTube > 0.5) {
    if (uGlow > 0.0) {
      vec2 at = lensAt(q, 1.0) / uSize;
      vec3 g = 0.5 * (textureLod(uSrc, at, 2.5 + log2(dpr)).rgb + textureLod(uSrc, at, 3.5 + log2(dpr)).rgb);
      c = 1.0 - (1.0 - c) * (1.0 - 0.5 * uGlow * g);
    }
    c = 1.0 - pow(max(1.0 - c, vec3(0.0)), vec3(1.0 + uBright));
    float period = max(3.0, floor(3.0 * dpr + 0.5)), dark = max(1.0, floor(period * 0.5 + 0.5));
    if (mod(floor(p.y), period) >= period - dark) c *= 1.0 - uScan * 0.6;
    if (uMaskKind < 0.5) {
      float dot = max(1.0, floor(dpr + 0.5));
      ivec2 cell = ivec2(mod(floor(pixel / dot), 4.0));
      c *= 1.0 - uMask * 0.5 * (BAYER[cell.y * 4 + cell.x] + 0.5) / 16.0;
    } else if (mod(pixel.x, 3.0) == 2.0) c *= 1.0 - uMask * 0.5;
  }
  // Snow, fixed to the tape.
  if (uTape > 0.5 && uNoise > 0.0) {
    vec2 cell = floor(p);
    if (hash(cell.x + frame * 131.0, cell.y + frame * 71.0, 4.0) < 0.012) {
      float d = (120.0 + hash(cell.x, cell.y, frame) * 135.0) / 255.0;
      float add = d * uNoise * 0.55;
      if (uTracking > 0.0 && p.y >= max(0.0, bandTop) && p.y < max(0.0, bandTop) + band) add += d * min(1.0, uTracking * 0.9);
      c = min(c + add, vec3(1.0));
    }
  }
  if (uGlass > 0.5 || uVignette > 0.0 || uCorner > 0.0) c *= 1.0 - veil(f, uCorner, uVignette, pixel);
  outColor = vec4(c, 1.0);
}`;

// Whether this browser can draw them.
export function glScreenSupported(doc = globalThis.document) {
  try { return !!doc?.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

export class GlDisplay {
  constructor(source, { doc = globalThis.document, now = () => performance.now(), start = 'TUBE' } = {}) {
    this.source = source;
    this.doc = doc;
    this.now = now;
    this.mode = 'OFF';
    this.picks = {};
    this.tweak = {};
    this.fx = lookSettings(null);
    this.available = glScreenSupported(doc);
    this.error = this.available ? null : 'no webgl2';
    this.gl = null;
    this.frame = 0;
    // Nothing of the page's pixel ratio gives way for these screens: the copy is the GPU's (src/display.js's lowers it).
    this.pixelBudget = Infinity;
    // The choice is kept under a key of its own (src/prefs.js screen, through `keep`), never the old display's: V shows a plate, no toast.
    this.transient = true;
    this.keep = null;
    this.startLook = start;
  }

  get enabled() { return this.mode !== 'OFF'; }
  get look() { return lookByFxCode(this.mode); }
  labelOf(mode = this.mode) { return lookByFxCode(mode)?.name ?? mode; }

  // A look put on whole: its presets, no slider moved.
  setMode(mode) {
    if (OLD_MODE_LOOK[mode]) mode = OLD_MODE_LOOK[mode];
    if (!lookByFxCode(mode)) mode = lookByFxCode(this.startLook) ? this.startLook : 'TUBE';
    this.picks = { ...lookByFxCode(mode).fx };
    this.tweak = {};
    return this.apply();
  }

  // One type's preset, or none of it (`null`): the look becomes the one these picks make, or CUSTOM. Its sliders start from the preset.
  setPreset(type, preset) {
    if (!FX_TYPES[type]) return this.mode;
    if (preset && FX_TYPES[type].presets[preset]) this.picks[type] = preset; else delete this.picks[type];
    delete this.tweak[type];
    return this.apply();
  }

  // One slider of a type that is on, 0..100.
  setParam(type, key, value) {
    if (!this.picks?.[type] || !FX_TYPES[type].params[key]) return this.mode;
    (this.tweak[type] ??= {})[key] = Math.max(0, Math.min(100, Math.round(value)));
    return this.apply();
  }
  paramValue(type, key) {
    const preset = this.picks?.[type];
    return this.tweak?.[type]?.[key] ?? (preset ? FX_TYPES[type].presets[preset][key] : 0);
  }
  // The sliders back to their presets.
  resetParams() { this.tweak = {}; return this.apply(); }

  // What a browser keeps of it (src/prefs.js screen): the look, and the picks and sliders when set by hand.
  state() {
    const tweaked = Object.values(this.tweak ?? {}).some((t) => t && Object.keys(t).length);
    return this.mode === 'CUSTOM' || tweaked ? { look: this.mode, picks: { ...this.picks }, tweak: JSON.parse(JSON.stringify(this.tweak)) } : { look: this.mode };
  }
  // Put back what was kept; anything this build does not know is dropped (a type, a preset, a slider), and a known look is taken whole.
  restore(kept) {
    if (!kept) return this.mode;
    if (!kept.picks) return this.setMode(lookByFxCode(kept.look) ? kept.look : this.startLook);
    const picks = {}, tweak = {};
    for (const t of FX_TYPE_ORDER) {
      const p = kept.picks?.[t];
      if (typeof p === 'string' && FX_TYPES[t].presets[p]) picks[t] = p;
      for (const [k, v] of Object.entries(kept.tweak?.[t] ?? {})) {
        if (picks[t] && FX_TYPES[t].params[k] && Number.isFinite(v)) (tweak[t] ??= {})[k] = Math.max(0, Math.min(100, Math.round(v)));
      }
    }
    this.picks = picks; this.tweak = tweak;
    return this.apply();
  }

  apply() {
    const any = Object.keys(this.picks).length > 0;
    if (!this.available) { this.picks = {}; this.tweak = {}; }
    if (any && this.available && !this.gl) {
      try { this.make(); } catch (error) { this.available = false; this.error = error?.message || 'no webgl2'; this.picks = {}; this.tweak = {}; }
    }
    const tweaked = Object.values(this.tweak).some((t) => t && Object.keys(t).length);
    const same = (look) => FX_TYPE_ORDER.every((t) => (look.fx[t] ?? null) === (this.picks[t] ?? null));
    this.mode = !Object.keys(this.picks).length ? 'OFF' : (!tweaked && FX_LOOKS.find(same)?.code) || 'CUSTOM';
    this.fx = lookSettings({ fx: this.picks }, this.tweak);
    if (this.canvas) this.canvas.style.display = this.enabled ? 'block' : 'none';
    this.keep?.(this.state());
    return this.mode;
  }

  next(by = 1) {
    const i = FX_LOOKS.findIndex((l) => l.code === this.mode);
    return this.setMode(FX_LOOKS[((i + by) % FX_LOOKS.length + FX_LOOKS.length) % FX_LOOKS.length].code);
  }

  make() {
    const doc = this.doc;
    const canvas = doc.createElement('canvas');
    canvas.id = 'gl-screen';
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0', zIndex: '1', pointerEvents: 'none', display: 'none' });
    doc.body.appendChild(canvas);
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('no webgl2');
    const shader = (type, text) => {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const program = (frag) => {
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    this.main = program(FRAG);
    this.vao = gl.createVertexArray();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.canvas = canvas;
    this.gl = gl;
  }

  // Once a frame, after everything else has been drawn.
  render() {
    const { gl, source, fx } = this;
    if (!gl || !this.enabled) return;
    const w = source.width, h = source.height;
    if (!w || !h) return;
    const canvas = this.canvas;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const cssW = source.clientWidth || parseFloat(source.style.width) || w, cssH = source.clientHeight || parseFloat(source.style.height) || h;
    if (source.style.width && canvas.style.width !== source.style.width) canvas.style.width = source.style.width;
    if (source.style.height && canvas.style.height !== source.style.height) canvas.style.height = source.style.height;

    const glows = !!fx.tube && fx.tube.glow > 0;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (glows) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, glows ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);

    const { p, u } = this.main;
    gl.useProgram(p);
    gl.bindVertexArray(this.vao);
    const set = (name, v) => { if (u[name]) gl.uniform1f(u[name], v); };
    gl.uniform1i(u.uSrc, 0);
    gl.uniform2f(u.uSize, w, h);
    gl.uniform2f(u.uCss, cssW, cssH);
    set('uDpr', w / cssW); set('uTime', this.now() / 1000); set('uFrame', this.frame++ % 100000);
    const glass = glassOf(fx), lens = lensOf(fx, w / h);
    set('uGlass', glass ? 1 : 0); set('uBend', glass?.bend ?? 0); set('uInset', glass?.inset ?? 0);
    set('uCorner', glass?.corner ?? 0);
    set('uVignette', glass?.vignette ?? 0);
    set('uLens', lens ? 1 : 0); set('uTheta', lens?.theta ?? 1); set('uRadius', lens?.radius ?? 1); set('uFocal', lens?.focal ?? 1);
    set('uFade', lens?.fade ?? 0); set('uLensFringe', lens?.fringe ?? 0);
    set('uTape', fx.tape ? 1 : 0); set('uWobble', fx.tape?.wobble ?? 0); set('uTracking', fx.tape?.tracking ?? 0);
    set('uSplit', fx.tape?.split ?? 0); set('uSoft', (fx.tape?.soft ?? 0) / 100); set('uNoise', fx.tape?.noise ?? 0);
    set('uTube', fx.tube ? 1 : 0); set('uScan', fx.tube?.scan ?? 0); set('uGlow', fx.tube?.glow ?? 0);
    set('uMask', fx.tube?.mask ?? 0); set('uMaskKind', fx.tube?.kind === 'grille' ? 1 : 0); set('uBright', (fx.tube?.bright ?? 0) / 100);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Where the screen shows a point of the flat canvas, in CSS px: the identity when off.
  project(x, y) {
    if (!this.enabled) return { x, y };
    const { source } = this;
    return sourceToScreen(x, y, source.clientWidth || source.width, source.clientHeight || source.height, this.fx);
  }

  // A pointer on the screen, in the flat canvas's px; a point the screen shows black answers nowhere.
  unproject(x, y) {
    if (!this.enabled) return { x, y };
    const { source } = this;
    return screenToSource(x, y, source.clientWidth || source.width, source.clientHeight || source.height, this.fx) ?? { x: -1e4, y: -1e4 };
  }
}
