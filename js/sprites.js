// =========================================================================
// TIGHT-TRIMMED WEBP SPRITE REGISTRY & BLUEPRINT CALIBRATION SPECS
// Every pivot (u, v) is measured on the visible non-transparent element bbox
// (assets/sprites/*.webp), mapped directly onto bikes.js / physics.js anchors.
// =========================================================================

const SPRITE_KEYS = [
  'cg125_chassis', 'wego_chassis', 'apache_chassis', 'mx450_chassis',
  'cg125_wheel', 'wego_wheel', 'apache_wheel', 'mx450_wheel',
  'urban_fork_upper', 'urban_fork_lower', 'mx450_fork_upper', 'mx450_fork_lower',
  'urban_swingarm', 'wego_cvt', 'urban_shock', 'mx450_swingarm', 'mx450_shock',
  'mx450_rocker', 'mx450_pullrod',
  'pejman_head', 'pejman_torso', 'pejman_upperArm', 'pejman_forearm',
  'pejman_pelvis', 'pejman_thigh', 'pejman_shin', 'pejman_boot',
  'pejman2_head', 'pejman2_torso', 'pejman2_upperArm', 'pejman2_pelvis',
  'pejman2_thigh', 'pejman2_shin', 'pejman2_boot',
  'pejman3_head', 'pejman3_torso', 'pejman3_upperArm',
  'pejman3_pelvis', 'pejman3_thigh', 'pejman3_shin', 'pejman3_boot',
  'pejman4_head', 'pejman4_torso', 'pejman4_upperArm', 'pejman4_forearm',
  'pejman4_pelvis', 'pejman4_thigh', 'pejman4_shin', 'pejman4_boot',
  'menu_garage_bg', 'garage_interior_bg', 'garage_panel_bg', 'garage_card_yellow',
  'menu_logo_esi', 'menu_coin_bar', 'coin_ghoroon',
  'pejman_menu_1', 'pejman_menu_2', 'pejman_menu_3', 'pejman_menu_4',
  'btn_plate_gold', 'btn_plate_teal',
  'upg_icon_engine', 'upg_icon_suspension', 'upg_icon_tires', 'upg_icon_chassis'
];

export const MENU_PEJMAN_KEYS = {
  1: 'pejman_menu_1',
  2: 'pejman_menu_2',
  3: 'pejman_menu_3',
  4: 'pejman_menu_4'
};

const SPRITE_VERSION = '20261203h';
export const SPRITES = Object.create(null);
let preloadStarted = false;

export function preloadGameSprites() {
  if (preloadStarted) return;
  preloadStarted = true;
  for (const key of SPRITE_KEYS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = `./assets/sprites/${key}.webp?v=${SPRITE_VERSION}`;
    SPRITES[key] = img;
  }
}

export function getReadySprite(key) {
  const img = SPRITES[key];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

// Calibrated per-bike chassis & wheel alignment against RIG.anchorsDesign
export const BIKE_SPRITE_SPECS = {
  cg125: {
    wheelKey: 'cg125_wheel',
    wheelCx: 0.4992,
    wheelCy: 0.4996,
    wheelOuterRNorm: 0.496,
    chassisKey: 'cg125_chassis',
    p0Anchor: 'swingarmPivot',
    p1Anchor: 'headTube',
    p0Uv: [0.390, 0.805],
    p1Uv: [0.840, 0.265],
    forkType: 'urban',
    rearType: 'urban'
  },
  wego: {
    wheelKey: 'wego_wheel',
    wheelCx: 0.4989,
    wheelCy: 0.4994,
    wheelOuterRNorm: 0.496,
    chassisKey: 'wego_chassis',
    p0Anchor: 'seat',
    p1Anchor: 'handlebars',
    p0Uv: [0.310, 0.495],
    p1Uv: [0.725, 0.235],
    forkType: 'wego',
    rearType: 'wego'
  },
  apache: {
    wheelKey: 'apache_wheel',
    wheelCx: 0.5000,
    wheelCy: 0.4996,
    wheelOuterRNorm: 0.496,
    chassisKey: 'apache_chassis',
    p0Anchor: 'swingarmPivot',
    p1Anchor: 'headTube',
    p0Uv: [0.415, 0.700],
    p1Uv: [0.850, 0.240],
    forkType: 'apache',
    rearType: 'urban'
  },
  mx450: {
    wheelKey: 'mx450_wheel',
    wheelCx: 0.5123,
    wheelCy: 0.4996,
    wheelOuterRNorm: 0.4787,
    chassisKey: 'mx450_chassis',
    p0Anchor: 'swingarmPivot',
    p1Anchor: 'headTube',
    p0Uv: [0.425, 0.805],
    p1Uv: [0.840, 0.215],
    forkType: 'mx450',
    rearType: 'mx450'
  }
};

export const FORK_SPRITE_SPECS = {
  urban: {
    upperKey: 'urban_fork_upper',
    upperPinU: 0.500,
    upperPinV: 0.145,
    upperBotV: 0.990,
    upperExtraBotU: 10,
    lowerKey: 'urban_fork_lower',
    lowerAxleU: 0.500,
    lowerAxleV: 0.895,
    fenderArchSpanV: 0.750,
    fenderClearanceU: 9.0
  },
  wego: {
    upperKey: 'urban_fork_upper',
    upperPinU: 0.500,
    upperPinV: 0.145,
    upperBotV: 0.990,
    upperExtraBotU: 16,
    upperWidthScale: 0.78,
    lowerKey: 'urban_fork_lower',
    lowerAxleU: 0.500,
    lowerAxleV: 0.895,
    fenderArchSpanV: 0.750,
    fenderClearanceU: 1.5,
    lowerWidthScale: 0.78,
    drawBehindChassis: true
  },
  apache: {
    upperKey: 'urban_fork_upper',
    upperPinU: 0.500,
    upperPinV: 0.145,
    upperBotV: 0.990,
    upperExtraBotU: 10,
    lowerKey: 'urban_fork_lower',
    lowerAxleU: 0.500,
    lowerAxleV: 0.895,
    fenderArchSpanV: 0.750,
    fenderClearanceU: 4.5,
    lowerWidthScale: 0.92
  },
  mx450: {
    upperKey: 'mx450_fork_upper',
    upperPinU: 0.500,
    upperPinV: 0.140,
    upperBotV: 0.980,
    upperExtraBotU: 14,
    upperWidthScale: 0.62,
    lowerKey: 'mx450_fork_lower',
    lowerAxleU: 0.590,
    lowerAxleV: 0.915,
    lowerTopV: 0.040,
    lowerExtraTopU: 8,
    lowerWidthScale: 0.68
  }
};

export const REAR_SPRITE_SPECS = {
  urban: {
    shockKey: 'urban_shock',
    shockTopUv: [0.335, 0.060],
    shockBotUv: [0.320, 0.935],
    armKey: 'urban_swingarm',
    armAxleUv: [0.091, 0.570],
    armPivotUv: [0.916, 0.490]
  },
  wego: {
    shockKey: 'urban_shock',
    shockTopUv: [0.335, 0.060],
    shockBotUv: [0.320, 0.935],
    armKey: 'wego_cvt',
    armAxleUv: [0.125, 0.610],
    armPivotUv: [0.895, 0.610]
  },
  mx450: {
    shockKey: 'mx450_shock',
    shockTopUv: [0.340, 0.062],
    shockBotUv: [0.345, 0.942],
    armKey: 'mx450_swingarm',
    armAxleUv: [0.095, 0.510],
    armPivotUv: [0.915, 0.500],
    rockerKey: 'mx450_rocker',
    rockerFrameUv: [0.8833, 0.5645],
    rockerPullUv: [0.2792, 0.8750],
    rockerShockUv: [0.1264, 0.1378],
    pullrodKey: 'mx450_pullrod',
    pullrodArmUv: [0.0900, 0.4761],
    pullrodBellUv: [0.9108, 0.4761]
  }
};

// Pejman Phase 1 articulated body specs in segment-local coordinates (x0..x1)
export const PEJMAN_P1_SPECS = {
  pelvis:   { key: 'pejman_pelvis',   drawH: 68.0,  pinU: 0.42,   pinV: 0.50,   rotOffset: Math.PI / 2 - 0.14 },
  torso:    { key: 'pejman_torso',    drawH: 130.5, pinU: 0.3777, pinV: 0.5364, rotOffset: Math.PI / 2 + 0.04 },
  head:     { key: 'pejman_head',     drawH: 74.5,  pinU: 0.3435, pinV: 0.7166, rotOffset: Math.PI / 2 + 0.22 },
  boot:     { key: 'pejman_boot',     off0: [-8, -3],  off1: [8, 2],  u0: 0.25,  v0: 0.34, u1: 0.84,  v1: 0.66, perpScale: 0.92 },
  shin:     { key: 'pejman_shin',     off0: [0, 0],    off1: [3, 1],  u0: 0.14,  v0: 0.50, u1: 0.90,  v1: 0.50, perpScale: 0.82 },
  thigh:    { key: 'pejman_thigh',    off0: [-6, -1],  off1: [0, 0],  u0: 0.16,  v0: 0.50, u1: 0.85,  v1: 0.50, perpScale: 0.56 },
  upperArm: { key: 'pejman_upperArm', off0: [-11, 2],  off1: [6, 0],  u0: 0.064, v0: 0.50, u1: 0.870, v1: 0.50, perpScale: 0.88 },
  forearm:  { key: 'pejman_forearm',  off0: [-8, 0],   off1: [5, 3],  u0: 0.14,  v0: 0.45, u1: 0.86,  v1: 0.52, perpScale: 0.82 }
};

// Pejman Phase 2 (Start of Gym / Adidas Tracksuit) calibrated specs
export const PEJMAN_P2_SPECS = {
  pelvis:   { key: 'pejman2_pelvis',   drawH: 72.0,  pinU: 0.4110, pinV: 0.4600, rotOffset: Math.PI / 2 - 0.12 },
  torso:    { key: 'pejman2_torso',    drawH: 122.8, pinU: 0.3910, pinV: 0.6089, rotOffset: Math.PI / 2 + 0.04 },
  head:     { key: 'pejman2_head',     drawH: 74.5,  pinU: 0.4141, pinV: 0.7409, rotOffset: Math.PI / 2 + 0.21 },
  boot:     { key: 'pejman2_boot',     off0: [-9, -3], off1: [8, 2],  u0: 0.28, v0: 0.30, u1: 0.84, v1: 0.68, perpScale: 0.92 },
  shin:     { key: 'pejman2_shin',     off0: [-1, 0],  off1: [3, 1],  u0: 0.14, v0: 0.50, u1: 0.90, v1: 0.50, perpScale: 0.88 },
  thigh:    { key: 'pejman2_thigh',    off0: [-6, -2], off1: [3, 0],  u0: 0.16, v0: 0.50, u1: 0.86, v1: 0.50, perpScale: 0.62 },
  upperArm: { key: 'pejman2_upperArm', off0: [-11, 3], off1: [4, -1], u0: 0.21, v0: 0.50, u1: 0.89, v1: 0.50, perpScale: 0.86 },
  forearm:  { key: 'pejman_forearm',   off0: [-8, 0],  off1: [5, 3],  u0: 0.14, v0: 0.45, u1: 0.86, v1: 0.52, perpScale: 0.76 }
};

// Pejman Phase 3 (On Form / Leather Jacket & Open-Face Helmet) calibrated specs
export const PEJMAN_P3_SPECS = {
  pelvis:   { key: 'pejman3_pelvis',   drawH: 65.0,  pinU: 0.42,   pinV: 0.48,   rotOffset: Math.PI / 2 - 0.12 },
  torso:    { key: 'pejman3_torso',    drawH: 121.2, pinU: 0.3903, pinV: 0.5676, rotOffset: Math.PI / 2 + 0.04 },
  head:     { key: 'pejman3_head',     drawH: 85.9,  pinU: 0.3305, pinV: 0.8104, rotOffset: Math.PI / 2 + 0.24 },
  boot:     { key: 'pejman3_boot',     off0: [-9, -3], off1: [8, 2],  u0: 0.28, v0: 0.30, u1: 0.84, v1: 0.68, perpScale: 0.92 },
  shin:     { key: 'pejman3_shin',     off0: [-1, 0],  off1: [3, 1],  u0: 0.14, v0: 0.50, u1: 0.90, v1: 0.50, perpScale: 0.90 },
  thigh:    { key: 'pejman3_thigh',    off0: [-4, -3], off1: [0, 0],  u0: 0.16, v0: 0.50, u1: 0.86, v1: 0.50, perpScale: 0.61 },
  upperArm: { key: 'pejman3_upperArm', off0: [-9, 1],  off1: [5, 0],  u0: 0.21, v0: 0.50, u1: 0.89, v1: 0.50, perpScale: 0.78 },
  forearm:  { key: 'pejman_forearm',   off0: [-8, 0],  off1: [5, 3],  u0: 0.14, v0: 0.45, u1: 0.86, v1: 0.52, perpScale: 0.73 }
};

// Pejman Phase 4 (Sultan of Wheelies / Black Formal Boss Suit & Sunglasses) calibrated specs
export const PEJMAN_P4_SPECS = {
  pelvis:   { key: 'pejman4_pelvis',   drawH: 67.0,  pinU: 0.405,  pinV: 0.48,   rotOffset: Math.PI / 2 - 0.12 },
  torso:    { key: 'pejman4_torso',    drawH: 121.0, pinU: 0.397,  pinV: 0.422,  rotOffset: Math.PI / 2 + 0.02 },
  head:     { key: 'pejman4_head',     drawH: 85.0,  pinU: 0.365,  pinV: 0.640,  rotOffset: Math.PI / 2 + 0.24 },
  boot:     { key: 'pejman4_boot',     off0: [-9, -3],  off1: [8, 2],  u0: 0.27, v0: 0.30, u1: 0.84, v1: 0.68, perpScale: 0.92 },
  shin:     { key: 'pejman4_shin',     off0: [-1, 0],   off1: [4, 2],  u0: 0.14, v0: 0.50, u1: 0.90, v1: 0.50, perpScale: 0.85 },
  thigh:    { key: 'pejman4_thigh',    off0: [-6, -2],  off1: [4, 0],  u0: 0.14, v0: 0.50, u1: 0.87, v1: 0.50, perpScale: 0.65 },
  upperArm: { key: 'pejman4_upperArm', off0: [-4, 4],   off1: [6, 0],  u0: 0.16, v0: 0.50, u1: 0.86, v1: 0.50, perpScale: 0.39 },
  forearm:  { key: 'pejman4_forearm',  off0: [-2, 0],   off1: [5, 2],  u0: 0.14, v0: 0.50, u1: 0.85, v1: 0.52, perpScale: 0.59 }
};

export const PEJMAN_SPRITES_BY_OUTFIT = {
  plaid_babakarmi: PEJMAN_P1_SPECS,
  tracksuit_gym: PEJMAN_P2_SPECS,
  leather_openface: PEJMAN_P3_SPECS,
  pro_mx_king: PEJMAN_P4_SPECS
};

/** Draw sprite so normalized point (u, v) sits on (ax, ay) at drawW x drawH, rotated by angleRad. */
export function drawPinnedSprite(ctx, img, ax, ay, u, v, drawW, drawH, angleRad) {
  ctx.save();
  ctx.translate(ax, ay);
  if (angleRad !== 0) ctx.rotate(angleRad);
  ctx.drawImage(img, -u * drawW, -v * drawH, drawW, drawH);
  ctx.restore();
}

/** Draw sprite spanning two blueprint anchors (ax, ay) -> (bx, by) matching normalized UVs (u0, v0) -> (u1, v1). */
export function drawTwoPointSprite(ctx, img, ax, ay, bx, by, u0, v0, u1, v1, perpScale = 1.0) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const sDx = (u1 - u0) * iw;
  const sDy = (v1 - v0) * ih;
  const sLen = Math.hypot(sDx, sDy);
  const tDx = bx - ax;
  const tDy = by - ay;
  const tLen = Math.hypot(tDx, tDy);
  if (sLen < 1e-4 || tLen < 1e-4) return;
  const sc = tLen / sLen;
  const drawW = iw * sc;
  const drawH = ih * sc * perpScale;
  const sAng = Math.atan2((v1 - v0) * drawH, (u1 - u0) * drawW);
  const tAng = Math.atan2(tDy, tDx);
  drawPinnedSprite(ctx, img, ax, ay, u0, v0, drawW, drawH, tAng - sAng);
}

/** Affine-map three normalized sprite points (s0, s1, s2) onto three target points (p0, p1, p2). */
export function drawThreePointAffineSprite(ctx, img, s0, s1, s2, p0, p1, p2) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const sx0 = s0[0] * iw, sy0 = s0[1] * ih;
  const sx1 = s1[0] * iw, sy1 = s1[1] * ih;
  const sx2 = s2[0] * iw, sy2 = s2[1] * ih;
  const du1 = sx1 - sx0, dv1 = sy1 - sy0;
  const du2 = sx2 - sx0, dv2 = sy2 - sy0;
  const det = du1 * dv2 - du2 * dv1;
  if (Math.abs(det) < 1e-4) return;

  const dx1 = p1.x - p0.x, dy1 = p1.y - p0.y;
  const dx2 = p2.x - p0.x, dy2 = p2.y - p0.y;
  const a = (dx1 * dv2 - dx2 * dv1) / det;
  const b = (dy1 * dv2 - dy2 * dv1) / det;
  const c = (-dx1 * du2 + dx2 * du1) / det;
  const d = (-dy1 * du2 + dy2 * du1) / det;
  const e = p0.x - a * sx0 - c * sy0;
  const f = p0.y - b * sx0 - d * sy0;

  ctx.save();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0, iw, ih);
  ctx.restore();
}
