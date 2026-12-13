import { CONFIG } from './config.js';
import { clamp, TAU, easeOutQuad } from './util.js';
import { CHASSIS, LAB, resolveChassis, DEFAULT_CHASSIS, dangerSpeedOf, thrustShare, bodyRadius, drawnReach, flownChassis, turnStopOf,
  swingShare } from './chassis.js';

export class Ship {
  constructor(model, chassisId = DEFAULT_CHASSIS) {
    this.chassis = resolveChassis(chassisId);
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;   // screen coords: -PI/2 points up
    this.angVel = 0;
    this.thrusting = false;
    this.retroing = false;
    this.cooldown = 0;
    this.alive = true;
    this.respawnIn = 0;
    this.invuln = CONFIG.ship.invulnTime;
    // 1 right after touching a planet's orbit, easing to 0 (World.stepOrbits).
    this.jolt = 0;
    // Engine spool, 0..1, forward and retro (src/chassis.js). Physics state,
    // not presentation: src/helm.js reads both for the lab's THR/RET gauge
    // but never writes them.
    this.spool = 0;
    this.retroSpool = 0;
    // Share of engine authority the fuel allows: 1, or CONFIG.fuel.limp on an
    // empty tank. The world sets it (World.step); nothing here burns fuel.
    this.limp = 1;
    // The towed cargo's share of the top speed (CONFIG.cargo.sizes `top`): 1 with
    // nothing in tow; the world sets it (World.step). Its mass pulls on the hull
    // through the tether (src/tow.js), not through this.
    this.loadTop = 1;
    // The top a cup of coffee gives while it works (CONFIG.coffee.top, u/s), 0 without one; the world sets it (src/stationService.js
    // stepCoffee). `boosted` the chassis so boosted, made again only when either changes.
    this.boostTop = 0;
    // The top a damaged engine holds the hull to (CONFIG.quests.opening.damagedTop, u/s), 0 without one: the opening's first leg (src/opening.js
    // damagedTop; the world sets it). It holds whatever a cup of coffee gives.
    this.capTop = 0;
    this.boosted = null;
    // Speed let past the top, u/s, draining at `surgeFall` u/s a second: a stomp's spring out of its hollow (src/trick.js springOut,
    // the flight's feel's TRICKS); 0 between stomps.
    this.surge = 0;
    this.surgeFall = 0;
    // The gravity on the hull this step, u/s^2 (src/shipStep.js sets it): the push's curve keeps enough to climb out (thrustShare).
    this.pull = 0;
    // The speed the engine's forward push gave this step (u/s, along the nose, before the drag; 0 off the throttle): the drift's glide
    // keeps its gain under what flying straight would gain with it (src/drift.js stepGlide).
    this.push = 0;
    // Seconds before a black hole can take the ship again after throwing it out.
    this.holeGrace = 0;
    // The hole throwing the ship out, until it is clear of it (src/holeRim.js stepHoleExit), or null.
    this.holeOut = null;
    this.turnInput = 0;
    // How long the turn has been held one way, s, through the last step, signed by its side (+ the right), 0 with none: what CONTROL's
    // swing of the nose comes in by (src/chassis.js CONTROL, a lab lever; Ship.step). Never saved: a turn lasts seconds.
    this.turnHeld = 0;
    this.braking = false;
    this.flamePhase = 0;
    this.animating = false;
    this.wasAnimating = false;
    this.animCursor = 0;
    this.frameTimer = 0;
    this.setModel(model);
  }

  setChassis(chassisId) {
    this.chassis = resolveChassis(chassisId);
  }

  setModel(model) {
    this.model = model;
    this.metrics = null;
    this.animCursor = 0;
    this.frameTimer = 0;
    this.wasAnimating = false;
  }

  // Frame 0 (or whichever the file marks active) is the idle pose. The rest
  // are an exhaust loop that runs while a direction key is held.
  get frameCells() {
    const m = this.model;
    if (!m.frames || m.frames.length < 2) return m.cells;
    if (!this.animating) return m.frames[m.idleFrame];
    return m.frames[m.loop[this.animCursor % m.loop.length]];
  }

  stepAnimation(dt) {
    const m = this.model;
    if (!m.frames || m.frames.length < 2) return;
    if (!this.animating) {
      this.frameTimer = 0;
      this.animCursor = 0;
      return;
    }
    if (!this.wasAnimating) { this.animCursor = 0; this.frameTimer = 0; return; }
    const spf = 1 / m.fps;
    this.frameTimer += dt;
    while (this.frameTimer >= spf) {
      this.frameTimer -= spf;
      this.animCursor = (this.animCursor + 1) % m.loop.length;
    }
  }

  // Drawing metrics only. Cell size comes from the renderer's measured font, so
  // everything produced here is presentation. Collision size and weapon reach
  // deliberately do not appear: they come from the chassis, in world units.
  measureDrawing(cellW, cellH) {
    const s = this.model.scale;
    this.metrics = { w: cellW * s, h: cellH * s };
    return this.metrics;
  }

  // The hull's body: the chassis's, or the one its table gives the drawing worn (src/chassis.js LOOK_BODIES: the STANDARD in a look of
  // its own, MODERN or SCOOTY JR.). Every reader of what the ship meets asks here (contacts, pickups, a pirate's aim, the warning ahead,
  // and a cue that shows one of those: a mine's ring), so the worn look's body is the one that meets.
  get radius() { return bodyRadius(this.chassis, this.model?.id); }
  // How far the drawing worn reaches from the pivot, u (src/chassis.js drawnReach): what the drawing is laid out by (the jump's lift and
  // the shade under it, the smoke and the wake off the hull, where a chip breaks off, a hint's and a menu's place by it). The body's
  // own number today; a body tried in the lab (`?body=`) or taken later moves `radius` and leaves this, so nothing drawn shifts.
  get drawnReach() { return drawnReach(this.chassis, this.model?.id); }
  // What the drawing worn adds to the chassis's body, u (0 for SX's ship and every hull without a row): the cargo's reach follows it.
  get bodyExtra() { return this.radius - this.chassis.colliderRadius; }

  // How far the drawing reaches behind the pivot, in pixels. Presentation
  // only: things attached to the tail are drawn from here, but nothing that
  // decides play may read it, because it changes with the artwork.
  drawnRear() {
    const m = this.metrics || { h: 14 };
    let rear = 0;
    for (const c of this.frameCells) if (c.y > rear) rear = c.y;
    return (rear + 0.5) * m.h;
  }
  // How far the drawing reaches to either side of the pivot, in pixels (presentation only, as drawnRear: the suitcase is clamped there).
  drawnSide() {
    const m = this.metrics || { w: 9 };
    let side = 0;
    for (const c of this.frameCells) if (Math.abs(c.x) > side) side = Math.abs(c.x);
    return (side + 0.5) * m.w;
  }
  // Rotation that maps model space (art points up) onto the heading.
  get facing() { return this.angle + Math.PI / 2 + this.model.baseRotation; }

  // The chassis itself, or the profile its look flies with (src/chassis.js LOOK_FLIGHT: the STANDARD in CLIPPER): no allocation per step,
  // and no path by which a model file reaches these numbers (a look reaches them only through a row the chassis wrote). A cup of coffee (`boostTop`) raises its top to that, its push grown in the same share (SX, 2026-10-23:
  // «давай при кофе просто увеличивать до 1280»), so every reader of the top (the danger speed, the gauges, the reverse) follows; the turn
  // and the brakes are the chassis's; a hull already as fast keeps its own. A damaged engine (`capTop`) holds the top under it, its push lower
  // in the same share, so the first leg flies the same curve, slower.
  params() {
    const c = flownChassis(this.chassis, this.model?.id);
    let top = this.boostTop > c.maxSpeed ? this.boostTop : c.maxSpeed;
    if (this.capTop > 0 && this.capTop < top) top = this.capTop;
    if (top === c.maxSpeed) return c;
    const b = this.boosted;
    if (b?.of === c && b.top === top) return b.profile;
    const k = top / c.maxSpeed;
    this.boosted = { of: c, top, profile: Object.freeze({ ...c, thrust: c.thrust * k, maxSpeed: top }) };
    return this.boosted.profile;
  }

  step(dt, input) {
    const P = this.params();
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.push = 0;
    if (this.surge > 0) this.surge = Math.max(0, this.surge - this.surgeFall * dt);

    if (!this.alive) {
      this.respawnIn -= dt;
      this.thrusting = false;
      this.animating = false;
      this.wasAnimating = false;
      this.spool = 0;
      this.retroSpool = 0;
      this.turnHeld = 0;
      return;
    }

    // What the pilot asks of the ship this step, for its drawing only (the lab's
    // thrusters and cockpit glass, labs/graphics/ship-motion.js): nothing in the
    // flight reads these.
    this.turnInput = input.turn;
    this.braking = !!input.damp;

    // W, A, S or D all drive the exhaust animation.
    this.wasAnimating = this.animating;
    this.animating = input.thrust || input.retro || input.turn !== 0;
    this.stepAnimation(dt);

    // A jolted hull answers weakly: turn and thrust authority drop toward the
    // chassis grips and come back as `jolt` fades. At jolt 0 both factors are
    // exactly 1, so ordinary flight is unchanged bit for bit.
    const j = Math.min(1, this.jolt);
    const turnGrip = j > 0 ? 1 - (1 - P.joltTurnGrip) * j : 1;
    const thrustGrip = j > 0 ? 1 - (1 - P.joltThrustGrip) * j : 1;

    // Turning eases into its rate instead of snapping, so A/D taps read as
    // nudges rather than teleports. Out of it the nose eases at the hull's stop (src/chassis.js LAB.turnStop: the same number as the start
    // today), where the hands ask no turn or the other way: the key let go, the other key pressed, a steer swung past its mark.
    // A steer that asks the same way, only less (the pointer's and SCREEN's, coming onto their mark; the drift's stick near its most
    // slide), eases as it starts: it was tuned on that, and a quicker stop there only made it late. Nor while the hull is jolted: a
    // jolt is the one state that takes the nose from the hand, and the tumble it leaves keeps its size whatever the stop (the physics
    // director's ruling S1, reports/2026-12-12-physics-direction/consult-1.md: 7.3 degrees off a planet at every stop, where a
    // quicker stop had made it 3.4 and 2.1).
    // CONTROL's swing (src/chassis.js CONTROL, a lab lever; none in the game): the turn held one way counted, the time before this step
    // read, and the nose's rate the hull's own times the swing's share at this speed. Without the lever the hull's own rate.
    const side = Math.sign(input.turn) || 0;
    const held = side !== 0 && side === Math.sign(this.turnHeld) ? Math.abs(this.turnHeld) : 0;
    this.turnHeld = side * (held + dt);
    const rate = LAB.swing ? P.turnRate * swingShare(Math.hypot(this.vx, this.vy), held) : P.turnRate;
    const wanted = input.turn * rate;
    const stopping = !(j > 0) && (wanted === 0 || wanted * this.angVel < 0);
    this.angVel += (wanted - this.angVel) * clamp((stopping ? turnStopOf(P) : P.turnAccel) * turnGrip * dt, 0, 1);
    this.angle += this.angVel * dt;
    if (this.angle > Math.PI) this.angle -= TAU;
    if (this.angle < -Math.PI) this.angle += TAU;

    const ux = Math.cos(this.angle), uy = Math.sin(this.angle);
    this.thrusting = input.thrust;
    this.retroing = input.retro && !input.thrust;

    // Engine spool: snaps to spoolFloor the instant thrust starts (so a tap
    // is never dead), then climbs at 1/spoolUpTime while held and falls at
    // 1/spoolDownTime once released (src/chassis.js has the exact floor-to-1
    // and 1-to-0 times). Retro spools the same way on its own numbers. The
    // dampers do not spool; SX likes braking as it is.
    if (this.thrusting) {
      if (this.spool < P.spoolFloor) this.spool = P.spoolFloor;
      this.spool = Math.min(1, this.spool + dt / P.spoolUpTime);
    } else {
      this.spool = Math.max(0, this.spool - dt / P.spoolDownTime);
    }
    if (this.retroing) {
      if (this.retroSpool < P.retroSpoolFloor) this.retroSpool = P.retroSpoolFloor;
      this.retroSpool = Math.min(1, this.retroSpool + dt / P.retroSpoolUpTime);
    } else {
      this.retroSpool = Math.max(0, this.retroSpool - dt / P.spoolDownTime);
    }

    if (this.thrusting) {
      // Past dangerSpeed, forward authority tapers toward dangerThrustFloor:
      // reaching true top speed takes a deliberate, sustained push, not a
      // single accidental moment of holding W. On an ease-out (SX, 2026-10-07:
      // «я бы максимальную скорость еще подольше брал»; src/chassis.js thrustShare):
      // quick as the red begins, slow into the floor, so the top comes late.
      const speed = Math.hypot(this.vx, this.vy);
      const top = P.maxSpeed * this.loadTop;
      const dangerSpeed = dangerSpeedOf(top, P);
      // The push grows with the speed (src/chassis.js thrustShare: SX, 2026-10-07), against the hull's own top, not the cargo's. An
      // empty tank's limp keeps the even push it had: a limping hull is gentle already, and must still crawl to a pump.
      let authority = this.spool * this.limp * (this.limp < 1 ? 1 : thrustShare(speed, P.maxSpeed, this.pull / P.thrust));
      if (speed > dangerSpeed) {
        const taper = easeOutQuad(Math.min(1, (speed - dangerSpeed) / (top - dangerSpeed)));
        authority *= 1 - (1 - P.dangerThrustFloor) * taper;
      }
      this.push = P.thrust * authority * thrustGrip * dt;
      this.vx += ux * P.thrust * authority * thrustGrip * dt;
      this.vy += uy * P.thrust * authority * thrustGrip * dt;
    }
    if (this.retroing) {
      // Tail first the retro pushes no faster than the hull's reverse top (src/chassis.js reverseShare): its push this step at most what
      // is left below it; a hull already flying tail first faster (turned round at speed) keeps what it has.
      const back = -(this.vx * ux + this.vy * uy), reverseTop = P.maxSpeed * P.reverseShare;
      const retro = Math.min(P.retro * this.retroSpool * this.limp * thrustGrip * dt, Math.max(0, reverseTop - back));
      this.vx -= ux * retro; this.vy -= uy * retro;
    }

    // The brake's drag, and with CONTROL's bite laid (src/chassis.js CONTROL, a lab lever; none in the game) its own drag and its
    // floor: the least the brake takes, down to a dead stand and never past it, along the way the hull goes, so it never turns it
    // round. Both in the share of the hull's own `damperDrag`. The drift's glide never brakes (src/drift.js stepGlide steps here
    // without the brake).
    const bite = input.damp ? LAB.brake : null, own = bite ? P.damperDrag / CHASSIS.standard.damperDrag : 1;
    const drag = input.damp ? (bite ? bite.drag * own : P.damperDrag) : P.drag;
    const k = Math.max(0, 1 - drag * dt);
    this.vx *= k; this.vy *= k;
    if (bite) {
      const v = Math.hypot(this.vx, this.vy), more = Math.max(0, bite.floor * own - drag * v) * dt;
      if (v > 0) { const s = Math.max(0, v - more) / v; this.vx *= s; this.vy *= s; }
    }

    const f = this.topShare(Math.hypot(this.vx, this.vy), dt);
    if (f < 1) { this.vx *= f; this.vy *= f; }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.flamePhase += dt * 34;
  }

  // The share of a speed `sp` the tops let through at a step's end, 1 under both: past the hull's top a wall; past a cargo's lower top
  // a pull, not a wall, the hull slowing over a second or so, so taking on a large cargo at speed is felt as a pull, never as a jolt.
  // The drift's glide asks it too, for the speed flying straight would keep (src/drift.js stepGlide).
  topShare(sp, dt) {
    const P = this.params(), top = P.maxSpeed * this.loadTop, wall = P.maxSpeed + this.surge;
    if (sp > wall) return wall / sp;
    if (sp > top) return Math.max(top / sp, 1 - 1.5 * dt);
    return 1;
  }

  // Flown by the way in (src/approach.js) in place of `step`: put where its pose says, nose and all, the burns the pose's
  // push asks drawn and heard (the spools follow them as the pilot's would), the turn read as the stick's for the drawing.
  flyTo(dt, pose) {
    const P = this.params();
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.x = pose.x; this.y = pose.y;
    this.vx = pose.vx; this.vy = pose.vy;
    this.angle = Math.atan2(Math.sin(pose.angle), Math.cos(pose.angle));
    this.angVel = pose.angVel;
    this.turnInput = clamp(pose.angVel / P.turnRate, -1, 1);
    this.braking = false;
    this.thrusting = pose.thrust;
    this.retroing = pose.retro && !pose.thrust;
    const follow = clamp(dt * 8, 0, 1);
    this.spool += ((this.thrusting ? pose.spool : 0) - this.spool) * follow;
    this.retroSpool += ((this.retroing ? pose.retroSpool : 0) - this.retroSpool) * follow;
    this.wasAnimating = this.animating;
    this.animating = this.thrusting || this.retroing || Math.abs(this.turnInput) > 0.05;
    this.stepAnimation(dt);
    this.flamePhase += dt * 34;
  }

  // A hull with no gun (src/chassis.js `can`: SCOOTY JR.) never fires: no shot, no sound.
  wantsToFire(input) {
    return this.alive && input.fire && this.cooldown <= 0 && this.params().can?.fire !== false;
  }

  fire() {
    const P = this.params();
    this.cooldown = P.fireInterval;
    const ux = Math.cos(this.angle), uy = Math.sin(this.angle);
    return {
      x: this.x + ux * P.muzzleOffset,
      y: this.y + uy * P.muzzleOffset,
      vx: this.vx + ux * P.muzzleSpeed,
      vy: this.vy + uy * P.muzzleSpeed,
      life: CONFIG.bullet.life,
      // What a hit costs a pirate, for a chassis with a stronger gun (src/chassis.js `gun`); the standard's says nothing.
      ...(P.gun ? { damage: P.gun } : null),
    };
  }

  // Glyph list for the debris burst.
  debris() {
    const m = this.metrics || { w: 8, h: 14 };
    const a = this.facing, ca = Math.cos(a), sa = Math.sin(a);
    return this.frameCells.map((c) => {
      const lx = c.x * m.w, ly = c.y * m.h;
      return { dx: lx * ca - ly * sa, dy: lx * sa + ly * ca, ch: c.ch, color: c.color, size: this.model.scale };
    });
  }

  draw(r, sx, sy) {
    if (!this.alive) return;
    const m = this.metrics || this.measureDrawing(r.cellW, r.cellH);
    const a = this.facing;
    const ca = Math.cos(a), sa = Math.sin(a);
    const blink = this.invuln > 0 && (Math.floor(this.invuln * 12) & 1) === 0;
    const alpha = blink ? 0.32 : 1;

    if (this.thrusting && this.model.flame) {
      const flicker = 0.55 + 0.45 * Math.sin(this.flamePhase);
      const pal = CONFIG.ship.colors.flame;
      this.model.flame.forEach((c, i) => {
        const lx = c.x * m.w, ly = (c.y + (i % 2) * 0.12) * m.h;
        r.glyphRot(c.ch, sx + lx * ca - ly * sa, sy + lx * sa + ly * ca, a,
          pal[(i + Math.floor(this.flamePhase * 0.5)) % pal.length], alpha * flicker, this.model.scale);
      });
    }

    for (const c of this.frameCells) {
      const lx = c.x * m.w, ly = c.y * m.h;
      r.glyphRot(c.ch, sx + lx * ca - ly * sa, sy + lx * sa + ly * ca, a, c.color, alpha, this.model.scale);
    }
  }
}
