// =========================================================================
// LOCKED 240Hz VEHICLE & 8-SEGMENT XPBD RIDER PHYSICS CORE
// Do NOT alter solver equations or add Baumgarte velocity bias!
// =========================================================================

export const UNITS_PER_METER = 250;
export const U2M = 1 / UNITS_PER_METER;
export const DEG2RAD = Math.PI / 180;
export const FIXED_DT = 1 / 240;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export const TUNE = {
  gravity: 14.4,
  topSpeedKmh: 45,
  engineBraking: 3.4,
  suspensionHz: 3.05,
  reboundDamping: 0.74,
  airPitchMax: 6.3,
  hopImpulse: 3.35
};

export let activeConfig = null;
let levelRuntime = null;

export const RIG = {
  mass: 0.92, invM: 1 / 0.92, inertia: 0.10, invI: 10.0,
  com: { x: -4, y: 38 }, rakeRad: 26 * DEG2RAD,
  rearAxleDistM: 0.62,
  hullDesign: [], hullM: [], anchorsDesign: {}, anchorsM: {},
  fork: {}, forkTravelM: 0.136, forkSLockM: 0.46, forkSExtM: 0.60,
  forkAxisLocal: { x: 0, y: 1 }, forkPerpLocal: { x: 1, y: 0 },
  rear: {}, rearMinA: -0.33, rearMaxA: 0.05, rearRestA: -0.22, rearArmLenM: 0.47,
  rearTopX: 0, rearTopY: 0, rearFX: 0, rearFY: 0,
  shockLExt: 100, shockLComp: 60, shockStroke: 40, shockRestNorm: 0.30, rearJRest: 1.0,
  wheelRadiusM: 0.296, wheelRadiusDesign: 74, tireFriction: 1.88,
  hullFriction: 0.18, hullRestitution: 0.02, tireRestitution: 0.015,
  airAngDamping: 2.2, airLinDamping: 0.14
};

export function designToComLocal(pt) {
  return { x: (pt.x - RIG.com.x) * U2M, y: (pt.y - RIG.com.y) * U2M };
}

export function solveRearGeometry(alpha) {
  const R = RIG.rear;
  const c = Math.cos(alpha), s = Math.sin(alpha);
  const ux = -c, uy = -s, vx = -s, vy = c;
  const axleX = R.armLen * ux, axleY = R.armLen * uy;

  if (R.type === 'linkage') {
    const armLugX = R.dPull * ux + R.yPullOff * vx;
    const armLugY = R.dPull * uy + R.yPullOff * vy;
    const dx = armLugX - RIG.rearFX, dy = armLugY - RIG.rearFY;
    const d = Math.hypot(dx, dy);
    const a = (R.r1 * R.r1 - R.lDog * R.lDog + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, R.r1 * R.r1 - a * a));
    const ex = dx / d, ey = dy / d, px = ey, py = -ex;
    const bellPullX = RIG.rearFX + a * ex + h * px;
    const bellPullY = RIG.rearFY + a * ey + h * py;
    const angS = Math.atan2(bellPullY - RIG.rearFY, bellPullX - RIG.rearFX) + R.bellOffset;
    const shockBotX = RIG.rearFX + R.r2 * Math.cos(angS);
    const shockBotY = RIG.rearFY + R.r2 * Math.sin(angS);
    const shockLen = Math.hypot(shockBotX - RIG.rearTopX, shockBotY - RIG.rearTopY);
    return { axleX, axleY, armLugX, armLugY, bellPullX, bellPullY, shockBotX, shockBotY, shockLen };
  } else {
    const shockBotX = R.mountDist * ux;
    const shockBotY = R.mountDist * uy;
    const shockLen = Math.hypot(shockBotX - RIG.rearTopX, shockBotY - RIG.rearTopY);
    return { axleX, axleY, shockBotX, shockBotY, shockLen };
  }
}

function rearShockCompression(alpha) {
  return (RIG.shockLExt - solveRearGeometry(alpha).shockLen) / RIG.shockStroke;
}
function rearLeverageJacobian(alpha) {
  return (rearShockCompression(alpha + 1e-4) - rearShockCompression(alpha - 1e-4)) / 2e-4;
}

function makeWheel(mass, radius) {
  const inertia = 0.65 * mass * radius * radius;
  return {
    mass, invM: 1 / mass, inertia, invI: 1 / inertia, radius,
    x: 0, y: 0, vx: 0, vy: 0, omega: 0, spinAngle: 0,
    grounded: false, contactNormal: { x: 0, y: -1 }, contactPt: { x: 0, y: 0 }, normalImpulse: 0
  };
}
export const frontWheel = makeWheel(0.095, 0.296);
export const rearWheel = makeWheel(0.115, 0.296);

function updateWheelSpecs(w, mass, radius) {
  w.mass = mass;
  w.invM = 1 / mass;
  w.radius = radius;
  w.inertia = 0.65 * mass * radius * radius;
  w.invI = 1 / w.inertia;
}

// =========================================================================
// 2-BONE IK 8-SEGMENT RIDER
// =========================================================================
const RIDER_MASS_SCALE = 0.12;
const HUMAN_LENS = {
  shin: 92.45, thigh: 103.73, pelvis: 34.71, torso: 88.06,
  shoulderFrac: 0.824, head: 43.0, upperArm: 77.79, forearm: 76.94
};
const RIDER_WORLD_BODY = { x: 0, y: 0, angle: 0, restAngle: 0, vx: 0, vy: 0, omega: 0, invM: 0, invI: 0 };

export let RIDER_SEGMENTS = [];
export let RIDER_BY_ID = {};
export let RIDER_JOINTS = [];

function solveTwoBoneIK(pStart, pEnd, L1, L2, bendSign) {
  const dx = pEnd.x - pStart.x, dy = pEnd.y - pStart.y;
  const rawD = Math.hypot(dx, dy);
  const d = clamp(rawD, Math.abs(L1 - L2) + 3, L1 + L2 - 2);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const a1 = base + bendSign * Math.acos(cosA);
  return { x: pStart.x + L1 * Math.cos(a1), y: pStart.y + L1 * Math.sin(a1) };
}

function computeNeutralJoints(cfg) {
  const A = cfg.anchors;
  const footpeg = { x: A.footpegs.x, y: A.footpegs.y };
  const ankle = { x: footpeg.x - 10, y: footpeg.y - 18 };
  const hip = { x: A.seat.x + 4, y: A.seat.y - 18 };
  const leanRad = cfg.torsoLeanDeg * DEG2RAD;
  const pelvRad = leanRad * 0.78;

  const waist = { x: hip.x + HUMAN_LENS.pelvis * Math.sin(pelvRad), y: hip.y - HUMAN_LENS.pelvis * Math.cos(pelvRad) };
  const neck = { x: waist.x + HUMAN_LENS.torso * Math.sin(leanRad), y: waist.y - HUMAN_LENS.torso * Math.cos(leanRad) };
  const shoulder = {
    x: waist.x + (neck.x - waist.x) * HUMAN_LENS.shoulderFrac,
    y: waist.y + (neck.y - waist.y) * HUMAN_LENS.shoulderFrac
  };
  const headTop = { x: neck.x, y: neck.y - HUMAN_LENS.head };
  const wrist = { x: A.handlebars.x, y: A.handlebars.y };

  const knee = solveTwoBoneIK(hip, ankle, HUMAN_LENS.thigh, HUMAN_LENS.shin, -1);
  const elbow = solveTwoBoneIK(shoulder, wrist, HUMAN_LENS.upperArm, HUMAN_LENS.forearm, +1);
  return { footpeg, ankle, knee, hip, waist, shoulder, neck, headTop, elbow, wrist };
}

function createRiderSegment(def) {
  const dx = def.p1.x - def.p0.x, dy = def.p1.y - def.p0.y;
  const len = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
  const comR = def.comRatio ?? 0.5;
  const cx = def.p0.x + dx * comR, cy = def.p0.y + dy * comR;
  const c = Math.cos(angle), s = Math.sin(angle);
  const toLocal = (pt) => {
    const rx = pt.x - cx, ry = pt.y - cy;
    return { x: rx * c + ry * s, y: -rx * s + ry * c };
  };
  const mass = def.mass * RIDER_MASS_SCALE;
  const inertia = mass * (len * len * 0.16 + def.radius * def.radius * 0.5);
  const pins = {};
  for (const [k, pt] of Object.entries(def.pins)) pins[k] = toLocal(pt);
  return {
    id: def.id, len, radius: def.radius, mass, invM: 1 / mass, inertia, invI: 1 / inertia,
    x: cx, y: cy, angle, vx: 0, vy: 0, omega: 0,
    prevX: cx, prevY: cy, prevAngle: angle, restX: cx, restY: cy, restAngle: angle,
    pins, comRatio: comR
  };
}

function rebuildRiderForConfig(cfg) {
  const NJ = computeNeutralJoints(cfg);
  const A = cfg.anchors;

  RIDER_SEGMENTS = [
    createRiderSegment({ id: 'boot', p0: NJ.ankle, p1: { x: NJ.footpeg.x + 26, y: NJ.footpeg.y - 2 }, comRatio: 0.44, mass: 0.06, radius: 17, pins: { ankle: NJ.ankle, footpeg: NJ.footpeg } }),
    createRiderSegment({ id: 'shin', p0: NJ.knee, p1: NJ.ankle, comRatio: 0.43, mass: 0.11, radius: 16, pins: { knee: NJ.knee, ankle: NJ.ankle } }),
    createRiderSegment({ id: 'thigh', p0: NJ.hip, p1: NJ.knee, comRatio: 0.43, mass: 0.16, radius: 20, pins: { hip: NJ.hip, knee: NJ.knee } }),
    createRiderSegment({ id: 'pelvis', p0: NJ.hip, p1: NJ.waist, comRatio: 0.45, mass: 0.14, radius: 22, pins: { seatPad: { x: A.seat.x + 4, y: A.seat.y - 12 }, hip: NJ.hip, waist: NJ.waist } }),
    createRiderSegment({ id: 'torso', p0: NJ.waist, p1: NJ.neck, comRatio: 0.54, mass: 0.34, radius: 25, pins: { waist: NJ.waist, shoulder: NJ.shoulder, neck: NJ.neck } }),
    createRiderSegment({ id: 'head', p0: NJ.neck, p1: NJ.headTop, comRatio: 0.56, mass: 0.08, radius: 26, pins: { neck: NJ.neck } }),
    createRiderSegment({ id: 'upperArm', p0: NJ.shoulder, p1: NJ.elbow, comRatio: 0.44, mass: 0.06, radius: 14, pins: { shoulder: NJ.shoulder, elbow: NJ.elbow } }),
    createRiderSegment({ id: 'forearm', p0: NJ.elbow, p1: NJ.wrist, comRatio: 0.43, mass: 0.05, radius: 13, pins: { elbow: NJ.elbow, wrist: NJ.wrist } })
  ];
  RIDER_BY_ID = Object.fromEntries(RIDER_SEGMENTS.map((s) => [s.id, s]));

  function makeJoint(jcfg) {
    const bodyA = jcfg.a === 'bike' ? RIDER_WORLD_BODY : RIDER_BY_ID[jcfg.a];
    const bodyB = RIDER_BY_ID[jcfg.b];
    return {
      ...jcfg, bodyA, bodyB,
      localA: jcfg.a === 'bike' ? jcfg.bikePoint : bodyA.pins[jcfg.pinA],
      localB: bodyB.pins[jcfg.pinB],
      restDelta: wrapAngle(bodyB.restAngle - bodyA.restAngle),
      minOff: jcfg.minDeg * DEG2RAD, maxOff: jcfg.maxDeg * DEG2RAD
    };
  }

  RIDER_JOINTS = [
    makeJoint({ id: 'neck', type: 'internal', isHardPin: true, a: 'torso', b: 'head', pinA: 'neck', pinB: 'neck', minDeg: -26, maxDeg: 32, muscleK: 48000, muscleC: 2800 }),
    makeJoint({ id: 'waist', type: 'internal', isHardPin: true, a: 'pelvis', b: 'torso', pinA: 'waist', pinB: 'waist', minDeg: -26, maxDeg: 38, muscleK: 140000, muscleC: 4200 }),
    makeJoint({ id: 'shoulder', type: 'internal', isHardPin: true, a: 'torso', b: 'upperArm', pinA: 'shoulder', pinB: 'shoulder', minDeg: -95, maxDeg: 65, muscleK: 26000, muscleC: 2600 }),
    makeJoint({ id: 'elbow', type: 'internal', isHardPin: true, a: 'upperArm', b: 'forearm', pinA: 'elbow', pinB: 'elbow', minDeg: -100, maxDeg: 35, muscleK: 18000, muscleC: 2200 }),
    makeJoint({ id: 'hip', type: 'internal', isHardPin: true, a: 'pelvis', b: 'thigh', pinA: 'hip', pinB: 'hip', minDeg: -55, maxDeg: 78, muscleK: 65000, muscleC: 3800 }),
    makeJoint({ id: 'knee', type: 'internal', isHardPin: true, a: 'thigh', b: 'shin', pinA: 'knee', pinB: 'knee', minDeg: -75, maxDeg: 55, muscleK: 45000, muscleC: 4500 }),
    makeJoint({ id: 'ankle', type: 'internal', isHardPin: true, a: 'shin', b: 'boot', pinA: 'ankle', pinB: 'ankle', minDeg: -35, maxDeg: 35, muscleK: 16000, muscleC: 1400 }),
    makeJoint({ id: 'wrist', type: 'bike', isHardPin: true, a: 'bike', b: 'forearm', bikePoint: A.handlebars, pinB: 'wrist', minDeg: -50, maxDeg: 50, muscleK: 14000, muscleC: 1800 }),
    makeJoint({ id: 'footpeg', type: 'bike', isHardPin: true, a: 'bike', b: 'boot', bikePoint: A.footpegs, pinB: 'footpeg', minDeg: -28, maxDeg: 28, muscleK: 14000, muscleC: 1400 }),
    makeJoint({ id: 'seat', type: 'seat', isHardPin: false, a: 'bike', b: 'pelvis', bikePoint: { x: A.seat.x + 4, y: A.seat.y - 12 }, pinB: 'seatPad', minDeg: -36, maxDeg: 36, muscleK: 110000, muscleC: 4200 })
  ];
}

// =========================================================================
// SIMULATION STATE
// =========================================================================
export const bike = {
  cx: 10.0, cy: -0.60, vx: 0, vy: 0, angle: 0, omega: 0,
  prevVx: 0, prevVy: 0, prevOmega: 0,
  axInertial: 0, ayInertial: 0, alphaInertial: 0,
  throttleSmooth: 0, relPitchDeg: 0, isStoppieBraking: false
};

export const suspState = {
  uFork: 0.04, vFork: 0, forkLockFlash: 0,
  alphaRear: -0.22, omegaRear: 0, rearLockFlash: 0,
  hullContacts: []
};

export const riderState = {
  crashed: false, crouchBlend: 0, crouchHoldTimer: 0,
  landingStyle: 'moving', leanBias: 0, crashReason: ''
};

export const gameplay = {
  hopLocked: false, recoveryTimer: 0, recoveryDuration: 0.34,
  coyoteTimer: 0, jumpBufferTimer: 0,
  airTime: 0, maxAirDropVel: 0, airAngleAccum: 0,
  wasAirborne: false, lastTakeoffStyle: 'moving',
  trickText: '', trickTimer: 0, impactFlash: 0, camShake: 0,
  // Stage & Trick Telemetry
  elapsedTime: 0,
  coinsCollected: 0,
  wheelieTime: 0,
  flipCount: 0,
  lastCheckpointX: 10.0,
  finished: false,
  wonRace: false
};

export const input = { gas: false, brake: false, leanBack: false, leanFwd: false, hopJustPressed: false };

export function bikeLocalToWorld(lx, ly) {
  const c = Math.cos(bike.angle), s = Math.sin(bike.angle);
  return { x: bike.cx + lx * c - ly * s, y: bike.cy + lx * s + ly * c };
}
export function bikeWorldToLocal(wx, wy) {
  const dx = wx - bike.cx, dy = wy - bike.cy;
  const c = Math.cos(bike.angle), s = Math.sin(bike.angle);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}
export function bikeLocalVecToWorld(lx, ly) {
  const c = Math.cos(bike.angle), s = Math.sin(bike.angle);
  return { x: lx * c - ly * s, y: lx * s + ly * c };
}
export function riderLocalToWorld(body, lp) {
  if (body.invM === 0) return { x: lp.x, y: lp.y };
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + lp.x * c - lp.y * s, y: body.y + lp.x * s + lp.y * c };
}

export function setActiveLevelRuntime(rt) {
  levelRuntime = rt;
}

export function applyEffectiveBikeConfig(cfg) {
  activeConfig = cfg;

  RIG.mass = cfg.mass;
  RIG.invM = 1 / cfg.mass;
  const gyrM = cfg.gyrationDesign * U2M;
  RIG.inertia = cfg.mass * gyrM * gyrM;
  RIG.invI = 1 / RIG.inertia;
  RIG.com = { ...cfg.com };
  RIG.rakeRad = cfg.rakeDeg * DEG2RAD;
  RIG.hullDesign = cfg.hull;
  RIG.hullM = cfg.hull.map(designToComLocal);
  RIG.anchorsDesign = cfg.anchors;
  RIG.anchorsM = {};
  for (const [k, v] of Object.entries(cfg.anchors)) RIG.anchorsM[k] = designToComLocal(v);

  RIG.fork = cfg.fork;
  RIG.forkTravelM = cfg.fork.travel * U2M;
  RIG.forkSLockM = (cfg.fork.bumpStopY + cfg.fork.lowerLegLen) * U2M;
  RIG.forkSExtM = RIG.forkSLockM + RIG.forkTravelM;
  RIG.forkAxisLocal = { x: Math.sin(RIG.rakeRad), y: Math.cos(RIG.rakeRad) };
  RIG.forkPerpLocal = { x: Math.cos(RIG.rakeRad), y: -Math.sin(RIG.rakeRad) };

  RIG.rear = cfg.rear;
  RIG.rearMinA = cfg.rear.minAngleDeg * DEG2RAD;
  RIG.rearMaxA = cfg.rear.maxAngleDeg * DEG2RAD;
  RIG.rearRestA = RIG.rearMinA + (RIG.rearMaxA - RIG.rearMinA) * cfg.rear.restSagRatio;
  RIG.rearArmLenM = cfg.rear.armLen * U2M;
  RIG.rearTopX = cfg.anchors.shockTop.x - cfg.anchors.swingarmPivot.x;
  RIG.rearTopY = cfg.anchors.shockTop.y - cfg.anchors.swingarmPivot.y;
  RIG.rearFX = cfg.anchors.linkageLower.x - cfg.anchors.swingarmPivot.x;
  RIG.rearFY = cfg.anchors.linkageLower.y - cfg.anchors.swingarmPivot.y;
  RIG.shockLExt = solveRearGeometry(RIG.rearMinA).shockLen;
  RIG.shockLComp = solveRearGeometry(RIG.rearMaxA).shockLen;
  RIG.shockStroke = Math.max(4, RIG.shockLExt - RIG.shockLComp);
  RIG.shockRestNorm = rearShockCompression(RIG.rearRestA);
  RIG.rearJRest = Math.max(0.25, rearLeverageJacobian(RIG.rearRestA));

  RIG.rearAxleDistM = Math.max(0.45, Math.abs(RIG.anchorsM.swingarmPivot.x - RIG.rearArmLenM * Math.cos(RIG.rearRestA)));

  RIG.wheelRadiusM = cfg.wheelRadiusM;
  RIG.wheelRadiusDesign = cfg.wheelRadiusM * UNITS_PER_METER;
  RIG.tireFriction = cfg.tireFriction;
  updateWheelSpecs(frontWheel, cfg.frontWheelMass, cfg.wheelRadiusM);
  updateWheelSpecs(rearWheel, cfg.rearWheelMass, cfg.wheelRadiusM);

  TUNE.topSpeedKmh = cfg.topSpeedKmh;
  TUNE.engineBraking = cfg.engineBraking;
  TUNE.suspensionHz = cfg.suspensionHz;
  TUNE.reboundDamping = cfg.reboundDamping;
  TUNE.airPitchMax = cfg.airPitchMax;
  TUNE.hopImpulse = cfg.hopImpulse;

  rebuildRiderForConfig(cfg);
}

export function spawnAt(spawnX, fullLevelReset = false) {
  if (!levelRuntime) return;
  const surf = levelRuntime.sampleAt(spawnX);
  const slopeAng = Math.atan2(surf.nx, -surf.ny);

  bike.angle = slopeAng;
  bike.vx = 0; bike.vy = 0; bike.omega = 0;
  bike.prevVx = 0; bike.prevVy = 0; bike.prevOmega = 0;
  bike.axInertial = 0; bike.ayInertial = 0; bike.alphaInertial = 0;
  bike.throttleSmooth = 0; bike.relPitchDeg = 0; bike.isStoppieBraking = false;

  const htM = RIG.anchorsM.headTube;
  const sSagFork = RIG.forkSExtM - RIG.forkTravelM * RIG.fork.restSag;
  const fAxleYLocal = htM.y + sSagFork * RIG.forkAxisLocal.y;
  const standH = fAxleYLocal + RIG.wheelRadiusM;
  bike.cx = spawnX + surf.nx * standH;
  bike.cy = surf.y + surf.ny * standH;

  const fW = bikeLocalToWorld(htM.x + sSagFork * RIG.forkAxisLocal.x, fAxleYLocal);
  Object.assign(frontWheel, { x: fW.x, y: fW.y, vx: 0, vy: 0, omega: 0, spinAngle: 0, grounded: true });

  const pvM = RIG.anchorsM.swingarmPivot;
  const rW = bikeLocalToWorld(
    pvM.x - RIG.rearArmLenM * Math.cos(RIG.rearRestA),
    pvM.y - RIG.rearArmLenM * Math.sin(RIG.rearRestA)
  );
  Object.assign(rearWheel, { x: rW.x, y: rW.y, vx: 0, vy: 0, omega: 0, spinAngle: 0, grounded: true });

  suspState.uFork = RIG.forkTravelM * RIG.fork.restSag;
  suspState.vFork = 0; suspState.forkLockFlash = 0;
  suspState.alphaRear = RIG.rearRestA;
  suspState.omegaRear = 0; suspState.rearLockFlash = 0;
  suspState.hullContacts = [];

  for (const seg of RIDER_SEGMENTS) {
    seg.x = seg.restX; seg.y = seg.restY; seg.angle = seg.restAngle;
    seg.vx = 0; seg.vy = 0; seg.omega = 0;
    seg.prevX = seg.restX; seg.prevY = seg.restY; seg.prevAngle = seg.restAngle;
  }
  riderState.crashed = false; riderState.crouchBlend = 0; riderState.crouchHoldTimer = 0;
  riderState.leanBias = 0; riderState.crashReason = '';

  gameplay.hopLocked = false; gameplay.recoveryTimer = 0; gameplay.coyoteTimer = 0;
  gameplay.jumpBufferTimer = 0; gameplay.airTime = 0; gameplay.maxAirDropVel = 0;
  gameplay.airAngleAccum = 0; gameplay.wasAirborne = false;
  gameplay.trickText = ''; gameplay.trickTimer = 0; gameplay.impactFlash = 0; gameplay.camShake = 0;

  if (levelRuntime.props) {
    for (const p of levelRuntime.props) {
      if (fullLevelReset || p.x >= spawnX - 4) {
        p.x = p.restX; p.y = p.restY;
        p.vx = 0; p.vy = 0; p.angle = 0; p.omega = 0; p.awake = false;
      }
    }
  }
  if (levelRuntime.gears && fullLevelReset) {
    for (const g of levelRuntime.gears) {
      g.curY = g.baseY;
      g.angle = g.initAngle || 0;
    }
  }

  if (fullLevelReset) {
    gameplay.elapsedTime = 0;
    gameplay.coinsCollected = 0;
    gameplay.wheelieTime = 0;
    gameplay.flipCount = 0;
    gameplay.lastCheckpointX = spawnX;
    gameplay.finished = false;
    gameplay.wonRace = false;

    for (const c of levelRuntime.coins) c.collected = false;
    for (const cp of levelRuntime.checkpoints) cp.reached = false;
    if (levelRuntime.ghost) {
      levelRuntime.ghost.x = spawnX;
      levelRuntime.ghost.y = levelRuntime.sampleAt(spawnX).y - 0.55;
      levelRuntime.ghost.angle = 0;
      levelRuntime.ghost.finished = false;
      levelRuntime.ghost.finishTime = 0;
    }
  }
}

// =========================================================================
// TERRAIN COLLISION & VEHICLE STEP (1/240s)
// =========================================================================
function findWheelTerrainContact(wheel) {
  const { pts, step, xMin, platforms, gears } = levelRuntime;
  const iStart = Math.max(0, Math.floor((wheel.x - wheel.radius - 0.35 - xMin) / step));
  const iEnd = Math.min(pts.length - 2, Math.ceil((wheel.x + wheel.radius + 0.35 - xMin) / step));
  let bestContact = null;
  let maxPen = 0;

  for (let i = iStart; i <= iEnd; i++) {
    const a = pts[i], b = pts[i + 1];
    const abx = b.x - a.x, aby = b.y - a.y, len2 = abx * abx + aby * aby;
    const t = clamp(((wheel.x - a.x) * abx + (wheel.y - a.y) * aby) / len2, 0, 1);
    const cx = a.x + abx * t, cy = a.y + aby * t;
    const dx = wheel.x - cx, dy = wheel.y - cy, dist = Math.hypot(dx, dy);
    const segLen = Math.sqrt(len2) || 1;
    const upNx = aby / segLen, upNy = -abx / segLen;
    const signedAbove = (wheel.x - cx) * upNx + (wheel.y - cy) * upNy;

    let pen = 0;
    if (signedAbove < 0) pen = Math.abs(signedAbove) + wheel.radius;
    else if (dist < wheel.radius) pen = wheel.radius - dist;

    if (pen > maxPen) {
      maxPen = pen;
      if (signedAbove < 0) {
        bestContact = { cx, cy, nx: upNx, ny: upNy, tx: abx / segLen, ty: aby / segLen, penetration: pen, surfaceVel: 0 };
      } else {
        const invD = dist > 1e-6 ? 1 / dist : 0;
        const nx = dist > 1e-6 ? dx * invD : upNx;
        const ny = dist > 1e-6 ? dy * invD : upNy;
        bestContact = { cx, cy, nx, ny, tx: -ny, ty: nx, penetration: pen, surfaceVel: 0 };
      }
    }
  }

  // Elevated Solid Platforms / Bridges / Concrete Step Obstacles
  if (platforms && platforms.length > 0) {
    for (const pl of platforms) {
      if (wheel.x < pl.x0 - wheel.radius || wheel.x > pl.x1 + wheel.radius) continue;
      const abx = pl.x1 - pl.x0, aby = pl.y1 - pl.y0;
      const len2 = abx * abx + aby * aby || 1;
      const t = clamp(((wheel.x - pl.x0) * abx + (wheel.y - pl.y0) * aby) / len2, 0, 1);
      const cx = pl.x0 + abx * t, cy = pl.y0 + aby * t;
      const dx = wheel.x - cx, dy = wheel.y - cy, dist = Math.hypot(dx, dy);
      const signedAbove = dx * pl.nx + dy * pl.ny;
      if (signedAbove < -0.45) continue; // Bike riding underneath a bridge deck
      const pen = signedAbove < 0 ? (Math.abs(signedAbove) + wheel.radius) : (wheel.radius - dist);
      if (pen > 0 && pen > maxPen) {
        maxPen = pen;
        if (signedAbove < 0) {
          bestContact = { cx, cy, nx: pl.nx, ny: pl.ny, tx: pl.tx, ty: pl.ty, penetration: pen, surfaceVel: 0 };
        } else {
          const invD = dist > 1e-6 ? 1 / dist : 0;
          const nx = dist > 1e-6 ? dx * invD : pl.nx;
          const ny = dist > 1e-6 ? dy * invD : pl.ny;
          bestContact = { cx, cy, nx, ny, tx: -ny, ty: nx, penetration: pen, surfaceVel: 0 };
        }
      }
    }
  }

  // Rideable Spinning Drive Cogwheels
  if (gears && gears.length > 0) {
    for (const g of gears) {
      if (g.kind !== 'drive') continue;
      const dx = wheel.x - g.x, dy = wheel.y - g.curY;
      const rSum = wheel.radius + g.radius;
      if (Math.abs(dx) > rSum + 0.1 || Math.abs(dy) > rSum + 0.1) continue;
      const dist = Math.hypot(dx, dy);
      if (dist < rSum && dist > 1e-4) {
        const pen = rSum - dist;
        if (pen > maxPen) {
          maxPen = pen;
          const nx = dx / dist, ny = dy / dist;
          bestContact = {
            cx: g.x + nx * g.radius,
            cy: g.curY + ny * g.radius,
            nx,
            ny,
            tx: -ny,
            ty: nx,
            penetration: pen,
            surfaceVel: g.omega * g.radius
          };
        }
      }
    }
  }

  return bestContact;
}

function applyBikeImpulse(jx, jy, wx, wy) {
  bike.vx += jx * RIG.invM;
  bike.vy += jy * RIG.invM;
  bike.omega += ((wx - bike.cx) * jy - (wy - bike.cy) * jx) * RIG.invI;
}

function stepVehiclePhysics(dt) {
  const cfg = activeConfig;
  const g = TUNE.gravity;
  const topSpeedMs = TUNE.topSpeedKmh / 3.6;
  const ratioHz = TUNE.suspensionHz / cfg.suspensionHz;

  bike.vy += g * dt;
  frontWheel.vy += g * dt;
  rearWheel.vy += g * dt;

  const htW = bikeLocalToWorld(RIG.anchorsM.headTube.x, RIG.anchorsM.headTube.y);
  const fAxisW = bikeLocalVecToWorld(RIG.forkAxisLocal.x, RIG.forkAxisLocal.y);
  const fPerpW = bikeLocalVecToWorld(RIG.forkPerpLocal.x, RIG.forkPerpLocal.y);

  const sFork = (frontWheel.x - htW.x) * fAxisW.x + (frontWheel.y - htW.y) * fAxisW.y;
  const uFork = clamp(RIG.forkSExtM - sFork, 0, RIG.forkTravelM);
  suspState.uFork = uFork;

  const rfX = frontWheel.x - bike.cx, rfY = frontWheel.y - bike.cy;
  const vBikeFX = bike.vx - bike.omega * rfY, vBikeFY = bike.vy + bike.omega * rfX;
  const vFork = -((frontWheel.vx - vBikeFX) * fAxisW.x + (frontWheel.vy - vBikeFY) * fAxisW.y);
  suspState.vFork = vFork;

  const rArmL = bikeWorldToLocal(rearWheel.x, rearWheel.y);
  const alphaRear = clamp(
    Math.atan2(-(rArmL.y - RIG.anchorsM.swingarmPivot.y), -(rArmL.x - RIG.anchorsM.swingarmPivot.x)),
    RIG.rearMinA - 0.12, RIG.rearMaxA + 0.12
  );
  suspState.alphaRear = alphaRear;

  const tUpW = bikeLocalVecToWorld(Math.sin(alphaRear), -Math.cos(alphaRear));
  const uRadW = bikeLocalVecToWorld(-Math.cos(alphaRear), -Math.sin(alphaRear));
  const rrX = rearWheel.x - bike.cx, rrY = rearWheel.y - bike.cy;
  const vBikeRX = bike.vx - bike.omega * rrY, vBikeRY = bike.vy + bike.omega * rrX;
  const vRearTang = (rearWheel.vx - vBikeRX) * tUpW.x + (rearWheel.vy - vBikeRY) * tUpW.y;
  suspState.omegaRear = vRearTang / RIG.rearArmLenM;

  // Push-Only Suspension Springs + Implicit Dampers
  const omegaN = 2 * Math.PI * TUNE.suspensionHz;
  const mFrontSprung = RIG.mass * cfg.frontWeightShare;
  const mRearSprung = RIG.mass * (1 - cfg.frontWeightShare);
  const zetaComp = cfg.compDamping, zetaReb = TUNE.reboundDamping, zetaExtRet = cfg.extReturnDamping;

  const fStaticFront = (mFrontSprung * g) / Math.cos(RIG.rakeRad);
  const uSagFront = RIG.forkTravelM * RIG.fork.restSag;
  const kFrontBase = (fStaticFront / (uSagFront * 1.08)) * ratioHz * ratioHz;
  const normF = uFork / RIG.forkTravelM;
  let fSpringFork = kFrontBase * uFork * (1 + 0.55 * Math.pow(normF, 1.8));
  if (normF > 0.78) {
    const tP = (normF - 0.78) / 0.22;
    fSpringFork += kFrontBase * 2.5 * (tP * tP) * uFork;
  }
  const zetaF = vFork > 0 ? (uFork >= uSagFront ? zetaComp : zetaExtRet) : zetaReb;
  const cFork = 2 * zetaF * omegaN * mFrontSprung;
  const rCrossFAxis = rfX * fAxisW.y - rfY * fAxisW.x;
  const invMEffF = frontWheel.invM + RIG.invM + rCrossFAxis * rCrossFAxis * RIG.invI;
  const jImpF = (cFork * dt / (1 + cFork * dt * invMEffF)) * vFork;

  const jNetChassisF = Math.max(0, fSpringFork * dt + jImpF);
  const jNetWheelF = fSpringFork * dt + (jImpF < 0 ? jImpF * 0.52 : jImpF);
  frontWheel.vx += fAxisW.x * jNetWheelF * frontWheel.invM;
  frontWheel.vy += fAxisW.y * jNetWheelF * frontWheel.invM;
  applyBikeImpulse(-fAxisW.x * jNetChassisF, -fAxisW.y * jNetChassisF, frontWheel.x, frontWheel.y);

  const sRear = clamp(rearShockCompression(alphaRear), 0, 1.12);
  const J_rear = Math.max(0.25, rearLeverageJacobian(alphaRear));
  const tauStaticRear = ((mRearSprung * g) / Math.cos(RIG.rearRestA)) * RIG.rearArmLenM;
  const kShockBase = (tauStaticRear / (RIG.shockRestNorm * RIG.rearJRest)) * ratioHz * ratioHz;
  let fShock = kShockBase * sRear;
  const travelRatioR = clamp((alphaRear - RIG.rearMinA) / (RIG.rearMaxA - RIG.rearMinA), 0, 1);
  const progMultR = RIG.rear.type === 'linkage' ? 2.6 : 1.7;
  if (travelRatioR > 0.78) {
    const tPR = (travelRatioR - 0.78) / 0.22;
    fShock += kShockBase * progMultR * (tPR * tPR) * sRear;
  }
  const fRearTang = (fShock * J_rear) / RIG.rearArmLenM;
  const zetaR = suspState.omegaRear > 0 ? (alphaRear >= RIG.rearRestA ? zetaComp : zetaExtRet) : zetaReb;
  const levScale = RIG.rear.type === 'linkage' ? (J_rear / RIG.rearJRest) : 1.0;
  const cRearWheel = 2 * zetaR * omegaN * mRearSprung * levScale * levScale;
  const rCrossRTang = rrX * tUpW.y - rrY * tUpW.x;
  const invMEffR = rearWheel.invM + RIG.invM + rCrossRTang * rCrossRTang * RIG.invI;
  const jImpR = (cRearWheel * dt / (1 + cRearWheel * dt * invMEffR)) * vRearTang;

  const jNetChassisR = Math.max(0, fRearTang * dt + jImpR);
  const jNetWheelR = fRearTang * dt + (jImpR < 0 ? jImpR * 0.52 : jImpR);
  rearWheel.vx -= tUpW.x * jNetWheelR * rearWheel.invM;
  rearWheel.vy -= tUpW.y * jNetWheelR * rearWheel.invM;
  applyBikeImpulse(tUpW.x * jNetChassisR, tUpW.y * jNetChassisR, rearWheel.x, rearWheel.y);

  // Slope-Relative Pitch & Drivetrain
  const anyGrounded = frontWheel.grounded || rearWheel.grounded;
  const bothAirborne = !anyGrounded;
  const oneWheelRear = rearWheel.grounded && !frontWheel.grounded;
  const oneWheelFront = frontWheel.grounded && !rearWheel.grounded;

  const refW = rearWheel.grounded ? rearWheel : frontWheel;
  const slopeAngle = anyGrounded ? Math.atan2(refW.contactNormal.x, -refW.contactNormal.y) : 0;
  const relPitch = wrapAngle(bike.angle - slopeAngle);
  const relPitchDeg = -relPitch / DEG2RAD;
  bike.relPitchDeg = relPitchDeg;

  const txSlope = anyGrounded ? -refW.contactNormal.y : 1;
  const tySlope = anyGrounded ? refW.contactNormal.x : 0;
  const fwdSpeed = bike.vx * txSlope + bike.vy * tySlope;

  const heavyStoppieBraking = !riderState.crashed && input.brake && frontWheel.grounded && fwdSpeed > 4.6;
  bike.isStoppieBraking = heavyStoppieBraking;

  if (anyGrounded) gameplay.coyoteTimer = 0.10;
  else gameplay.coyoteTimer = Math.max(0, gameplay.coyoteTimer - dt);

  if (input.hopJustPressed) {
    gameplay.jumpBufferTimer = 0.10;
    input.hopJustPressed = false;
  } else {
    gameplay.jumpBufferTimer = Math.max(0, gameplay.jumpBufferTimer - dt);
  }

  if (gameplay.hopLocked && anyGrounded && !gameplay.wasAirborne) {
    gameplay.recoveryTimer += dt;
    if (gameplay.recoveryTimer >= gameplay.recoveryDuration) {
      gameplay.hopLocked = false;
      gameplay.recoveryTimer = 0;
    }
  }

  if (gameplay.jumpBufferTimer > 0 && gameplay.coyoteTimer > 0 && !gameplay.hopLocked && !riderState.crashed) {
    const hopVel = TUNE.hopImpulse;
    bike.vy = Math.min(bike.vy, 0) - hopVel;
    frontWheel.vy = Math.min(frontWheel.vy, 0) - hopVel;
    rearWheel.vy = Math.min(rearWheel.vy, 0) - hopVel;
    gameplay.hopLocked = true;
    gameplay.recoveryTimer = 0;
    gameplay.recoveryDuration = 0.32 * cfg.recoveryScale;
    gameplay.jumpBufferTimer = 0;
    gameplay.coyoteTimer = 0;
    gameplay.lastTakeoffStyle = (Math.abs(bike.vx) * 3.6 < 10 && !input.gas) ? 'stationary' : 'moving';
  }

  if (input.gas && !riderState.crashed) {
    bike.throttleSmooth = Math.min(1, bike.throttleSmooth + dt * (cfg.id === 'wego' ? 5.5 : 7.5));
  } else {
    bike.throttleSmooth = Math.max(0, bike.throttleSmooth - dt * 14.0);
  }

  const omegaMax = topSpeedMs / RIG.wheelRadiusM;
  let currentTorqueTaper = 0;
  if (input.gas && !riderState.crashed) {
    const speedRatio = clamp(rearWheel.omega / omegaMax, -0.5, 1.08);
    if (speedRatio <= cfg.lowEndRatio) {
      currentTorqueTaper = 1.0;
    } else if (speedRatio < 1.0) {
      currentTorqueTaper = Math.pow(1 - (speedRatio - cfg.lowEndRatio) / (1 - cfg.lowEndRatio), 1.4);
    }
    const antiLoopCut = oneWheelRear ? clamp(1 - Math.max(0, relPitchDeg - 44) / 28, 0.12, 1.0) : 1.0;
    const driveForce = cfg.driveForce * bike.throttleSmooth * currentTorqueTaper * antiLoopCut;
    const alphaDrive = rearWheel.grounded
      ? (driveForce * RIG.wheelRadiusM) * rearWheel.invI
      : 145.0 * currentTorqueTaper;
    rearWheel.omega += alphaDrive * dt;
    if (rearWheel.omega > omegaMax) {
      rearWheel.omega += (omegaMax - rearWheel.omega) * Math.min(1, 14 * dt);
    }
  }

  const baseGravityRestoringTau = RIG.mass * g * RIG.rearAxleDistM;

  if (input.brake && !riderState.crashed) {
    if (bothAirborne) {
      frontWheel.omega *= Math.exp(-16 * dt);
      rearWheel.omega *= Math.exp(-16 * dt);
    } else {
      const uphillSin = -tySlope;
      const revCapMs = 10.5 / 3.6;
      const revCapOmega = -revCapMs / RIG.wheelRadiusM;
      const bScale = cfg.brakeScale;

      if (oneWheelRear && relPitchDeg > 6) {
        rearWheel.omega *= Math.exp(-18 * dt);
        const dropTau = baseGravityRestoringTau * (1.85 + clamp(relPitchDeg / 45, 0, 1.1)) * bScale;
        bike.omega += (dropTau * RIG.invI) * dt;
      }

      if (fwdSpeed > 0.35 || rearWheel.omega > 1.0 || frontWheel.omega > 1.0) {
        frontWheel.omega = Math.max(0, frontWheel.omega - 420 * bScale * dt);
        rearWheel.omega = Math.max(0, rearWheel.omega - 460 * bScale * dt);
        frontWheel.omega *= Math.exp(-17 * bScale * dt);
        rearWheel.omega *= Math.exp(-19 * bScale * dt);

        if (heavyStoppieBraking && relPitchDeg < 6) {
          const stoppieDeg = -relPitchDeg;
          const spdFactor = clamp((fwdSpeed - 4.6) / 6.0, 0, 1);
          const fwdAssist = input.leanFwd ? 1.38 : 0.72;
          const stoppieTaper = clamp(1 - Math.max(0, stoppieDeg - 18) / 22, 0, 1);
          const stoppieTau = baseGravityRestoringTau * 1.15 * cfg.stoppieGain * spdFactor * fwdAssist * stoppieTaper;
          bike.omega += (stoppieTau * RIG.invI) * dt;
          bike.omega = Math.min(bike.omega, 2.35);
        }
      } else if (fwdSpeed < -revCapMs || rearWheel.omega < revCapOmega - 0.5 || (uphillSin > 0.20 && fwdSpeed < -0.25)) {
        const targetOmega = uphillSin > 0.20 ? 0 : revCapOmega;
        if (frontWheel.omega < targetOmega) frontWheel.omega = Math.min(targetOmega, frontWheel.omega + 420 * bScale * dt);
        if (rearWheel.omega < targetOmega) rearWheel.omega = Math.min(targetOmega, rearWheel.omega + 460 * bScale * dt);
        frontWheel.omega *= Math.exp(-16 * bScale * dt);
        rearWheel.omega *= Math.exp(-18 * bScale * dt);
      } else {
        if (rearWheel.omega > revCapOmega) {
          rearWheel.omega = Math.max(revCapOmega, rearWheel.omega - 165 * dt);
        }
        frontWheel.omega *= Math.exp(-3.5 * dt);
      }
    }
  }

  if (!input.gas && !input.brake && !riderState.crashed) {
    if (rearWheel.grounded) rearWheel.omega *= Math.exp(-TUNE.engineBraking * dt);
    else rearWheel.omega *= Math.exp(-0.5 * dt);
    if (frontWheel.grounded) frontWheel.omega *= Math.exp(-0.35 * dt);
  }

  const applyRollingDrag = (w) => {
    if (!w.grounded) return;
    const tx = -w.contactNormal.y, ty = w.contactNormal.x;
    const vTan = w.vx * tx + w.vy * ty;
    const dragAccel = 0.105 * g * Math.tanh(vTan / 0.14);
    w.vx -= tx * dragAccel * dt;
    w.vy -= ty * dragAccel * dt;
    w.omega -= (dragAccel / RIG.wheelRadiusM) * 0.45 * dt;
  };
  applyRollingDrag(frontWheel);
  applyRollingDrag(rearWheel);

  // Weight-Normalized Wheelie & Pitch Control
  if (!riderState.crashed) {
    const leanDir = (input.leanFwd ? 1 : 0) - (input.leanBack ? 1 : 0);
    const airScale = TUNE.airPitchMax / cfg.airPitchMax;

    if (bothAirborne) {
      if (leanDir !== 0) {
        const airAlpha = 26.5 * (TUNE.airPitchMax / 6.8);
        bike.omega = clamp(bike.omega + leanDir * airAlpha * dt, -TUNE.airPitchMax, TUNE.airPitchMax);
      } else {
        bike.omega *= Math.exp(-RIG.airAngDamping * 1.45 * dt);
      }
      bike.vx *= Math.exp(-RIG.airLinDamping * dt);
      bike.vy *= Math.exp(-RIG.airLinDamping * dt);
    } else if (oneWheelRear) {
      let tauWheelie = 0;
      if (input.leanBack) {
        const angleTaper = clamp(1 - Math.max(0, relPitchDeg - 36) / 26, 0.12, 1.0);
        const gasBonus = input.gas ? (1.0 + 0.18 * currentTorqueTaper) : 0.72;
        tauWheelie -= baseGravityRestoringTau * cfg.wheelieHoldForce * gasBonus * angleTaper * airScale;
        if (bike.omega < 0) bike.omega *= Math.exp(-2.8 * dt);
      } else if (input.leanFwd) {
        if (relPitchDeg > 2) {
          tauWheelie += baseGravityRestoringTau * cfg.wheelieSaveForce * airScale;
        }
      } else {
        bike.omega *= Math.exp(-5.0 * dt);
      }
      if (input.gas && relPitchDeg > 36 && !input.leanBack) {
        bike.omega *= Math.exp(-3.5 * dt);
      }
      bike.omega += (tauWheelie * RIG.invI) * dt;
      bike.omega = clamp(bike.omega, -cfg.wheelieMaxUpOmega, 4.8);
    } else if (oneWheelFront) {
      if (input.leanBack) {
        bike.omega -= (baseGravityRestoringTau * 1.55 * airScale * RIG.invI) * dt;
      } else if (!heavyStoppieBraking) {
        if (bike.omega > 0) bike.omega *= Math.exp(-10.0 * dt);
        if (relPitchDeg < -8) {
          bike.omega -= (baseGravityRestoringTau * 0.45 * RIG.invI) * dt;
        }
      } else {
        if (bike.omega > 0) bike.omega *= Math.exp(-3.2 * dt);
        bike.omega = clamp(bike.omega, -4.0, 2.2);
      }
    } else if (rearWheel.grounded && frontWheel.grounded) {
      if (input.leanBack) {
        const gasMult = input.gas ? (0.85 + 0.35 * bike.throttleSmooth) : 0.42;
        const liftTau = baseGravityRestoringTau * cfg.wheelieLiftForce * gasMult * airScale;
        bike.omega -= (liftTau * RIG.invI) * dt;
        bike.omega = Math.max(bike.omega, -cfg.wheelieMaxUpOmega * 0.92);
      } else if (input.leanFwd) {
        if (bike.omega < 0) bike.omega *= Math.exp(-16.0 * dt);
      }
    }
  }

  // Contacts & Zero-Energy Solver
  const fContact = findWheelTerrainContact(frontWheel);
  const rContact = findWheelTerrainContact(rearWheel);

  const cA = Math.cos(bike.angle), sA = Math.sin(bike.angle);
  const hullContacts = [];
  for (let i = 0; i < RIG.hullM.length; i++) {
    const vL = RIG.hullM[i];
    const wx = bike.cx + vL.x * cA - vL.y * sA;
    const wy = bike.cy + vL.x * sA + vL.y * cA;
    const surf = levelRuntime.sampleAt(wx);
    const sd = (wy - surf.y) * surf.ny;
    if (sd < 0) {
      hullContacts.push({ wx, wy, surfY: surf.y, nx: surf.nx, ny: surf.ny, tx: surf.tx, ty: surf.ty, pen: -sd, jN: 0, jT: 0 });
    }
    if (levelRuntime.platforms) {
      for (const pl of levelRuntime.platforms) {
        if (wx < pl.x0 || wx > pl.x1) continue;
        const t = clamp((wx - pl.x0) / (pl.x1 - pl.x0 || 1), 0, 1);
        const py = pl.y0 + (pl.y1 - pl.y0) * t;
        const pSd = (wy - py) * pl.ny;
        if (pSd < 0 && pSd > -0.45) {
          hullContacts.push({ wx, wy, surfY: py, nx: pl.nx, ny: pl.ny, tx: pl.tx, ty: pl.ty, pen: -pSd, jN: 0, jT: 0 });
        }
      }
    }
    if (levelRuntime.gears) {
      for (const g of levelRuntime.gears) {
        if (g.kind !== 'drive') continue;
        const gx = wx - g.x, gy = wy - g.curY;
        const dist = Math.hypot(gx, gy);
        if (dist < g.radius && dist > 1e-4) {
          const nx = gx / dist, ny = gy / dist;
          hullContacts.push({ wx, wy, surfY: g.curY, nx, ny, tx: -ny, ty: nx, pen: g.radius - dist, jN: 0, jT: 0 });
        }
      }
    }
  }
  suspState.hullContacts = hullContacts;

  if (!riderState.crashed && (fContact || rContact || hullContacts.length > 0)) {
    const surfNow = levelRuntime.sampleAt(bike.cx);
    const slopeNow = Math.atan2(surfNow.nx, -surfNow.ny);
    const absRelDeg = Math.abs(wrapAngle(bike.angle - slopeNow)) / DEG2RAD;
    if (absRelDeg > 110) triggerHeadCrash();
  }

  const nowGrounded = Boolean(fContact || rContact);
  if (!nowGrounded) {
    gameplay.wasAirborne = true;
    gameplay.airTime += dt;
    gameplay.maxAirDropVel = Math.max(gameplay.maxAirDropVel, bike.vy);
    gameplay.airAngleAccum += bike.omega * dt;
    if (gameplay.airTime > 0.16 && !gameplay.hopLocked) {
      gameplay.hopLocked = true;
      gameplay.recoveryTimer = 0;
      gameplay.lastTakeoffStyle = (Math.abs(bike.vx) * 3.6 < 10 && !input.gas) ? 'stationary' : 'moving';
    }
  } else {
    if (gameplay.wasAirborne) {
      if (gameplay.airTime > 0.16 && Math.abs(gameplay.airAngleAccum) >= 5.5 && !riderState.crashed) {
        const flips = Math.max(1, Math.round(Math.abs(gameplay.airAngleAccum) / (Math.PI * 1.85)));
        gameplay.flipCount += flips;
        gameplay.trickText = gameplay.airAngleAccum < 0
          ? (flips > 1 ? `${flips}x BACKFLIP!` : 'پشتک تمیز! +50 🪙')
          : 'پشتک جلو! +50 🪙';
        gameplay.trickTimer = 2.0;
      }
      const impactScale = clamp((gameplay.maxAirDropVel - 1.5) / 7.5, 0.15, 1.0);
      if (gameplay.hopLocked || gameplay.airTime > 0.18) {
        gameplay.hopLocked = true;
        gameplay.recoveryTimer = 0;
        gameplay.recoveryDuration = (0.28 + impactScale * 0.22) * cfg.recoveryScale;
        riderState.landingStyle = (Math.abs(bike.vx) * 3.6 < 10 && !input.gas && gameplay.lastTakeoffStyle === 'stationary')
          ? 'stationary' : 'moving';
        riderState.crouchBlend = Math.max(riderState.crouchBlend, 0.35 + impactScale * 0.65);
        riderState.crouchHoldTimer = 0.05 + impactScale * 0.06;
      }
      if (gameplay.maxAirDropVel > 4.0) {
        gameplay.camShake = Math.min(1, (gameplay.maxAirDropVel - 4.0) / 7.0);
        gameplay.impactFlash = gameplay.camShake;
      }
      gameplay.wasAirborne = false;
      gameplay.airTime = 0;
      gameplay.maxAirDropVel = 0;
      gameplay.airAngleAccum = 0;
    }
  }

  let jFContactN = 0, jFContactT = 0;
  let jRContactN = 0, jRContactT = 0;
  let jForkStop = 0, jRearStop = 0;

  const atForkLock = sFork <= RIG.forkSLockM;
  const atForkExt = sFork >= RIG.forkSExtM;
  const atRearLock = alphaRear >= RIG.rearMaxA;
  const atRearExt = alphaRear <= RIG.rearMinA;

  const solveWheelContactVel = (wheel, ct, isFront) => {
    if (!ct) return;
    const vn = wheel.vx * ct.nx + wheel.vy * ct.ny;
    let targetVn = 0;
    if (vn < -2.0) targetVn = -vn * RIG.tireRestitution;
    const dJn = (targetVn - vn) / wheel.invM;
    const oldJn = isFront ? jFContactN : jRContactN;
    const newJn = Math.max(0, oldJn + dJn);
    const applyJn = newJn - oldJn;
    if (isFront) jFContactN = newJn; else jRContactN = newJn;

    wheel.vx += ct.nx * applyJn * wheel.invM;
    wheel.vy += ct.ny * applyJn * wheel.invM;

    const vt = wheel.vx * ct.tx + wheel.vy * ct.ty - (ct.surfaceVel || 0) - wheel.omega * wheel.radius;
    const kT = wheel.invM + (wheel.radius * wheel.radius) * wheel.invI;
    const dJt = -vt / kT;
    const maxFric = RIG.tireFriction * newJn;
    const oldJt = isFront ? jFContactT : jRContactT;
    const newJt = clamp(oldJt + dJt, -maxFric, maxFric);
    const applyJt = newJt - oldJt;
    if (isFront) jFContactT = newJt; else jRContactT = newJt;

    wheel.vx += ct.tx * applyJt * wheel.invM;
    wheel.vy += ct.ty * applyJt * wheel.invM;
    wheel.omega -= wheel.radius * applyJt * wheel.invI;
  };

  for (let iter = 0; iter < 16; iter++) {
    {
      const rx = frontWheel.x - bike.cx, ry = frontWheel.y - bike.cy;
      const vBx = bike.vx - bike.omega * ry, vBy = bike.vy + bike.omega * rx;
      const vPerp = (frontWheel.vx - vBx) * fPerpW.x + (frontWheel.vy - vBy) * fPerpW.y;
      const rCrossP = rx * fPerpW.y - ry * fPerpW.x;
      const kP = frontWheel.invM + RIG.invM + rCrossP * rCrossP * RIG.invI;
      const jp = -vPerp / kP;
      frontWheel.vx += fPerpW.x * jp * frontWheel.invM;
      frontWheel.vy += fPerpW.y * jp * frontWheel.invM;
      applyBikeImpulse(-fPerpW.x * jp, -fPerpW.y * jp, frontWheel.x, frontWheel.y);
    }

    if (atForkLock || atForkExt) {
      const rx = frontWheel.x - bike.cx, ry = frontWheel.y - bike.cy;
      const vBx = bike.vx - bike.omega * ry, vBy = bike.vy + bike.omega * rx;
      const vAx = (frontWheel.vx - vBx) * fAxisW.x + (frontWheel.vy - vBy) * fAxisW.y;
      const rCrossA = rx * fAxisW.y - ry * fAxisW.x;
      const kA = frontWheel.invM + RIG.invM + rCrossA * rCrossA * RIG.invI;
      const dJ = -vAx / kA;
      const oldJ = jForkStop;
      const newJ = atForkLock ? Math.max(0, oldJ + dJ) : Math.min(0, oldJ + dJ);
      const appJ = newJ - oldJ;
      jForkStop = newJ;
      if (iter === 0 && atForkLock && vAx < -0.6) suspState.forkLockFlash = Math.min(1, -vAx * 0.25);
      frontWheel.vx += fAxisW.x * appJ * frontWheel.invM;
      frontWheel.vy += fAxisW.y * appJ * frontWheel.invM;
      applyBikeImpulse(-fAxisW.x * appJ, -fAxisW.y * appJ, frontWheel.x, frontWheel.y);
    }

    {
      const rx = rearWheel.x - bike.cx, ry = rearWheel.y - bike.cy;
      const vBx = bike.vx - bike.omega * ry, vBy = bike.vy + bike.omega * rx;
      const vRad = (rearWheel.vx - vBx) * uRadW.x + (rearWheel.vy - vBy) * uRadW.y;
      const rCrossR = rx * uRadW.y - ry * uRadW.x;
      const kR = rearWheel.invM + RIG.invM + rCrossR * rCrossR * RIG.invI;
      const jr = -vRad / kR;
      rearWheel.vx += uRadW.x * jr * rearWheel.invM;
      rearWheel.vy += uRadW.y * jr * rearWheel.invM;
      applyBikeImpulse(-uRadW.x * jr, -uRadW.y * jr, rearWheel.x, rearWheel.y);
    }

    if (atRearLock || atRearExt) {
      const rx = rearWheel.x - bike.cx, ry = rearWheel.y - bike.cy;
      const vBx = bike.vx - bike.omega * ry, vBy = bike.vy + bike.omega * rx;
      const vT = (rearWheel.vx - vBx) * tUpW.x + (rearWheel.vy - vBy) * tUpW.y;
      const rCrossT = rx * tUpW.y - ry * tUpW.x;
      const kT = rearWheel.invM + RIG.invM + rCrossT * rCrossT * RIG.invI;
      const dJ = -vT / kT;
      const oldJ = jRearStop;
      const newJ = atRearLock ? Math.min(0, oldJ + dJ) : Math.max(0, oldJ + dJ);
      const appJ = newJ - oldJ;
      jRearStop = newJ;
      if (iter === 0 && atRearLock && vT > 0.6) suspState.rearLockFlash = Math.min(1, vT * 0.25);
      rearWheel.vx += tUpW.x * appJ * rearWheel.invM;
      rearWheel.vy += tUpW.y * appJ * rearWheel.invM;
      applyBikeImpulse(-tUpW.x * appJ, -tUpW.y * appJ, rearWheel.x, rearWheel.y);
    }

    solveWheelContactVel(frontWheel, fContact, true);
    solveWheelContactVel(rearWheel, rContact, false);

    for (let i = 0; i < hullContacts.length; i++) {
      const hc = hullContacts[i];
      const rx = hc.wx - bike.cx, ry = hc.wy - bike.cy;
      const vxP = bike.vx - bike.omega * ry, vyP = bike.vy + bike.omega * rx;
      const vn = vxP * hc.nx + vyP * hc.ny;
      const rCrossN = rx * hc.ny - ry * hc.nx;
      const kN = RIG.invM + rCrossN * rCrossN * RIG.invI;
      const targetVn = vn < -1.8 ? -vn * RIG.hullRestitution : 0;
      const dJn = (targetVn - vn) / kN;
      const oldJn = hc.jN;
      hc.jN = Math.max(0, oldJn + dJn);
      const appJn = hc.jN - oldJn;
      applyBikeImpulse(hc.nx * appJn, hc.ny * appJn, hc.wx, hc.wy);

      const vxP2 = bike.vx - bike.omega * ry, vyP2 = bike.vy + bike.omega * rx;
      const vt = vxP2 * hc.tx + vyP2 * hc.ty;
      const rCrossT = rx * hc.ty - ry * hc.tx;
      const kT = RIG.invM + rCrossT * rCrossT * RIG.invI;
      const maxF = RIG.hullFriction * hc.jN;
      const oldJt = hc.jT;
      hc.jT = clamp(oldJt - vt / kT, -maxF, maxF);
      const appJt = hc.jT - oldJt;
      applyBikeImpulse(hc.tx * appJt, hc.ty * appJt, hc.wx, hc.wy);
    }
  }

  frontWheel.grounded = Boolean(fContact);
  frontWheel.normalImpulse = jFContactN;
  if (fContact) {
    frontWheel.contactNormal = { x: fContact.nx, y: fContact.ny };
    frontWheel.contactPt = { x: fContact.cx, y: fContact.cy };
  }
  rearWheel.grounded = Boolean(rContact);
  rearWheel.normalImpulse = jRContactN;
  if (rContact) {
    rearWheel.contactNormal = { x: rContact.nx, y: rContact.ny };
    rearWheel.contactPt = { x: rContact.cx, y: rContact.cy };
  }

  bike.cx += bike.vx * dt;
  bike.cy += bike.vy * dt;
  bike.angle += bike.omega * dt;
  frontWheel.x += frontWheel.vx * dt;
  frontWheel.y += frontWheel.vy * dt;
  frontWheel.spinAngle += frontWheel.omega * dt;
  rearWheel.x += rearWheel.vx * dt;
  rearWheel.y += rearWheel.vy * dt;
  rearWheel.spinAngle += rearWheel.omega * dt;

  // Coupled Positional Projection Pass (Split-Impulse — NEVER alters velocities!)
  const applyPosCorrection = (wheel, dirX, dirY, err) => {
    const rx = wheel.x - bike.cx, ry = wheel.y - bike.cy;
    const rCross = rx * dirY - ry * dirX;
    const wSum = wheel.invM + RIG.invM + rCross * rCross * RIG.invI;
    const lambda = err / wSum;
    wheel.x += dirX * lambda * wheel.invM;
    wheel.y += dirY * lambda * wheel.invM;
    bike.cx -= dirX * lambda * RIG.invM;
    bike.cy -= dirY * lambda * RIG.invM;
    bike.angle -= (rx * (dirY * lambda) - ry * (dirX * lambda)) * RIG.invI;
  };

  for (let pIter = 0; pIter < 5; pIter++) {
    const fcP = findWheelTerrainContact(frontWheel);
    if (fcP && fcP.penetration > 0.0005) {
      const corr = fcP.penetration * 0.85;
      frontWheel.x += fcP.nx * corr;
      frontWheel.y += fcP.ny * corr;
    }
    const rcP = findWheelTerrainContact(rearWheel);
    if (rcP && rcP.penetration > 0.0005) {
      const corr = rcP.penetration * 0.85;
      rearWheel.x += rcP.nx * corr;
      rearWheel.y += rcP.ny * corr;
    }

    const htP = bikeLocalToWorld(RIG.anchorsM.headTube.x, RIG.anchorsM.headTube.y);
    const fAxP = bikeLocalVecToWorld(RIG.forkAxisLocal.x, RIG.forkAxisLocal.y);
    const fPpP = bikeLocalVecToWorld(RIG.forkPerpLocal.x, RIG.forkPerpLocal.y);
    const dxF = frontWheel.x - htP.x, dyF = frontWheel.y - htP.y;
    const errPerp = dxF * fPpP.x + dyF * fPpP.y;
    if (Math.abs(errPerp) > 1e-5) applyPosCorrection(frontWheel, fPpP.x, fPpP.y, -errPerp);

    const sCurP = (frontWheel.x - htP.x) * fAxP.x + (frontWheel.y - htP.y) * fAxP.y;
    if (sCurP < RIG.forkSLockM) applyPosCorrection(frontWheel, fAxP.x, fAxP.y, RIG.forkSLockM - sCurP);
    else if (sCurP > RIG.forkSExtM) applyPosCorrection(frontWheel, fAxP.x, fAxP.y, RIG.forkSExtM - sCurP);

    const pvP = bikeLocalToWorld(RIG.anchorsM.swingarmPivot.x, RIG.anchorsM.swingarmPivot.y);
    const rdx = rearWheel.x - pvP.x, rdy = rearWheel.y - pvP.y;
    const rDist = Math.hypot(rdx, rdy) || 1e-6;
    const errRad = rDist - RIG.rearArmLenM;
    if (Math.abs(errRad) > 1e-5) applyPosCorrection(rearWheel, rdx / rDist, rdy / rDist, -errRad);

    const rLocP = bikeWorldToLocal(rearWheel.x, rearWheel.y);
    const aCurP = Math.atan2(-(rLocP.y - RIG.anchorsM.swingarmPivot.y), -(rLocP.x - RIG.anchorsM.swingarmPivot.x));
    if (aCurP > RIG.rearMaxA || aCurP < RIG.rearMinA) {
      const targetA = clamp(aCurP, RIG.rearMinA, RIG.rearMaxA);
      const tLoc = {
        x: RIG.anchorsM.swingarmPivot.x - RIG.rearArmLenM * Math.cos(targetA),
        y: RIG.anchorsM.swingarmPivot.y - RIG.rearArmLenM * Math.sin(targetA)
      };
      const tW = bikeLocalToWorld(tLoc.x, tLoc.y);
      const ex = tW.x - rearWheel.x, ey = tW.y - rearWheel.y;
      const eLen = Math.hypot(ex, ey);
      if (eLen > 1e-5) applyPosCorrection(rearWheel, ex / eLen, ey / eLen, eLen);
    }

    const cP = Math.cos(bike.angle), sP = Math.sin(bike.angle);
    for (let i = 0; i < RIG.hullM.length; i++) {
      const vL = RIG.hullM[i];
      const wx = bike.cx + vL.x * cP - vL.y * sP;
      const wy = bike.cy + vL.x * sP + vL.y * cP;
      const surf = levelRuntime.sampleAt(wx);
      const pen = -((wy - surf.y) * surf.ny);
      if (pen > 0.001) {
        const corr = pen * 0.55;
        bike.cx += surf.nx * corr;
        bike.cy += surf.ny * corr;
      }
      if (levelRuntime.platforms) {
        for (const pl of levelRuntime.platforms) {
          if (wx < pl.x0 || wx > pl.x1) continue;
          const t = clamp((wx - pl.x0) / (pl.x1 - pl.x0 || 1), 0, 1);
          const py = pl.y0 + (pl.y1 - pl.y0) * t;
          const pPen = -((wy - py) * pl.ny);
          if (pPen > 0.001 && pPen < 0.45) {
            const corr = pPen * 0.55;
            bike.cx += pl.nx * corr;
            bike.cy += pl.ny * corr;
          }
        }
      }
      if (levelRuntime.gears) {
        for (const g of levelRuntime.gears) {
          if (g.kind !== 'drive') continue;
          const gx = wx - g.x, gy = wy - g.curY;
          const dist = Math.hypot(gx, gy);
          if (dist < g.radius && dist > 1e-4) {
            const corr = (g.radius - dist) * 0.55;
            bike.cx += (gx / dist) * corr;
            bike.cy += (gy / dist) * corr;
          }
        }
      }
    }
  }

  const htPost = bikeLocalToWorld(RIG.anchorsM.headTube.x, RIG.anchorsM.headTube.y);
  const fAxPost = bikeLocalVecToWorld(RIG.forkAxisLocal.x, RIG.forkAxisLocal.y);
  suspState.uFork = clamp(RIG.forkSExtM - ((frontWheel.x - htPost.x) * fAxPost.x + (frontWheel.y - htPost.y) * fAxPost.y), 0, RIG.forkTravelM);
  const rLocPost = bikeWorldToLocal(rearWheel.x, rearWheel.y);
  suspState.alphaRear = clamp(Math.atan2(-(rLocPost.y - RIG.anchorsM.swingarmPivot.y), -(rLocPost.x - RIG.anchorsM.swingarmPivot.x)), RIG.rearMinA, RIG.rearMaxA);

  const axRaw = (bike.vx - bike.prevVx) / dt;
  const ayRaw = (bike.vy - bike.prevVy) / dt;
  const alRaw = (bike.omega - bike.prevOmega) / dt;
  const sm = Math.min(1, 22 * dt);
  bike.axInertial += (clamp(axRaw, -35, 35) - bike.axInertial) * sm;
  bike.ayInertial += (clamp(ayRaw, -45, 45) - bike.ayInertial) * sm;
  bike.alphaInertial += (clamp(alRaw, -80, 80) - bike.alphaInertial) * sm;
  bike.prevVx = bike.vx; bike.prevVy = bike.vy; bike.prevOmega = bike.omega;

  suspState.forkLockFlash = Math.max(0, suspState.forkLockFlash - dt * 4.5);
  suspState.rearLockFlash = Math.max(0, suspState.rearLockFlash - dt * 4.5);
  gameplay.impactFlash = Math.max(0, gameplay.impactFlash - dt * 3.8);
  gameplay.camShake = Math.max(0, gameplay.camShake - dt * 4.5);
  if (gameplay.trickTimer > 0) gameplay.trickTimer = Math.max(0, gameplay.trickTimer - dt);
}

// =========================================================================
// RIDER XPBD SOLVER & RAGDOLL
// =========================================================================
function solveRiderHardPin(bodyA, localA, bodyB, localB) {
  const pA = riderLocalToWorld(bodyA, localA);
  const pB = riderLocalToWorld(bodyB, localB);
  const dx = pB.x - pA.x, dy = pB.y - pA.y, dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return;
  const nx = dx / dist, ny = dy / dist;
  const rAx = pA.x - bodyA.x, rAy = pA.y - bodyA.y;
  const rBx = pB.x - bodyB.x, rBy = pB.y - bodyB.y;
  const rAn = rAx * ny - rAy * nx, rBn = rBx * ny - rBy * nx;
  const denom = bodyA.invM + rAn * rAn * bodyA.invI + bodyB.invM + rBn * rBn * bodyB.invI;
  if (denom < 1e-12) return;
  const lambda = dist / denom, px = lambda * nx, py = lambda * ny;
  if (bodyA.invM > 0) {
    bodyA.x += px * bodyA.invM; bodyA.y += py * bodyA.invM;
    bodyA.angle += (rAx * py - rAy * px) * bodyA.invI;
  }
  if (bodyB.invM > 0) {
    bodyB.x -= px * bodyB.invM; bodyB.y -= py * bodyB.invM;
    bodyB.angle -= (rBx * py - rBy * px) * bodyB.invI;
  }
}

function solveRiderAngleLimit(bodyA, bodyB, restDelta, minOff, maxOff) {
  const diff = wrapAngle((bodyB.angle - bodyA.angle) - restDelta);
  let err = 0;
  if (diff < minOff) err = minOff - diff;
  else if (diff > maxOff) err = maxOff - diff;
  else return;
  const w = bodyA.invI + bodyB.invI;
  if (w < 1e-12) return;
  const dTheta = err / w;
  if (bodyA.invI > 0) bodyA.angle -= dTheta * bodyA.invI;
  if (bodyB.invI > 0) bodyB.angle += dTheta * bodyB.invI;
}

export function triggerHeadCrash(reason = 'آخ! کله پژمان خورد زمین!') {
  if (riderState.crashed) return;
  riderState.crashed = true;
  riderState.crashReason = reason;

  const c = Math.cos(bike.angle), s = Math.sin(bike.angle);
  for (const seg of RIDER_SEGMENTS) {
    const lxM = (seg.x - RIG.com.x) * U2M;
    const lyM = (seg.y - RIG.com.y) * U2M;
    const wxM = bike.cx + lxM * c - lyM * s;
    const wyM = bike.cy + lxM * s + lyM * c;

    const vLxM = seg.vx * U2M, vLyM = seg.vy * U2M;
    const vWxM = bike.vx - bike.omega * (wyM - bike.cy) + (vLxM * c - vLyM * s);
    const vWyM = bike.vy + bike.omega * (wxM - bike.cx) + (vLxM * s + vLyM * c);

    seg.x = wxM * UNITS_PER_METER;
    seg.y = wyM * UNITS_PER_METER;
    seg.angle = seg.angle + bike.angle;
    seg.vx = vWxM * UNITS_PER_METER;
    seg.vy = vWyM * UNITS_PER_METER;
    seg.omega = seg.omega + bike.omega;
    seg.prevX = seg.x; seg.prevY = seg.y; seg.prevAngle = seg.angle;
  }
}

function stepRiderPhysics(dt) {
  const ph = activeConfig.pejmanPhase;
  if (!riderState.crashed) {
    const normFront = suspState.uFork / RIG.forkTravelM;
    const normRear = clamp((suspState.alphaRear - RIG.rearMinA) / (RIG.rearMaxA - RIG.rearMinA), 0, 1);
    const restAvg = 0.5 * (RIG.fork.restSag + RIG.rear.restSagRatio);
    const suspExcess = Math.max(0, (normFront + normRear) * 0.5 - restAvg) / (1 - restAvg);

    if (riderState.crouchHoldTimer > 0) {
      riderState.crouchHoldTimer = Math.max(0, riderState.crouchHoldTimer - dt);
    } else {
      const targetCrouch = clamp(suspExcess * 1.08, 0, 1);
      const rate = targetCrouch > riderState.crouchBlend ? 22 : 7.5;
      riderState.crouchBlend += (targetCrouch - riderState.crouchBlend) * Math.min(1, rate * dt);
    }

    const leanTarget = (input.leanFwd ? 1 : 0) - (input.leanBack ? 1 : 0);
    riderState.leanBias += (leanTarget - riderState.leanBias) * Math.min(1, 10 * dt);

    const c = Math.cos(bike.angle), s = Math.sin(bike.angle);
    const gNetWorldY = TUNE.gravity * (1 - ph.posturalSupport) - bike.ayInertial * 0.45;
    const gNetWorldX = -bike.axInertial * 0.40;
    const locAx = (gNetWorldX * c + gNetWorldY * s) * UNITS_PER_METER;
    const locAy = (-gNetWorldX * s + gNetWorldY * c) * UNITS_PER_METER;

    const linDamp = Math.exp(-2.6 * dt);
    const angDamp = Math.exp(-3.4 * dt);

    for (const seg of RIDER_SEGMENTS) {
      seg.vx = (seg.vx + locAx * dt) * linDamp;
      seg.vy = (seg.vy + locAy * dt) * linDamp;
      seg.omega *= angDamp;
    }

    const cb = riderState.crouchBlend;
    const isStationaryStyle = riderState.landingStyle === 'stationary';
    const airborne = !frontWheel.grounded && !rearWheel.grounded;
    const airTuck = airborne ? clamp(gameplay.airTime * 3, 0, 1) * 0.24 : 0;

    let seatOffX = 0, seatOffY = ph.seatSagY, torsoLeanOffsetDeg = 0;
    if (isStationaryStyle) {
      seatOffX = cb * 20 + riderState.leanBias * 14;
      seatOffY += cb * 18;
      torsoLeanOffsetDeg = cb * 22 + riderState.leanBias * 12 + airTuck * 8;
    } else {
      seatOffX = -cb * 22 + riderState.leanBias * 16 - airTuck * 10;
      seatOffY += cb * 22 + airTuck * 10;
      torsoLeanOffsetDeg = cb * 16 + riderState.leanBias * 14 + airTuck * 10;
    }
    const frontDiveDiff = clamp(normFront - normRear, -0.5, 0.5);
    seatOffX -= frontDiveDiff * 12;

    const seatJ = RIDER_JOINTS[9];
    const pSeat = { x: seatJ.localA.x + seatOffX, y: seatJ.localA.y + seatOffY };
    const pPelv = riderLocalToWorld(seatJ.bodyB, seatJ.localB);
    const rPx = pPelv.x - seatJ.bodyB.x, rPy = pPelv.y - seatJ.bodyB.y;
    const vPelvX = seatJ.bodyB.vx - seatJ.bodyB.omega * rPy;
    const vPelvY = seatJ.bodyB.vy + seatJ.bodyB.omega * rPx;

    const seatK = ph.seatStiffness * RIDER_MASS_SCALE;
    const seatC = ph.seatDamping * RIDER_MASS_SCALE;
    const sFx = seatK * (pSeat.x - pPelv.x) - seatC * vPelvX;
    const sFy = seatK * (pSeat.y - pPelv.y) - seatC * vPelvY;
    seatJ.bodyB.vx += sFx * seatJ.bodyB.invM * dt;
    seatJ.bodyB.vy += sFy * seatJ.bodyB.invM * dt;
    seatJ.bodyB.omega += (rPx * sFy - rPy * sFx) * seatJ.bodyB.invI * dt;

    const wrappedPitch = wrapAngle(bike.angle);
    const headTargetCounter = clamp(-wrappedPitch * 0.72, -22 * DEG2RAD, 24 * DEG2RAD);

    for (const j of RIDER_JOINTS) {
      let targetDelta = j.restDelta;
      if (j.id === 'waist') targetDelta = j.restDelta + torsoLeanOffsetDeg * DEG2RAD;
      else if (j.id === 'neck') targetDelta = j.restDelta + headTargetCounter - torsoLeanOffsetDeg * 0.55 * DEG2RAD;
      else if (j.id === 'elbow') targetDelta = j.restDelta - cb * 24 * DEG2RAD;
      else if (j.id === 'hip') targetDelta = j.restDelta + cb * 14 * DEG2RAD;

      const curDelta = wrapAngle(j.bodyB.angle - j.bodyA.angle);
      const angErr = wrapAngle(targetDelta - curDelta);
      const relOmega = j.bodyB.omega - j.bodyA.omega;
      const torque = (j.muscleK * RIDER_MASS_SCALE * ph.muscleScale) * angErr - (j.muscleC * RIDER_MASS_SCALE) * relOmega;
      if (j.bodyA.invI > 0) j.bodyA.omega -= torque * j.bodyA.invI * dt;
      if (j.bodyB.invI > 0) j.bodyB.omega += torque * j.bodyB.invI * dt;
    }

    for (const seg of RIDER_SEGMENTS) {
      seg.prevX = seg.x; seg.prevY = seg.y; seg.prevAngle = seg.angle;
      seg.x += seg.vx * dt; seg.y += seg.vy * dt; seg.angle += seg.omega * dt;
    }
    for (let iter = 0; iter < 18; iter++) {
      for (const j of RIDER_JOINTS) {
        if (j.isHardPin) solveRiderHardPin(j.bodyA, j.localA, j.bodyB, j.localB);
        solveRiderAngleLimit(j.bodyA, j.bodyB, j.restDelta, j.minOff, j.maxOff);
      }
    }
    const invDt = 1 / dt;
    for (const seg of RIDER_SEGMENTS) {
      seg.vx = (seg.x - seg.prevX) * invDt;
      seg.vy = (seg.y - seg.prevY) * invDt;
      seg.omega = wrapAngle(seg.angle - seg.prevAngle) * invDt;
    }

    const headSeg = RIDER_BY_ID.head;
    const torsoSeg = RIDER_BY_ID.torso;
    const crashProbes = [
      { pt: riderLocalToWorld(headSeg, { x: 14, y: 0 }), r: 0.095 },
      { pt: riderLocalToWorld(headSeg, { x: 0, y: -14 }), r: 0.095 },
      { pt: riderLocalToWorld(torsoSeg, { x: 12, y: -18 }), r: 0.090 }
    ];
    for (const probe of crashProbes) {
      const locM = designToComLocal(probe.pt);
      const wPos = bikeLocalToWorld(locM.x, locM.y);
      const surf = levelRuntime.sampleAt(wPos.x);
      if ((wPos.y - surf.y) * surf.ny < probe.r) {
        triggerHeadCrash();
        break;
      }
    }
  } else {
    const gDesign = TUNE.gravity * UNITS_PER_METER;
    const linD = Math.exp(-0.6 * dt), angD = Math.exp(-1.5 * dt);
    for (const seg of RIDER_SEGMENTS) {
      seg.vy += gDesign * dt;
      seg.vx *= linD; seg.vy *= linD; seg.omega *= angD;
      seg.prevX = seg.x; seg.prevY = seg.y; seg.prevAngle = seg.angle;
      seg.x += seg.vx * dt; seg.y += seg.vy * dt; seg.angle += seg.omega * dt;
    }
    for (let iter = 0; iter < 14; iter++) {
      for (let ji = 0; ji < 7; ji++) {
        const j = RIDER_JOINTS[ji];
        solveRiderHardPin(j.bodyA, j.localA, j.bodyB, j.localB);
        solveRiderAngleLimit(j.bodyA, j.bodyB, j.restDelta, j.minOff, j.maxOff);
      }
      for (const seg of RIDER_SEGMENTS) {
        const xM = seg.x * U2M, yM = seg.y * U2M, rM = seg.radius * U2M;
        const surf = levelRuntime.sampleAt(xM);
        const sd = (yM - surf.y) * surf.ny;
        if (sd < rM) {
          const pen = (rM - sd) * UNITS_PER_METER;
          seg.x += surf.nx * pen * 0.75;
          seg.y += surf.ny * pen * 0.75;
        }
      }
    }
    const invDt = 1 / dt;
    for (const seg of RIDER_SEGMENTS) {
      seg.vx = (seg.x - seg.prevX) * invDt;
      seg.vy = (seg.y - seg.prevY) * invDt;
      seg.omega = wrapAngle(seg.angle - seg.prevAngle) * invDt;
      const surf = levelRuntime.sampleAt(seg.x * U2M);
      const sd = (seg.y * U2M - surf.y) * surf.ny;
      if (sd <= seg.radius * U2M + 0.015) {
        const vn = seg.vx * surf.nx + seg.vy * surf.ny;
        if (vn < 0) { seg.vx -= surf.nx * vn * 1.1; seg.vy -= surf.ny * vn * 1.1; }
        const vt = seg.vx * surf.tx + seg.vy * surf.ty;
        seg.vx -= surf.tx * vt * Math.min(1, 10 * dt);
        seg.vy -= surf.ty * vt * Math.min(1, 10 * dt);
        seg.omega *= Math.exp(-8 * dt);
      }
    }
  }
}

// =========================================================================
// STAGE GAMEPLAY STEP (Coins, Checkpoints, Wheelie Timer, Ghost, Finish)
// =========================================================================
function stepLevelGameplay(dt) {
  if (!levelRuntime || gameplay.finished) return;

  if (!riderState.crashed) {
    gameplay.elapsedTime += dt;

    // Accumulate valid wheelie time
    const pitchDeg = Math.round(bike.relPitchDeg);
    if (rearWheel.grounded && !frontWheel.grounded && pitchDeg > 14 && pitchDeg < 92) {
      gameplay.wheelieTime += dt;
    }

    // Collect coins
    for (const coin of levelRuntime.coins) {
      if (coin.collected) continue;
      if (Math.hypot(bike.cx - coin.x, bike.cy - coin.y) < 0.85) {
        coin.collected = true;
        gameplay.coinsCollected += 10;
      }
    }

    // Checkpoints
    for (const cp of levelRuntime.checkpoints) {
      if (!cp.reached && bike.cx >= cp.x) {
        cp.reached = true;
        gameplay.lastCheckpointX = cp.x;
        gameplay.trickText = 'چک‌پوینت ذخیره شد ✓';
        gameplay.trickTimer = 1.4;
      }
    }

    // Ghost Racer (Kinematic — zero extra physics cost!)
    const g = levelRuntime.ghost;
    if (g && !g.finished) {
      const surfG = levelRuntime.sampleAt(g.x);
      const slopeBoost = clamp(1 - surfG.ty * 0.45, 0.72, 1.25);
      g.x += g.baseSpeedMs * slopeBoost * dt;
      const newSurf = levelRuntime.sampleAt(g.x);
      g.y = newSurf.y - 0.55;
      g.angle = Math.atan2(newSurf.nx, -newSurf.ny);
      if (g.x >= g.finishX) {
        g.finished = true;
        g.finishTime = gameplay.elapsedTime;
      }
    }

    // Finish Line
    if (bike.cx >= levelRuntime.def.finishX) {
      gameplay.finished = true;
      gameplay.wonRace = !levelRuntime.ghost || !levelRuntime.ghost.finished;
    }
  }
}

// =========================================================================
// STAGE OBSTACLES, GEARS, PITS & DYNAMIC PROPS (CRATES / BARRELS)
// =========================================================================
function collideCircleWithProp(cx, cy, vx, vy, rCircle, invMassCircle, prop) {
  const dx = prop.x - cx, dy = prop.y - cy;
  const rSum = rCircle + prop.radius;
  if (Math.abs(dx) > rSum || Math.abs(dy) > rSum) return false;
  const dist = Math.hypot(dx, dy);
  if (dist >= rSum || dist < 1e-5) return false;

  prop.awake = true;
  const nx = dx / dist, ny = dy / dist;
  const pen = rSum - dist;
  prop.x += nx * pen * 0.88;
  prop.y += ny * pen * 0.88;

  const rvx = prop.vx - vx, rvy = prop.vy - vy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const propInvM = 1 / prop.mass;
    const j = -(1 + 0.35) * vn / (propInvM + invMassCircle * 0.35);
    prop.vx += nx * j * propInvM;
    prop.vy += ny * j * propInvM;
    prop.omega += (nx * rvy - ny * rvx) * 2.2;
    return { jx: -nx * j * 0.28, jy: -ny * j * 0.28 };
  }
  return false;
}

function stepLevelObstacles(dt) {
  if (!levelRuntime) return;
  const { gears, pits, props, sampleSupportAt } = levelRuntime;

  // 1. Update spinning gears & check serrated hazard impacts
  if (gears && gears.length > 0) {
    const headSeg = RIDER_BY_ID.head;
    let headWx = bike.cx, headWy = bike.cy - 0.55;
    if (headSeg && !riderState.crashed) {
      const cA = Math.cos(bike.angle), sA = Math.sin(bike.angle);
      const lxM = (headSeg.x - RIG.com.x) * U2M;
      const lyM = (headSeg.y - RIG.com.y) * U2M;
      headWx = bike.cx + lxM * cA - lyM * sA;
      headWy = bike.cy + lxM * sA + lyM * cA;
    }

    for (const g of gears) {
      g.angle += g.omega * dt;
      if (g.bobAmp) {
        g.curY = g.baseY + Math.sin(gameplay.elapsedTime * (g.bobFreq || 2.0) + (g.phase || 0)) * g.bobAmp;
      }
      if (g.kind === 'hazard' && !riderState.crashed && !gameplay.finished) {
        if (Math.abs(bike.cx - g.x) > g.radius + 1.5) continue;
        const hitR = g.radius * 0.88;
        const hitWheelF = Math.hypot(frontWheel.x - g.x, frontWheel.y - g.curY) < hitR + frontWheel.radius * 0.85;
        const hitWheelR = Math.hypot(rearWheel.x - g.x, rearWheel.y - g.curY) < hitR + rearWheel.radius * 0.85;
        const hitChassis = Math.hypot(bike.cx - g.x, bike.cy - g.curY) < hitR + 0.30;
        const hitHead = Math.hypot(headWx - g.x, headWy - g.curY) < hitR + 0.20;
        if (hitWheelF || hitWheelR || hitChassis || hitHead) {
          triggerHeadCrash('آخ! برخورد با چرخ‌دنده تیغ‌دار!');
          bike.vx *= 0.25;
          bike.vy -= 3.6;
          bike.omega += (bike.cx < g.x ? -5.0 : 5.0);
          gameplay.camShake = 1.0;
          gameplay.impactFlash = 0.85;
        }
      }
    }
  }

  // 2. Check chasm pit falls
  if (pits && pits.length > 0 && !riderState.crashed && !gameplay.finished) {
    for (const pit of pits) {
      if (bike.cx > pit.startX + 0.35 && bike.cx < pit.endX - 0.35 && bike.cy > pit.triggerY) {
        triggerHeadCrash(`آخ! افتادی توی ${pit.label || 'چاله'}!`);
        gameplay.camShake = 0.85;
        break;
      }
    }
  }

  // 3. Step dynamic knockable obstacles (crates & barrels)
  if (props && props.length > 0) {
    const gAcc = TUNE.gravity;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (!p.awake && Math.abs(p.x - bike.cx) < p.radius + 1.8 && Math.abs(p.y - bike.cy) < 2.2) {
        p.awake = true;
      }
      if (!p.awake) continue;

      p.vy += gAcc * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.omega * dt;

      // Resolve against support surface (terrain + elevated bridge decks)
      const surf = sampleSupportAt ? sampleSupportAt(p.x, p.y) : levelRuntime.sampleAt(p.x);
      const sd = (p.y - surf.y) * surf.ny;
      if (sd < p.radius) {
        const pen = p.radius - sd;
        p.x += surf.nx * pen;
        p.y += surf.ny * pen;
        const vn = p.vx * surf.nx + p.vy * surf.ny;
        if (vn < 0) {
          p.vx -= surf.nx * vn * 1.12;
          p.vy -= surf.ny * vn * 1.12;
        }
        const vt = p.vx * surf.tx + p.vy * surf.ty;
        const fric = p.kind === 'barrel' ? 1.8 : 6.5;
        p.vx -= surf.tx * vt * Math.min(1, fric * dt);
        p.vy -= surf.ty * vt * Math.min(1, fric * dt);
        if (p.kind === 'barrel') p.omega = (vt / p.radius) * 0.7;
        else p.omega *= Math.exp(-5.0 * dt);
      }

      // Collide with wheels & chassis
      const impF = collideCircleWithProp(frontWheel.x, frontWheel.y, frontWheel.vx, frontWheel.vy, frontWheel.radius, frontWheel.invM, p);
      if (impF) {
        frontWheel.vx += impF.jx * frontWheel.invM;
        frontWheel.vy += impF.jy * frontWheel.invM;
      }
      const impR = collideCircleWithProp(rearWheel.x, rearWheel.y, rearWheel.vx, rearWheel.vy, rearWheel.radius, rearWheel.invM, p);
      if (impR) {
        rearWheel.vx += impR.jx * rearWheel.invM;
        rearWheel.vy += impR.jy * rearWheel.invM;
      }
      const impB = collideCircleWithProp(bike.cx, bike.cy, bike.vx, bike.vy, 0.36, RIG.invM, p);
      if (impB) {
        bike.vx += impB.jx * RIG.invM;
        bike.vy += impB.jy * RIG.invM;
      }
    }

    // Simple prop-vs-prop scatter for awake props
    for (let i = 0; i < props.length; i++) {
      const a = props[i];
      if (!a.awake) continue;
      for (let j = i + 1; j < props.length; j++) {
        const b = props[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const rSum = a.radius + b.radius;
        if (Math.abs(dx) > rSum || Math.abs(dy) > rSum) continue;
        const d = Math.hypot(dx, dy);
        if (d < rSum && d > 1e-4) {
          b.awake = true;
          const nx = dx / d, ny = dy / d, overlap = (rSum - d) * 0.5;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const imp = vn * 0.65;
            a.vx += nx * imp; a.vy += ny * imp;
            b.vx -= nx * imp; b.vy -= ny * imp;
          }
        }
      }
    }
  }
}

export function stepPhysicsFrame(dt) {
  if (!activeConfig || !levelRuntime) return;
  stepLevelObstacles(dt);
  stepVehiclePhysics(dt);
  stepRiderPhysics(dt);
  stepLevelGameplay(dt);
}
