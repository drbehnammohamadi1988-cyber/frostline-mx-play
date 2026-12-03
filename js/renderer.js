import {
  UNITS_PER_METER, U2M, DEG2RAD, RIG, activeConfig,
  bike, frontWheel, rearWheel, suspState, riderState, gameplay,
  RIDER_BY_ID, RIDER_JOINTS, riderLocalToWorld, solveRearGeometry
} from './physics.js';
import { stuntState } from './stunts.js';
import {
  preloadGameSprites, getReadySprite,
  BIKE_SPRITE_SPECS, FORK_SPRITE_SPECS, REAR_SPRITE_SPECS, PEJMAN_SPRITES_BY_OUTFIT,
  drawPinnedSprite, drawTwoPointSprite
} from './sprites.js?v=20261203a';

let showcaseConfigOverride = null;
const getCfg = () => showcaseConfigOverride || activeConfig;

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = typeof r === 'number' ? r : (Array.isArray(r) ? r[0] : 0);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    return this;
  };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
let canvas = null, ctx = null, levelRuntime = null;
let vw = 0, vh = 0, dpr = 1;
let menuPreviewMode = false;

export const cam = { x: 10, y: -0.5, scalePxPerM: 120, shakeX: 0, shakeY: 0 };

export function setMenuPreviewMode(enabled) {
  menuPreviewMode = Boolean(enabled);
}

export function initRenderer(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext('2d');
  preloadGameSprites();
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  window.addEventListener('resize', resize);
  resize();
}

export function setRendererLevel(rt) {
  levelRuntime = rt;
}

function computeTargetCamera() {
  const baseScale = clamp((vh * 0.255) / 1.66, 42, 165);
  if (menuPreviewMode) {
    const targetScale = baseScale * 1.18;
    const targetCamX = bike.cx + (0.5 - 0.24) * (vw / targetScale);
    const targetCamY = bike.cy - 0.14;
    return { targetScale, targetCamX, targetCamY };
  }
  const lowestY = Math.max(frontWheel.y, rearWheel.y) + RIG.wheelRadiusM;
  const surfBike = levelRuntime.sampleAt(bike.cx);
  const altitude = Math.max(0, surfBike.y - lowestY);
  const speedKmh = Math.hypot(bike.vx, bike.vy) * 3.6;

  const altZoom = 1 / (1 + altitude * 0.145);
  const spdZoom = 1 - clamp(speedKmh / 58, 0, 1) * 0.12;
  const targetScale = baseScale * clamp(altZoom * spdZoom, 0.52, 1.0);

  const anchorFrac = bike.vx < -1.5 ? 0.36 : 0.265;
  const targetCamX = bike.cx + (0.5 - anchorFrac) * (vw / targetScale);
  const targetCamY = (bike.cy * 0.62 + surfBike.y * 0.38) - (vh * 0.14) / targetScale;

  return { targetScale, targetCamX, targetCamY };
}

export function snapCameraImmediate() {
  if (!levelRuntime) return;
  const t = computeTargetCamera();
  cam.scalePxPerM = t.targetScale;
  cam.x = t.targetCamX;
  cam.y = t.targetCamY;
}

export function updateCamera(frameDt) {
  if (!levelRuntime) return;
  const t = computeTargetCamera();
  const zoomRate = t.targetScale < cam.scalePxPerM ? 4.8 : 2.8;
  cam.scalePxPerM += (t.targetScale - cam.scalePxPerM) * (1 - Math.exp(-zoomRate * frameDt));
  const followRate = 1 - Math.exp(-9.5 * frameDt);
  cam.x += (t.targetCamX - cam.x) * followRate;
  cam.y += (t.targetCamY - cam.y) * followRate;
  const shakeMag = gameplay.camShake * 0.08;
  cam.shakeX = (Math.random() - 0.5) * shakeMag;
  cam.shakeY = (Math.random() - 0.5) * shakeMag;
}

// =========================================================================
// PRIMITIVES & BIKE SKINS
// =========================================================================
function drawCoilSpringDesign(x1, y1, x2, y2, radius, coils, lineW = 3.0, color = '#38d39f') {
  const dx = x2 - x1, dy = y2 - y1, span = Math.hypot(dx, dy);
  if (span < 2) return;
  const step = span / coils;
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 0; i < coils; i++) {
    ctx.lineTo(-radius, step * (i + 0.25));
    ctx.lineTo(radius, step * (i + 0.75));
  }
  ctx.lineTo(0, span);
  ctx.strokeStyle = color; ctx.lineWidth = lineW; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawBoltDesign(x, y, r = 3.8, fill = '#94a3b8') {
  ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, r + 1.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.fill();
}

function drawTubeDesign(x1, y1, x2, y2, w, strokeCol = '#94a3b8', fillCol = '#334155') {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeCol; ctx.lineWidth = w + 3;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = fillCol; ctx.lineWidth = w - 1;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function drawWheelSkin(wheel, isRear) {
  const cfg = getCfg();
  const R = RIG.wheelRadiusDesign;
  const style = cfg.treadStyle;
  const tireUpgraded = (cfg.upgrades?.tires || 0) >= 3;
  const chasUpgraded = (cfg.upgrades?.chassis || 0) >= 3;
  const bSpec = BIKE_SPRITE_SPECS[cfg.skin];
  const wheelImg = bSpec ? getReadySprite(bSpec.wheelKey) : null;

  ctx.save();
  ctx.translate(wheel.x * UNITS_PER_METER, wheel.y * UNITS_PER_METER);
  ctx.rotate(wheel.spinAngle);

  if (wheelImg) {
    const drawW = R / bSpec.wheelOuterRNorm;
    const drawH = drawW * (wheelImg.naturalHeight / wheelImg.naturalWidth);
    drawPinnedSprite(ctx, wheelImg, 0, 0, bSpec.wheelCx, bSpec.wheelCy, drawW, drawH, 0);
    if (tireUpgraded) {
      ctx.strokeStyle = 'rgba(56, 211, 159, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, Math.PI * 2); ctx.stroke();
    }
    if (chasUpgraded) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.44, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (style === 'knobby' || tireUpgraded) {
    ctx.fillStyle = '#0b1019';
    const count = style === 'knobby' ? 18 : 14;
    const hKnob = style === 'knobby' ? 8 : 4.5;
    for (let i = 0; i < count; i++) {
      ctx.save(); ctx.rotate((i / count) * Math.PI * 2);
      ctx.fillRect(-4.5, -R - 1.5, 9, hKnob); ctx.restore();
    }
  }

  const rimInset = style === 'scooter' ? 16 : 20;
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = tireUpgraded ? '#38d39f' : '#334155';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, R - (style === 'knobby' ? 3 : 0), 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  const rimR = R - rimInset;
  const rotorR = chasUpgraded ? rimR * 0.62 : rimR * 0.44;

  if (style === 'sport' || style === 'scooter') {
    ctx.fillStyle = '#0c111a';
    ctx.strokeStyle = style === 'sport' ? '#dc2626' : '#94a3b8';
    ctx.lineWidth = style === 'sport' ? 3.5 : 5;
    ctx.beginPath(); ctx.arc(0, 0, rimR, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
    ctx.strokeStyle = style === 'sport' ? '#475569' : '#cbd5e1';
    ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (rimR - 2), Math.sin(a) * (rimR - 2)); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#0c111a';
    ctx.strokeStyle = style === 'street' ? '#cbd5e1' : '#475569';
    ctx.lineWidth = style === 'street' ? 5.5 : 7;
    ctx.beginPath(); ctx.arc(0, 0, rimR, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, b = a + 0.35;
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(b) * (rimR - 3), Math.sin(b) * (rimR - 3));
    }
    ctx.stroke();
  }

  // Enlarged Drilled Petal Brake Disc Rotor (grows + glows gold/red at Chassis L3+!)
  ctx.fillStyle = chasUpgraded ? 'rgba(226, 232, 240, 0.25)' : 'rgba(148, 163, 184, 0.16)';
  ctx.strokeStyle = chasUpgraded ? '#fbbf24' : '#94a3b8';
  ctx.lineWidth = chasUpgraded ? 2.6 : 1.6;
  ctx.beginPath(); ctx.arc(0, 0, rotorR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (chasUpgraded) {
    ctx.fillStyle = '#dc2626';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rotorR * 0.72, Math.sin(a) * rotorR * 0.72, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.fillStyle = '#334155'; ctx.strokeStyle = chasUpgraded ? '#fbbf24' : '#cbd5e1'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, style === 'scooter' ? 11 : 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawRearSuspensionSkin(rig) {
  const cfg = getCfg();
  const A = RIG.anchorsDesign;
  const pvX = A.swingarmPivot.x, pvY = A.swingarmPivot.y;
  const skin = cfg.skin;
  const suspUpgraded = (cfg.upgrades?.suspension || 0) >= 3;
  const bSpec = BIKE_SPRITE_SPECS[skin];
  const rSpec = bSpec ? REAR_SPRITE_SPECS[bSpec.rearType] : null;
  const shockImg = rSpec ? getReadySprite(rSpec.shockKey) : null;
  const armImg = rSpec ? getReadySprite(rSpec.armKey) : null;

  ctx.save();
  ctx.translate(pvX, pvY);

  if (shockImg && armImg) {
    drawTwoPointSprite(
      ctx, shockImg,
      RIG.rearTopX, RIG.rearTopY, rig.shockBotX, rig.shockBotY,
      rSpec.shockTopUv[0], rSpec.shockTopUv[1],
      rSpec.shockBotUv[0], rSpec.shockBotUv[1],
      1.0
    );
    if (suspUpgraded) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(RIG.rearTopX, RIG.rearTopY);
      ctx.lineTo(rig.shockBotX, rig.shockBotY);
      ctx.stroke();
    }
    if (RIG.rear.type === 'linkage') {
      // Pro-Link pull-rod & rocker bell-crank connecting shock bottom eyelet to swingarm & frame
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 8.5;
      ctx.beginPath(); ctx.moveTo(rig.armLugX, rig.armLugY); ctx.lineTo(rig.bellPullX, rig.bellPullY); ctx.stroke();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.moveTo(rig.armLugX, rig.armLugY); ctx.lineTo(rig.bellPullX, rig.bellPullY); ctx.stroke();
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(RIG.rearFX, RIG.rearFY);
      ctx.lineTo(rig.bellPullX, rig.bellPullY);
      ctx.lineTo(rig.shockBotX, rig.shockBotY);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    drawTwoPointSprite(
      ctx, armImg,
      rig.axleX, rig.axleY, 0, 0,
      rSpec.armAxleUv[0], rSpec.armAxleUv[1],
      rSpec.armPivotUv[0], rSpec.armPivotUv[1],
      1.0
    );
    if (RIG.rear.type === 'linkage') {
      drawBoltDesign(rig.shockBotX, rig.shockBotY, 4.4, '#cbd5e1');
      drawBoltDesign(rig.bellPullX, rig.bellPullY, 4.0, '#cbd5e1');
      drawBoltDesign(RIG.rearFX, RIG.rearFY, 4.2, '#cbd5e1');
      drawBoltDesign(rig.armLugX, rig.armLugY, 4.0, '#cbd5e1');
    }
    if (suspState.rearLockFlash > 0.05) {
      drawBoltDesign(rig.shockBotX, rig.shockBotY, 8, '#ef4444');
    }
    ctx.restore();
    return;
  }

  if (RIG.rear.type === 'linkage') {
    const L = rig.shockLen;
    const shockAngle = Math.atan2(rig.shockBotY - RIG.rearTopY, rig.shockBotX - RIG.rearTopX) - Math.PI / 2;
    ctx.save();
    ctx.translate(RIG.rearTopX, RIG.rearTopY); ctx.rotate(shockAngle);
    const bodyTop = 8, bodyBottom = 62, bumpBottom = 71;
    const clevisTop = L - (RIG.shockLComp - bumpBottom);

    ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(9, 6, 12, 32, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-3.5, bodyBottom, 7, Math.max(0, L - bodyBottom - 6));
    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-8, bodyTop, 16, bodyBottom - bodyTop, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = suspState.rearLockFlash > 0.05 ? '#ef4444' : '#dc2626';
    ctx.beginPath(); ctx.roundRect(-7, bodyBottom, 14, bumpBottom - bodyBottom, 2); ctx.fill();
    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#94a3b8';
    ctx.beginPath(); ctx.roundRect(-8.5, clevisTop, 17, L - clevisTop + 4, [3, 3, 6, 6]); ctx.fill(); ctx.stroke();
    drawCoilSpringDesign(0, 19.5, 0, L - 15, 10, 7, 2.8, suspUpgraded ? '#fbbf24' : '#38d39f');
    ctx.restore();

    ctx.save(); ctx.rotate(suspState.alphaRear);
    ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -14); ctx.lineTo(-RIG.rear.armLen - 10, -8.5);
    ctx.lineTo(-RIG.rear.armLen - 12, 8.5); ctx.lineTo(8, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(rig.armLugX, rig.armLugY); ctx.lineTo(rig.bellPullX, rig.bellPullY); ctx.stroke();
    ctx.fillStyle = '#475569'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(RIG.rearFX, RIG.rearFY); ctx.lineTo(rig.bellPullX, rig.bellPullY); ctx.lineTo(rig.shockBotX, rig.shockBotY); ctx.closePath();
    ctx.fill(); ctx.stroke();
    drawBoltDesign(rig.axleX, rig.axleY, 7.2, '#e2e8f0');
  } else {
    ctx.save(); ctx.rotate(suspState.alphaRear);
    if (skin === 'wego') {
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(-RIG.rear.armLen - 14, -18, RIG.rear.armLen + 26, 36, 16); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = skin === 'cg125' ? '#1e293b' : '#334155';
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(6, -10); ctx.lineTo(-RIG.rear.armLen - 8, -7);
      ctx.lineTo(-RIG.rear.armLen - 8, 7); ctx.lineTo(6, 10); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    const L = rig.shockLen;
    const shockAngle = Math.atan2(rig.shockBotY - RIG.rearTopY, rig.shockBotX - RIG.rearTopX) - Math.PI / 2;
    ctx.save();
    ctx.translate(RIG.rearTopX, RIG.rearTopY); ctx.rotate(shockAngle);
    if (skin === 'apache' || suspUpgraded) {
      ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(7, 8, 9, 26, 3.5); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-3, 6, 6, Math.max(4, L - 12));
    const springCol = suspUpgraded ? '#fbbf24' : (skin === 'cg125' ? '#e2e8f0' : skin === 'apache' ? '#ef4444' : '#f59e0b');
    drawCoilSpringDesign(0, 14, 0, Math.max(20, L - 10), 8.5, 7, 2.5, springCol);
    ctx.restore();
    drawBoltDesign(rig.axleX, rig.axleY, 6.2, '#e2e8f0');
  }
  ctx.restore();
}

function drawFrontForkUpperSprite() {
  const cfg = getCfg();
  const bSpec = BIKE_SPRITE_SPECS[cfg.skin];
  const fSpec = bSpec ? FORK_SPRITE_SPECS[bSpec.forkType] : null;
  const upperImg = fSpec ? getReadySprite(fSpec.upperKey) : null;
  if (!upperImg) return false;

  const A = RIG.anchorsDesign;
  const F = RIG.fork;
  const suspUpgraded = (cfg.upgrades?.suspension || 0) >= 3;
  const drawH = (F.stanchionBot + fSpec.upperExtraBotU) / (fSpec.upperBotV - fSpec.upperPinV);
  const drawW = drawH * (upperImg.naturalWidth / upperImg.naturalHeight) * (fSpec.upperWidthScale || 1.0);

  ctx.save();
  ctx.translate(A.headTube.x, A.headTube.y);
  ctx.rotate(-RIG.rakeRad);
  drawPinnedSprite(ctx, upperImg, 0, 0, fSpec.upperPinU, fSpec.upperPinV, drawW, drawH, 0);
  if (suspUpgraded) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-drawW * 0.42, -4, drawW * 0.84, 18);
  }
  ctx.restore();
  return true;
}

function drawFrontForkSkin(upperAlreadyDrawn = false) {
  const cfg = getCfg();
  const A = RIG.anchorsDesign;
  const F = RIG.fork;
  const skin = cfg.skin;
  const suspUpgraded = (cfg.upgrades?.suspension || 0) >= 3;
  const chasUpgraded = (cfg.upgrades?.chassis || 0) >= 3;
  const bSpec = BIKE_SPRITE_SPECS[skin];
  const fSpec = bSpec ? FORK_SPRITE_SPECS[bSpec.forkType] : null;
  const lowerImg = fSpec ? getReadySprite(fSpec.lowerKey) : null;
  const upperImg = fSpec ? getReadySprite(fSpec.upperKey) : null;

  ctx.save();
  ctx.translate(A.headTube.x, A.headTube.y);
  ctx.rotate(-RIG.rakeRad);

  const normForkU = suspState.uFork / RIG.forkTravelM;
  const sealY = F.bumpStopY + (1 - normForkU) * F.travel;
  const axleY = sealY + F.lowerLegLen;

  if (lowerImg && upperImg) {
    if (!upperAlreadyDrawn) {
      const upperH = (F.stanchionBot + fSpec.upperExtraBotU) / (fSpec.upperBotV - fSpec.upperPinV);
      const upperW = upperH * (upperImg.naturalWidth / upperImg.naturalHeight) * (fSpec.upperWidthScale || 1.0);
      drawPinnedSprite(ctx, upperImg, 0, 0, fSpec.upperPinU, fSpec.upperPinV, upperW, upperH, 0);
      if (suspUpgraded) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(-upperW * 0.42, -4, upperW * 0.84, 18);
      }
    }
    const lowerH = bSpec.forkType === 'mx450'
      ? (F.lowerLegLen + fSpec.lowerExtraTopU) / (fSpec.lowerAxleV - fSpec.lowerTopV)
      : (RIG.wheelRadiusDesign + fSpec.fenderClearanceU) / fSpec.fenderArchSpanV;
    const lowerW = lowerH * (lowerImg.naturalWidth / lowerImg.naturalHeight) * (fSpec.lowerWidthScale || 1.0);
    drawPinnedSprite(ctx, lowerImg, 0, axleY, fSpec.lowerAxleU, fSpec.lowerAxleV, lowerW, lowerH, 0);
    if (chasUpgraded) {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(-14, axleY - 18, 12, 18, 4); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.fillStyle = suspUpgraded ? '#fde68a' : '#cbd5e1';
  ctx.fillRect(-F.stanchionW / 2, F.stanchionTop, F.stanchionW, F.stanchionBot - F.stanchionTop);

  if (skin === 'mx450') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(-6, 30, 12, Math.max(0, sealY - 30));
    drawCoilSpringDesign(0, 32, 0, Math.max(36, sealY - 1), 5.2, 7, 2.2, suspUpgraded ? '#fbbf24' : '#38d39f');
  } else if (skin === 'cg125') {
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = suspUpgraded ? '#fbbf24' : '#334155'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-F.stanchionW / 2 - 2, 24, F.stanchionW + 4, Math.max(6, sealY - 24), 3);
    ctx.fill(); ctx.stroke();
  } else if (suspUpgraded) {
    drawCoilSpringDesign(0, 28, 0, Math.max(34, sealY - 1), 4.5, 5, 2.0, '#fbbf24');
  }

  ctx.fillStyle = suspUpgraded ? '#b45309' : '#334155';
  ctx.strokeStyle = suspUpgraded ? '#fef08a' : '#cbd5e1'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(-12, -26, 24, 52, 5); ctx.fill(); ctx.stroke();

  ctx.fillStyle = skin === 'cg125' ? '#94a3b8' : '#334155';
  ctx.strokeStyle = suspUpgraded ? '#f59e0b' : '#64748b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(-F.sliderW / 2, sealY + 9, F.sliderW, F.lowerLegLen - 12, [3, 3, 7, 7]);
  ctx.fill(); ctx.stroke();

  if (chasUpgraded) {
    // Anodized Red Racing Brake Caliper at Axle
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-14, axleY - 18, 12, 18, 4); ctx.fill(); ctx.stroke();
  }

  if (skin === 'cg125' || skin === 'apache') {
    ctx.strokeStyle = skin === 'cg125' ? '#e2e8f0' : '#dc2626';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, axleY, RIG.wheelRadiusDesign + 7, -Math.PI * 0.72, -Math.PI * 0.28); ctx.stroke();
  } else if (skin === 'wego') {
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, axleY, RIG.wheelRadiusDesign + 6, -Math.PI * 0.78, -Math.PI * 0.25); ctx.stroke();
  }

  drawBoltDesign(0, axleY, 6.5, '#e2e8f0');
  ctx.restore();
}

function drawScooterChassisDesign(A, pal, engUpgraded, chasUpgraded) {
  const sx = A.seat.x, sy = A.seat.y;
  const hx = A.headTube.x, hy = A.headTube.y;
  const bx = A.handlebars.x, by = A.handlebars.y;
  const fx = A.footpegs.x, fy = A.footpegs.y;
  const px = A.swingarmPivot.x, py = A.swingarmPivot.y;

  const pLight = pal?.bodyLight || '#f8fafc';
  const pShade = pal?.bodyShade || '#cbd5e1';
  const pInner = pal?.innerShield || '#334155';
  const pSeat = pal?.seatDark || '#1e293b';
  const pStripe = pal?.stripePrimary || '#dc2626';
  const pAccent = pal?.stripeAccent || '#334155';
  const outline = '#0f172a';

  // 1. Rear mudflap behind rear wheel
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(sx - 92, sy + 30);
  ctx.quadraticCurveTo(sx - 118, sy + 56, sx - 134, sy + 88);
  ctx.lineTo(sx - 116, sy + 92);
  ctx.quadraticCurveTo(sx - 98, sy + 64, sx - 72, sy + 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Sculpted rear grab rail & tail lamp cluster
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(sx - 102, sy - 16);
  ctx.quadraticCurveTo(sx - 82, sy - 24, sx - 58, sy - 10);
  ctx.lineTo(sx - 66, sy - 2);
  ctx.quadraticCurveTo(sx - 84, sy - 12, sx - 100, sy - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(sx - 122, sy + 2);
  ctx.lineTo(sx - 96, sy + 6);
  ctx.lineTo(sx - 92, sy + 24);
  ctx.lineTo(sx - 116, sy + 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(sx - 114, sy + 8, 12, 5);

  // 3. Matte charcoal inner leg-shield, knee glovebox, and textured floorboard mat
  ctx.fillStyle = pInner;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(hx - 24, hy + 2);
  ctx.lineTo(hx + 2, hy + 8);
  ctx.lineTo(hx + 4, hy + 68);
  ctx.quadraticCurveTo(fx + 22, fy + 2, fx + 12, fy + 6);
  ctx.lineTo(px + 4, py + 4);
  ctx.lineTo(px - 4, py - 12);
  ctx.lineTo(fx - 2, fy - 4);
  ctx.quadraticCurveTo(fx + 10, hy + 52, hx - 20, hy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(px + 12, fy + 1, fx - px + 4, 5);

  // 4. Sweeping Pearl-White TVS Wego rear cowl + floorboard lower rocker panel
  const bodyGrad = ctx.createLinearGradient(0, sy - 20, 0, py + 24);
  bodyGrad.addColorStop(0, pLight);
  bodyGrad.addColorStop(0.65, '#e2e8f0');
  bodyGrad.addColorStop(1, pShade);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = chasUpgraded ? '#f59e0b' : outline;
  ctx.lineWidth = chasUpgraded ? 2.4 : 2.2;
  ctx.beginPath();
  ctx.moveTo(sx - 114, sy + 4);
  ctx.lineTo(sx + 68, sy + 18);
  ctx.quadraticCurveTo(px + 34, py - 10, px + 42, py + 2);
  ctx.lineTo(fx + 14, fy + 4);
  ctx.quadraticCurveTo(fx + 32, fy + 4, fx + 44, fy - 12);
  ctx.lineTo(fx + 38, fy + 14);
  ctx.quadraticCurveTo(fx + 22, fy + 18, px + 8, py + 16);
  ctx.lineTo(px - 10, py + 12);
  ctx.quadraticCurveTo(px - 22, py - 24, sx - 64, sy + 52);
  ctx.quadraticCurveTo(sx - 92, sy + 44, sx - 114, sy + 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature Wego red/charcoal side sport decal swoosh on rear cowl
  ctx.fillStyle = pAccent;
  ctx.beginPath();
  ctx.moveTo(sx - 78, sy + 12);
  ctx.lineTo(sx + 20, sy + 32);
  ctx.lineTo(sx + 4, sy + 38);
  ctx.lineTo(sx - 64, sy + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pStripe;
  ctx.beginPath();
  ctx.moveTo(sx - 68, sy + 10);
  ctx.lineTo(sx + 30, sy + 30);
  ctx.lineTo(sx + 16, sy + 33);
  ctx.lineTo(sx - 56, sy + 16);
  ctx.closePath();
  ctx.fill();

  // 5. Optional Engine L3+ Sport Heatshield Trim
  if (engUpgraded) {
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(px - 88, py + 10, 62, 14, 6);
    ctx.fill();
    ctx.stroke();
  }

  // 6. Contoured Dark Charcoal Two-Tone Step-Up Saddle
  const seatGrad = ctx.createLinearGradient(sx, sy - 18, sx, sy + 28);
  seatGrad.addColorStop(0, '#334155');
  seatGrad.addColorStop(0.5, pSeat);
  seatGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = seatGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(sx - 92, sy - 10);
  ctx.quadraticCurveTo(sx - 18, sy - 2, sx + 52, sy - 6);
  ctx.quadraticCurveTo(sx + 76, sy - 4, sx + 74, sy + 20);
  ctx.quadraticCurveTo(sx + 58, sy + 32, sx - 86, sy + 4);
  ctx.quadraticCurveTo(sx - 102, sy - 2, sx - 92, sy - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sx - 80, sy - 4);
  ctx.quadraticCurveTo(sx, sy + 4, sx + 64, sy + 2);
  ctx.stroke();

  // 7. Swept Pearl-White TVS Wego Front Apron / Leg-Shield Nose
  const apronGrad = ctx.createLinearGradient(hx - 20, hy, hx + 50, fy);
  apronGrad.addColorStop(0, pLight);
  apronGrad.addColorStop(0.75, '#e2e8f0');
  apronGrad.addColorStop(1, pShade);
  ctx.fillStyle = apronGrad;
  ctx.strokeStyle = chasUpgraded ? '#f59e0b' : outline;
  ctx.lineWidth = chasUpgraded ? 2.4 : 2.2;
  ctx.beginPath();
  ctx.moveTo(hx - 14, hy - 14);
  ctx.lineTo(hx + 16, hy + 4);
  ctx.quadraticCurveTo(hx + 52, hy + 38, hx + 52, hy + 72);
  ctx.quadraticCurveTo(hx + 34, hy + 92, fx + 40, fy - 12);
  ctx.lineTo(fx + 26, fy - 12);
  ctx.quadraticCurveTo(hx + 22, hy + 60, hx - 8, hy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front nose indicator prism + subtle red sport stripe
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(hx + 8, hy + 14);
  ctx.lineTo(hx + 40, hy + 42);
  ctx.lineTo(hx + 28, hy + 44);
  ctx.lineTo(hx + 2, hy + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pStripe;
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy + 8);
  ctx.lineTo(hx + 28, hy + 24);
  ctx.lineTo(hx + 22, hy + 26);
  ctx.lineTo(hx - 2, hy + 12);
  ctx.closePath();
  ctx.fill();

  // 8. Upright Handlebar Cowl + Swept Clear Headlight + Rearview Mirror
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 2, by - 4);
  ctx.lineTo(bx - 12, by - 36);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(bx - 14, by - 41, 10, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pInner;
  ctx.beginPath();
  ctx.moveTo(bx - 12, by - 8);
  ctx.lineTo(bx + 18, by - 14);
  ctx.lineTo(hx + 6, hy - 8);
  ctx.lineTo(hx - 14, hy - 6);
  ctx.quadraticCurveTo(bx - 16, by + 10, bx - 12, by - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pLight;
  ctx.beginPath();
  ctx.moveTo(bx - 8, by - 14);
  ctx.quadraticCurveTo(bx + 24, by - 22, bx + 44, by - 4);
  ctx.quadraticCurveTo(bx + 42, by + 18, hx + 6, hy - 8);
  ctx.lineTo(bx - 4, by + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const lampGrad = ctx.createLinearGradient(bx + 24, by - 10, bx + 48, by + 12);
  lampGrad.addColorStop(0, '#f8fafc');
  lampGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = lampGrad;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx + 26, by - 12);
  ctx.quadraticCurveTo(bx + 48, by - 4, bx + 46, by + 14);
  ctx.lineTo(bx + 26, by + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawChassisSkin() {
  const cfg = getCfg();
  const A = RIG.anchorsDesign;
  const skin = cfg.skin;
  const engUpgraded = (cfg.upgrades?.engine || 0) >= 3;
  const chasUpgraded = (cfg.upgrades?.chassis || 0) >= 3;
  const bSpec = BIKE_SPRITE_SPECS[skin];
  const chasImg = bSpec ? getReadySprite(bSpec.chassisKey) : null;

  if (chasImg) {
    const p0 = A[bSpec.p0Anchor];
    const p1 = A[bSpec.p1Anchor];
    drawTwoPointSprite(
      ctx, chasImg,
      p0.x, p0.y, p1.x, p1.y,
      bSpec.p0Uv[0], bSpec.p0Uv[1],
      bSpec.p1Uv[0], bSpec.p1Uv[1],
      1.0
    );
    if (engUpgraded) {
      ctx.save();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.beginPath(); ctx.arc(A.swingarmPivot.x - 86, A.swingarmPivot.y + 4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (chasUpgraded) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(A.swingarmPivot.x, A.swingarmPivot.y, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    return;
  }

  if (skin === 'mx450') {
    ctx.fillStyle = '#141e30'; ctx.strokeStyle = engUpgraded ? '#fbbf24' : '#475569'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-36, 12, 86, 62, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b273d'; ctx.strokeStyle = '#64748b';
    ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(42, 14); ctx.lineTo(48, -32); ctx.lineTo(8, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Exhaust pipe on MX450 (Gold/Titanium sport exhaust on Engine >= 3)
    ctx.fillStyle = engUpgraded ? '#18181b' : '#475569';
    ctx.strokeStyle = engUpgraded ? '#fbbf24' : '#94a3b8'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-22, -24); ctx.lineTo(-148, -48); ctx.lineTo(-152, -32); ctx.lineTo(-28, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawTubeDesign(A.shockTop.x, A.shockTop.y, -158, -60, 8, '#64748b', '#1e293b');
    drawTubeDesign(A.swingarmPivot.x, A.swingarmPivot.y - 6, -104, -44, 7, '#64748b', '#1e293b');
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#64748b';
    ctx.beginPath(); ctx.roundRect(A.seat.x - 42, A.seat.y - 4, 82, 13, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = chasUpgraded ? '#fef3c7' : '#cbd5e1'; ctx.strokeStyle = chasUpgraded ? '#f59e0b' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(A.headTube.x - 12, A.headTube.y - 16); ctx.lineTo(A.headTube.x + 6, A.headTube.y + 10);
    ctx.lineTo(A.shockTop.x + 12, A.shockTop.y + 16); ctx.lineTo(A.swingarmPivot.x + 12, A.swingarmPivot.y + 4);
    ctx.lineTo(A.swingarmPivot.x - 8, A.swingarmPivot.y - 12); ctx.lineTo(A.shockTop.x - 6, A.shockTop.y - 12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    drawTubeDesign(A.headTube.x, A.headTube.y + 8, 96, 46, 11, chasUpgraded ? '#f59e0b' : '#94a3b8', '#334155');
    drawTubeDesign(96, 46, 62, 84, 11, '#94a3b8', '#334155');
    drawTubeDesign(62, 84, -48, 84, 12, '#cbd5e1', '#1e293b');
    drawTubeDesign(108, -104, A.handlebars.x, A.handlebars.y, 7, '#94a3b8', '#475569');
  } else if (skin === 'cg125') {
    drawTubeDesign(A.headTube.x, A.headTube.y, -26, -34, 8, chasUpgraded ? '#f59e0b' : '#475569', '#0f172a');
    drawTubeDesign(A.headTube.x, A.headTube.y + 6, 74, 46, 8, chasUpgraded ? '#fbbf24' : '#475569', '#0f172a');
    drawTubeDesign(74, 46, -42, 46, 8, '#475569', '#0f172a');
    drawTubeDesign(-26, -34, -148, -32, 7, '#475569', '#0f172a');

    ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = engUpgraded ? '#fbbf24' : '#cbd5e1'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(-24, 16, 70, 48, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#475569';
    ctx.beginPath(); ctx.roundRect(12, -26, 36, 46, 4); ctx.fill(); ctx.stroke();

    // Exhaust (turns sporty black/gold when Engine >= Level 3!)
    ctx.strokeStyle = engUpgraded ? '#f59e0b' : '#cbd5e1'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(46, -12); ctx.quadraticCurveTo(68, 22, 48, 52); ctx.lineTo(-10, 52); ctx.stroke();
    ctx.fillStyle = engUpgraded ? '#1e293b' : '#e2e8f0';
    ctx.strokeStyle = engUpgraded ? '#f59e0b' : '#94a3b8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-142, 44, 134, 15, [4, 7, 7, 4]); ctx.fill(); ctx.stroke();

    // Boxy Red Tank + Stripe
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, -36); ctx.lineTo(-8, -66); ctx.lineTo(76, -70); ctx.lineTo(86, -42); ctx.lineTo(-8, -32);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, -56, 74, 5);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(4, -50, 68, 3);

    // Flat Bench Seat
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-144, -49, 134, 19, [8, 6, 4, 5]); ctx.fill(); ctx.stroke();

    drawTubeDesign(A.headTube.x - 4, A.headTube.y - 26, A.handlebars.x, A.handlebars.y, 6, '#e2e8f0', '#94a3b8');
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(108, -74, 24, 24, [10, 4, 4, 10]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.fillRect(129, -71, 5, 18);
  } else if (skin === 'apache') {
    ctx.fillStyle = '#141e30'; ctx.strokeStyle = engUpgraded ? '#fbbf24' : '#475569'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-28, 12, 82, 58, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#f87171';
    ctx.beginPath(); ctx.moveTo(-26, 70); ctx.lineTo(64, 76); ctx.lineTo(84, 52); ctx.lineTo(44, 60); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = engUpgraded ? '#0f172a' : '#1e293b';
    ctx.strokeStyle = engUpgraded ? '#fbbf24' : '#94a3b8';
    ctx.beginPath(); ctx.moveTo(-22, 52); ctx.lineTo(-142, 16); ctx.lineTo(-146, 30); ctx.lineTo(-26, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = chasUpgraded ? '#fbbf24' : '#dc2626'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-162, -58); ctx.lineTo(-88, -42); ctx.lineTo(-34, -34); ctx.lineTo(-68, -16); ctx.lineTo(-148, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(-142, -56); ctx.lineTo(-96, -48); ctx.lineTo(-84, -40); ctx.lineTo(-18, -42); ctx.lineTo(-22, -32); ctx.lineTo(-140, -44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b91c1c'; ctx.strokeStyle = '#f87171';
    ctx.beginPath(); ctx.moveTo(-22, -40); ctx.quadraticCurveTo(22, -88, 86, -68); ctx.lineTo(106, -26); ctx.lineTo(66, -12); ctx.lineTo(44, -32); ctx.lineTo(-18, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawTubeDesign(A.headTube.x - 4, A.headTube.y - 24, A.handlebars.x, A.handlebars.y, 6.5, '#cbd5e1', '#334155');
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(104, -84); ctx.lineTo(136, -62); ctx.lineTo(128, -36); ctx.lineTo(102, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (skin === 'wego' || cfg.chassisStyle === 'scooter') {
    drawScooterChassisDesign(A, cfg.chassisPalette, engUpgraded, chasUpgraded);
  }

  ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(A.handlebars.x, A.handlebars.y, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (skin !== 'wego' && cfg.chassisStyle !== 'scooter') {
    ctx.beginPath(); ctx.roundRect(A.footpegs.x - 13, A.footpegs.y - 4.5, 26, 9, 4); ctx.fill(); ctx.stroke();
  }
}

// =========================================================================
// PEJMAN 4-PHASE 8-SEGMENT RIDER RENDERER
// =========================================================================
function drawLimbCapsule(x0, x1, w0, w1, fill1, fill2, strokeCol) {
  const grad = ctx.createLinearGradient(0, -w0, 0, w0);
  grad.addColorStop(0, fill1); grad.addColorStop(1, fill2);
  ctx.fillStyle = grad; ctx.strokeStyle = strokeCol; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0, -w0); ctx.lineTo(x1, -w1);
  ctx.arc(x1, 0, w1, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x0, w0);
  ctx.arc(x0, 0, w0, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
}

function drawPejmanMustache(hx, yFace, scale = 1.0) {
  ctx.save();
  ctx.translate(hx - 6, yFace);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#171717'; ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(4, -5); ctx.quadraticCurveTo(8, 7, 3, 15);
  ctx.quadraticCurveTo(-3, 18, -8, 12); ctx.quadraticCurveTo(-11, 5, -5, -4);
  ctx.quadraticCurveTo(-1, -7, 4, -5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawBabakarmiHat(hx, scale = 1.0, tiltRad = 0.08, isGoldBadge = false) {
  ctx.save();
  ctx.translate(hx + 16 * scale, 1);
  ctx.rotate(tiltRad);
  ctx.scale(scale, scale);

  const bodyCol = isGoldBadge ? '#d97706' : '#18181b';
  const strokeCol = isGoldBadge ? '#fde047' : '#52525b';
  const bandCol = isGoldBadge ? '#fef08a' : '#dc2626';

  ctx.fillStyle = bodyCol; ctx.strokeStyle = strokeCol; ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-2, -23); ctx.quadraticCurveTo(16, -21, 21, -8);
  ctx.quadraticCurveTo(18, 2, 22, 10); ctx.quadraticCurveTo(15, 22, -2, 24);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = bandCol;
  ctx.fillRect(0, -21, 5, 42);

  ctx.fillStyle = bodyCol; ctx.strokeStyle = strokeCol; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-4, -30); ctx.quadraticCurveTo(3, 0, -2, 34);
  ctx.quadraticCurveTo(-8, 35, -7, 25); ctx.quadraticCurveTo(-3, 0, -7, -25);
  ctx.quadraticCurveTo(-8, -32, -4, -30); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawRiderSegmentVisual(seg) {
  const ph = activeConfig.pejmanPhase;
  const outfit = ph.outfit;
  const x0 = -seg.len * seg.comRatio;
  const x1 = seg.len * (1 - seg.comRatio);

  ctx.save();
  ctx.translate(seg.x, seg.y);
  ctx.rotate(seg.angle);

  const outfitSpecs = PEJMAN_SPRITES_BY_OUTFIT[outfit];
  const pSpec = outfitSpecs ? outfitSpecs[seg.id] : null;
  const pImg = pSpec ? getReadySprite(pSpec.key) : null;
  if (pImg) {
    if (pSpec.drawH !== undefined) {
      const drawW = pSpec.drawH * (pImg.naturalWidth / pImg.naturalHeight);
      drawPinnedSprite(ctx, pImg, 0, 0, pSpec.pinU, pSpec.pinV, drawW, pSpec.drawH, pSpec.rotOffset);
    } else {
      drawTwoPointSprite(
        ctx, pImg,
        x0 + pSpec.off0[0], pSpec.off0[1],
        x1 + pSpec.off1[0], pSpec.off1[1],
        pSpec.u0, pSpec.v0, pSpec.u1, pSpec.v1,
        pSpec.perpScale
      );
    }
    ctx.restore();
    return;
  }

  switch (seg.id) {
    case 'boot': {
      if (outfit === 'plaid_babakarmi') {
        ctx.fillStyle = '#451a03'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(x0 - 10, -10); ctx.lineTo(x0 + 9, -11); ctx.lineTo(x1 - 10, -4);
        ctx.quadraticCurveTo(x1 + 12, -2, x1 + 9, 10); ctx.lineTo(x0 - 10, 12);
        ctx.quadraticCurveTo(x0 - 16, 8, x0 - 12, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f1f5f9'; ctx.fillRect(x0 - 9, -14, 15, 5);
      } else if (outfit === 'tracksuit_gym') {
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x0 - 10, -11); ctx.lineTo(x0 + 8, -12); ctx.lineTo(x1 - 10, -5);
        ctx.quadraticCurveTo(x1 + 11, -1, x1 + 8, 9); ctx.lineTo(x0 - 10, 11);
        ctx.quadraticCurveTo(x0 - 16, 7, x0 - 12, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.roundRect(x0 - 12, 7, (x1 - x0) + 20, 6.5, 3); ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(x0 - 11, -13); ctx.lineTo(x0 + 8, -14); ctx.lineTo(x1 - 14, -5);
        ctx.lineTo(x1 + 3, -3); ctx.quadraticCurveTo(x1 + 11, 2, x1 + 6, 11);
        ctx.lineTo(x0 - 9, 13); ctx.quadraticCurveTo(x0 - 16, 10, x0 - 14, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(x0 - 4, -7, 13, 4);
      }
      break;
    }
    case 'shin': {
      const w0 = 16 * ph.shinScale, w1 = 12 * ph.shinScale;
      if (outfit === 'plaid_babakarmi') {
        drawLimbCapsule(x0, x1, w0 + 1, w1 + 2, '#334155', '#1e293b', '#64748b');
      } else if (outfit === 'tracksuit_gym') {
        drawLimbCapsule(x0, x1, w0, w1, '#1e3a8a', '#0f172a', '#64748b');
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(x0 + 8, -4, seg.len - 16, 2.5);
      } else {
        drawLimbCapsule(x0, x1, w0, w1, '#1e293b', '#0f172a', '#94a3b8');
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.roundRect(x0 + 14, -w0 - 1, seg.len - 28, 6.5, 3); ctx.fill();
      }
      break;
    }
    case 'thigh': {
      const w0 = 21 * ph.thighScale, w1 = 16 * ph.thighScale;
      if (outfit === 'plaid_babakarmi') {
        drawLimbCapsule(x0, x1, w0, w1, '#334155', '#1e293b', '#64748b');
      } else if (outfit === 'tracksuit_gym') {
        drawLimbCapsule(x0, x1, w0, w1, '#1e3a8a', '#0f172a', '#64748b');
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(x0 + 12, -5, seg.len - 24, 3);
      } else {
        drawLimbCapsule(x0, x1, w0, w1, '#1e3a5f', '#0f172a', '#94a3b8');
      }
      break;
    }
    case 'pelvis': {
      const w0 = 22 * ph.pelvisScale, w1 = 19 * ph.pelvisScale;
      if (outfit === 'plaid_babakarmi') {
        drawLimbCapsule(x0 - 4, x1 + 2, w0, w1, '#334155', '#1e293b', '#64748b');
        ctx.fillStyle = '#78350f'; ctx.fillRect(x1 - 7, -w1, 6.5, w1 * 2);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(x1 - 8, w1 - 11, 8, 9);
      } else if (outfit === 'tracksuit_gym') {
        drawLimbCapsule(x0 - 4, x1 + 2, w0, w1, '#1e3a8a', '#0f172a', '#64748b');
      } else {
        drawLimbCapsule(x0 - 4, x1 + 2, w0, w1, '#1e293b', '#0f172a', '#94a3b8');
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(x1 - 7, -w1 + 1, 6, (w1 - 1) * 2);
      }
      break;
    }
    case 'torso': {
      const backW = ph.torsoBack;
      const chestY = 23 + Math.max(0, ph.bellyBulge * 0.35);
      const bellyY = 22 + ph.bellyBulge;

      ctx.beginPath();
      ctx.moveTo(x0, -backW);
      ctx.lineTo(x1 - 10, -(backW + 2));
      ctx.quadraticCurveTo(x1 + 6, -18, x1 + 4, 0);
      ctx.quadraticCurveTo(x1 + 5, chestY * 0.85, x1 - 12, chestY);
      ctx.bezierCurveTo(
        x0 + seg.len * 0.56, bellyY + (ph.bellyBulge > 8 ? 10 : 0),
        x0 + seg.len * 0.22, bellyY + (ph.bellyBulge > 8 ? 8 : 0),
        x0, 18 + Math.max(0, ph.bellyBulge * 0.45)
      );
      ctx.quadraticCurveTo(x0 - 8, 0, x0, -backW);
      ctx.closePath();

      if (outfit === 'plaid_babakarmi') {
        ctx.fillStyle = '#b91c1c'; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.36)'; ctx.lineWidth = 4;
        for (let gx = x0 - 10; gx <= x1 + 15; gx += 15) { ctx.beginPath(); ctx.moveTo(gx, -40); ctx.lineTo(gx, 70); ctx.stroke(); }
        for (let gy = -35; gy <= 65; gy += 14) { ctx.beginPath(); ctx.moveTo(x0 - 10, gy); ctx.lineTo(x1 + 15, gy); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2; ctx.stroke();
      } else if (outfit === 'tracksuit_gym') {
        ctx.fillStyle = '#1e3a8a'; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.fillStyle = '#38d39f';
        ctx.beginPath(); ctx.moveTo(x1 - 24, -26); ctx.lineTo(x1 - 10, -26); ctx.lineTo(x1 - 26, 46); ctx.lineTo(x1 - 40, 46); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2; ctx.stroke();
      } else if (outfit === 'leather_openface') {
        ctx.fillStyle = '#18181b'; ctx.fill();
        ctx.strokeStyle = '#a1a1aa'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#dc2626'; ctx.fillRect(x0 + 14, -22, seg.len - 28, 7);
      } else {
        ctx.fillStyle = '#1e293b'; ctx.fill();
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(x0 + 16, -4, seg.len - 32, 6);
      }
      break;
    }
    case 'head': {
      const hx = (x0 + x1) * 0.52;
      if (outfit === 'plaid_babakarmi' || outfit === 'tracksuit_gym') {
        ctx.fillStyle = '#171717';
        ctx.beginPath(); ctx.arc(hx + 2, -4, 21, Math.PI * 0.75, Math.PI * 1.95); ctx.fill();
        ctx.fillStyle = '#fdba74'; ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(hx + 1, 2, 20.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (ph.cheekBulge > 0.5) {
          ctx.fillStyle = '#fdba74';
          ctx.beginPath(); ctx.arc(hx - 12, 8, 7 + ph.cheekBulge, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(hx + 5, 14, 2.5, 0, Math.PI * 2); ctx.fill();
        drawPejmanMustache(hx, 15, 1.05);
        if (outfit === 'plaid_babakarmi') {
          drawBabakarmiHat(hx, 0.96, 0.14, false);
        } else {
          ctx.fillStyle = '#ef4444'; ctx.fillRect(hx + 10, -18, 6.5, 38);
          drawBabakarmiHat(hx + 2, 0.88, -0.05, false);
        }
      } else if (outfit === 'leather_openface') {
        ctx.fillStyle = '#fdba74';
        ctx.beginPath(); ctx.arc(hx - 1, 5, 19, -Math.PI * 0.35, Math.PI * 0.72); ctx.fill();
        ctx.fillStyle = '#18181b'; ctx.strokeStyle = '#a1a1aa'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hx + 1, 0, 23, Math.PI * 0.55, Math.PI * 2.02); ctx.lineTo(hx + 6, 10); ctx.lineTo(hx - 12, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(hx + 2, 12, 12, 13, 4); ctx.fill(); ctx.stroke();
        drawPejmanMustache(hx, 15, 1.0);
      } else {
        ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hx, 0, 23, Math.PI * 0.55, Math.PI * 2.15); ctx.lineTo(hx - 2, 30); ctx.lineTo(hx - 14, 24); ctx.lineTo(hx - 16, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(hx + 18, 4); ctx.lineTo(hx + 24, 34); ctx.lineTo(hx + 15, 31); ctx.lineTo(hx + 11, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(hx + 1, 13, 13, 12, 3); ctx.fill(); ctx.stroke();
        drawPejmanMustache(hx - 3, 22, 0.85);
        drawBabakarmiHat(hx + 11, 0.44, 0.08, true);
      }
      break;
    }
    case 'upperArm': {
      const w0 = 14 * ph.armScale, w1 = 11.5 * ph.armScale;
      if (outfit === 'plaid_babakarmi') {
        drawLimbCapsule(x0, x1, w0, w1, '#dc2626', '#991b1b', '#fca5a5');
      } else if (outfit === 'tracksuit_gym') {
        drawLimbCapsule(x0, x1, w0, w1, '#1e3a8a', '#0f172a', '#93c5fd');
      } else {
        drawLimbCapsule(x0, x1, w0, w1, '#334155', '#1e293b', '#94a3b8');
      }
      break;
    }
    case 'forearm': {
      const w0 = 11.5 * ph.armScale, w1 = 9.5 * ph.armScale;
      if (outfit === 'plaid_babakarmi' || outfit === 'tracksuit_gym') {
        drawLimbCapsule(x0, x1 - 6, w0, w1, '#fdba74', '#ea580c', '#c2410c');
        ctx.fillStyle = '#fdba74'; ctx.beginPath(); ctx.arc(x1, 0, 10, 0, Math.PI * 2); ctx.fill();
      } else {
        drawLimbCapsule(x0, x1 - 6, w0, w1, '#334155', '#18181b', '#94a3b8');
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(x1, 0, 10.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

const RIDER_DRAW_ORDER = ['pelvis', 'torso', 'head', 'boot', 'shin', 'thigh', 'forearm', 'upperArm'];

// =========================================================================
// TERRAIN, COINS, CHECKPOINTS, FINISH, GHOST & MAIN FRAME RENDER
// =========================================================================
function drawGearShape(cx, cy, rDesign, teeth, angle, isHazard) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  const toothDepth = isHazard ? Math.min(36, rDesign * 0.22) : Math.min(34, rDesign * 0.14);
  const innerR = rDesign - toothDepth * 0.55;
  const outerR = rDesign + toothDepth * 0.45;

  if (isHazard) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    if (isHazard) {
      const aTip = a0 + step * 0.35;
      const aMid = a0 + step * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
      ctx.lineTo(Math.cos(aMid) * innerR, Math.sin(aMid) * innerR);
    } else {
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.50;
      const a3 = a0 + step * 0.68;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
  }
  ctx.closePath();

  const gearGrad = ctx.createRadialGradient(0, 0, rDesign * 0.15, 0, 0, outerR);
  if (isHazard) {
    gearGrad.addColorStop(0, '#991b1b');
    gearGrad.addColorStop(0.65, '#ef4444');
    gearGrad.addColorStop(1, '#fecaca');
    ctx.strokeStyle = '#fca5a5';
  } else {
    gearGrad.addColorStop(0, '#475569');
    gearGrad.addColorStop(0.75, '#f59e0b');
    gearGrad.addColorStop(1, '#fde68a');
    ctx.strokeStyle = '#fef08a';
  }
  ctx.fillStyle = gearGrad;
  ctx.lineWidth = 4;
  ctx.fill();
  ctx.stroke();

  // Inner spokes & hub
  ctx.strokeStyle = isHazard ? '#450a0a' : '#1e293b';
  ctx.lineWidth = Math.max(8, rDesign * 0.08);
  const spokes = isHazard ? 4 : 6;
  for (let i = 0; i < spokes; i++) {
    const sa = (i * Math.PI * 2) / spokes;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sa) * (innerR * 0.72), Math.sin(sa) * (innerR * 0.72));
    ctx.stroke();
  }
  ctx.fillStyle = isHazard ? '#fee2e2' : '#94a3b8';
  ctx.beginPath(); ctx.arc(0, 0, Math.max(18, rDesign * 0.14), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(0, 0, Math.max(8, rDesign * 0.06), 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawLevelWorld(nowSec) {
  const { pts, step, xMin, def, coins, checkpoints, ghost, pits, platforms, gears, props } = levelRuntime;
  const leftVisM = cam.x - (vw * 0.65) / cam.scalePxPerM;
  const rightVisM = cam.x + (vw * 0.65) / cam.scalePxPerM;
  const iStart = Math.max(0, Math.floor((leftVisM - xMin) / step) - 2);
  const iEnd = Math.min(pts.length - 1, Math.ceil((rightVisM - xMin) / step) + 2);
  const bottomWorldDesign = (cam.y + vh / cam.scalePxPerM + 6) * UNITS_PER_METER;
  const crustOffsetDesign = 0.05 * UNITS_PER_METER;

  // Draw Rideable Cogwheels & Suspended Tracks behind terrain crust cleanly
  if (gears && gears.length > 0) {
    for (const g of gears) {
      if (g.x < leftVisM - g.radius - 2 || g.x > rightVisM + g.radius + 2) continue;
      if (g.bobAmp) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 10;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(g.x * UNITS_PER_METER, (g.baseY - g.bobAmp - 1.8) * UNITS_PER_METER);
        ctx.lineTo(g.x * UNITS_PER_METER, g.curY * UNITS_PER_METER);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (g.kind === 'drive') {
        drawGearShape(g.x * UNITS_PER_METER, g.curY * UNITS_PER_METER, g.radius * UNITS_PER_METER, g.teeth || 16, g.angle, false);
      }
    }
  }

  // Pit Danger Glow & Bottom Spikes
  if (pits && pits.length > 0) {
    for (const pit of pits) {
      if (pit.endX < leftVisM - 2 || pit.startX > rightVisM + 2) continue;
      const px0 = pit.startX * UNITS_PER_METER, px1 = pit.endX * UNITS_PER_METER;
      const topWarnY = (pit.triggerY - 1.2) * UNITS_PER_METER;
      const botY = pit.floorY * UNITS_PER_METER;
      const pitGrad = ctx.createLinearGradient(0, topWarnY, 0, botY);
      pitGrad.addColorStop(0, 'rgba(239, 68, 68, 0.0)');
      pitGrad.addColorStop(1, 'rgba(220, 38, 38, 0.42)');
      ctx.fillStyle = pitGrad;
      ctx.fillRect(px0, topWarnY, px1 - px0, botY - topWarnY);
    }
  }

  const isAsphalt = def.surface === 'asphalt';
  const fillGrad = ctx.createLinearGradient(0, -24 * UNITS_PER_METER, 0, 8 * UNITS_PER_METER);
  if (isAsphalt) {
    fillGrad.addColorStop(0, '#1e293b');
    fillGrad.addColorStop(1, '#090d16');
  } else {
    fillGrad.addColorStop(0, '#2a221c');
    fillGrad.addColorStop(1, '#0d0b0a');
  }

  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.moveTo(pts[iStart].x * UNITS_PER_METER, bottomWorldDesign);
  for (let i = iStart; i <= iEnd; i++) {
    ctx.lineTo(pts[i].x * UNITS_PER_METER, pts[i].y * UNITS_PER_METER - crustOffsetDesign);
  }
  ctx.lineTo(pts[iEnd].x * UNITS_PER_METER, bottomWorldDesign);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isAsphalt ? '#475569' : '#6b4c35';
  ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = iStart; i <= iEnd; i++) {
    const px = pts[i].x * UNITS_PER_METER, py = pts[i].y * UNITS_PER_METER - crustOffsetDesign + 7;
    if (i === iStart) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = isAsphalt ? '#94a3b8' : '#9b7454';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = iStart; i <= iEnd; i++) {
    const px = pts[i].x * UNITS_PER_METER, py = pts[i].y * UNITS_PER_METER - crustOffsetDesign;
    if (i === iStart) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Surface texture accents (Asphalt dashed stripe vs Dirt pebbles)
  if (isAsphalt) {
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 34]);
    ctx.beginPath();
    for (let i = iStart; i <= iEnd; i++) {
      const px = pts[i].x * UNITS_PER_METER, py = pts[i].y * UNITS_PER_METER - crustOffsetDesign + 22;
      if (i === iStart) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = 'rgba(180, 130, 88, 0.35)';
    for (let i = iStart; i <= iEnd; i += 3) {
      const p = pts[i];
      ctx.beginPath();
      ctx.arc(p.x * UNITS_PER_METER, p.y * UNITS_PER_METER - crustOffsetDesign + 19 + (i % 5) * 3, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw Pit Warning Rim Markers & Canyon Floor Spikes
  if (pits && pits.length > 0) {
    for (const pit of pits) {
      if (pit.endX < leftVisM - 2 || pit.startX > rightVisM + 2) continue;
      // Left canyon jump sign post
      const lx = (pit.startX - 0.5) * UNITS_PER_METER;
      const ly = pit.rimLeftY * UNITS_PER_METER - crustOffsetDesign;
      ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(lx - 18, ly - 95, 36, 36, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 60); ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('⚠', lx, ly - 69);

      // Spikes along abyss bottom
      ctx.fillStyle = '#dc2626';
      const botY = pit.floorY * UNITS_PER_METER - crustOffsetDesign;
      const sxStart = (pit.startX + 1.1) * UNITS_PER_METER;
      const sxEnd = (pit.endX - 1.1) * UNITS_PER_METER;
      for (let sx = sxStart; sx < sxEnd - 45; sx += 75) {
        ctx.beginPath();
        ctx.moveTo(sx, botY);
        ctx.lineTo(sx + 37, botY - 88);
        ctx.lineTo(sx + 74, botY);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Draw Elevated Platforms / Wooden Bridges & Concrete Step Obstacles
  if (platforms && platforms.length > 0) {
    for (const pl of platforms) {
      if (pl.x1 < leftVisM - 2 || pl.x0 > rightVisM + 2) continue;
      const x0 = pl.x0 * UNITS_PER_METER, y0 = pl.y0 * UNITS_PER_METER;
      const x1 = pl.x1 * UNITS_PER_METER, y1 = pl.y1 * UNITS_PER_METER;

      if (pl.kind === 'concrete') {
        const g0 = levelRuntime.sampleAt(pl.x0).y * UNITS_PER_METER - crustOffsetDesign + 20;
        const g1 = levelRuntime.sampleAt(pl.x1).y * UNITS_PER_METER - crustOffsetDesign + 20;
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, g0); ctx.lineTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, g1);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(x0, y0 + 5); ctx.lineTo(x1, y1 + 5); ctx.stroke();
      } else {
        // Support wooden pilings
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 14;
        for (let sx = pl.x0 + 1.5; sx < pl.x1 - 0.5; sx += 4.2) {
          const t = (sx - pl.x0) / (pl.x1 - pl.x0 || 1);
          const py = (pl.y0 + (pl.y1 - pl.y0) * t) * UNITS_PER_METER + 16;
          const gy = levelRuntime.sampleAt(sx).y * UNITS_PER_METER;
          if (gy > py + 15) {
            ctx.beginPath(); ctx.moveTo(sx * UNITS_PER_METER, py); ctx.lineTo(sx * UNITS_PER_METER, gy); ctx.stroke();
          }
        }
        // Bridge deck beam
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 28; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0 + 14); ctx.lineTo(x1, y1 + 14); ctx.stroke();
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(x0, y0 + 2); ctx.lineTo(x1, y1 + 2); ctx.stroke();
      }
    }
  }

  // Draw Hazard Sawblades (above terrain so deadly serrated blades stand out!)
  if (gears && gears.length > 0) {
    for (const g of gears) {
      if (g.kind !== 'hazard') continue;
      if (g.x < leftVisM - g.radius - 2 || g.x > rightVisM + g.radius + 2) continue;
      drawGearShape(g.x * UNITS_PER_METER, g.curY * UNITS_PER_METER, g.radius * UNITS_PER_METER, g.teeth || 14, g.angle, true);
    }
  }

  // Draw Dynamic Crates & Red Oil Barrels
  if (props && props.length > 0) {
    for (const p of props) {
      if (p.x < leftVisM - 2 || p.x > rightVisM + 2) continue;
      ctx.save();
      ctx.translate(p.x * UNITS_PER_METER, p.y * UNITS_PER_METER);
      ctx.rotate(p.angle);
      const rD = p.radius * UNITS_PER_METER;
      if (p.kind === 'barrel') {
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, rD, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-rD * 0.72, -11, rD * 1.44, 22);
        ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, rD * 0.65, 0, Math.PI * 2); ctx.stroke();
      } else {
        const sD = rD * 1.88;
        ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(-sD * 0.5, -sD * 0.5, sD, sD, 8); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-sD * 0.42, -sD * 0.42); ctx.lineTo(sD * 0.42, sD * 0.42);
        ctx.moveTo(sD * 0.42, -sD * 0.42); ctx.lineTo(-sD * 0.42, sD * 0.42);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Coins
  const bob = Math.sin(nowSec * 5) * 10;
  for (const c of coins) {
    if (c.collected || c.x < leftVisM - 2 || c.x > rightVisM + 2) continue;
    const cx = c.x * UNITS_PER_METER;
    const cy = c.y * UNITS_PER_METER + bob;
    ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('★', cx, cy + 7);
  }

  // Checkpoints
  for (const cp of checkpoints) {
    if (cp.x < leftVisM - 3 || cp.x > rightVisM + 3) continue;
    const st = levelRuntime.sampleAt(cp.x);
    const sx = cp.x * UNITS_PER_METER, sy = st.y * UNITS_PER_METER - crustOffsetDesign;
    ctx.strokeStyle = cp.reached ? '#38d39f' : '#64748b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 150); ctx.stroke();
    ctx.fillStyle = cp.reached ? '#10b981' : '#334155';
    ctx.beginPath(); ctx.moveTo(sx, sy - 150); ctx.lineTo(sx + 54, sy - 132); ctx.lineTo(sx, sy - 114); ctx.closePath(); ctx.fill();
  }

  // Finish Line Arch
  const fx = def.finishX;
  if (fx >= leftVisM - 4 && fx <= rightVisM + 4) {
    const st = levelRuntime.sampleAt(fx);
    const sx = fx * UNITS_PER_METER, sy = st.y * UNITS_PER_METER - crustOffsetDesign;
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 240); ctx.stroke();
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(sx - 75, sy - 275, 150, 44, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '800 24px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('FINISH', sx, sy - 245);
  }

  // Kinematic Ghost Racer (for Story / Friday races — zero physics cost!)
  if (ghost && ghost.x >= leftVisM - 4 && ghost.x <= rightVisM + 4) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.translate(ghost.x * UNITS_PER_METER, ghost.y * UNITS_PER_METER);
    ctx.rotate(ghost.angle);
    const isScooter = ghost.skin === 'wego';
    const wR = isScooter ? 50 : 66;
    const axX = isScooter ? 128 : 148;
    // Translucent Wheels
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = ghost.color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(-axX, 55, wR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(axX, 55, wR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Stylized Silhouette Body
    ctx.fillStyle = ghost.color; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3;
    if (isScooter) {
      ctx.beginPath(); ctx.roundRect(-122, -26, 224, 58, 22); ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-140, -30); ctx.lineTo(42, -55); ctx.lineTo(132, -25); ctx.lineTo(80, 28); ctx.lineTo(-105, 28); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Rider Silhouette + Helmet
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = ghost.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-45, -130, 56, 95, 20); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-5, -158, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Label
    ctx.fillStyle = '#f8fafc'; ctx.font = '800 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`👻 ${ghost.name}`, 0, -200);
    ctx.restore();
  }

  // World Coin Popups (+10, Banked Stunts, etc.)
  for (const p of stuntState.popups) {
    const t = p.age / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t * t);
    ctx.translate(p.x * UNITS_PER_METER, p.y * UNITS_PER_METER);
    ctx.font = '900 34px system-ui';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }

  // Finish Celebration Confetti
  for (const cf of stuntState.confetti) {
    const alpha = Math.max(0, 1 - cf.age / cf.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cf.x * UNITS_PER_METER, cf.y * UNITS_PER_METER);
    ctx.rotate(cf.rot);
    ctx.fillStyle = cf.color;
    ctx.fillRect(-cf.size, -cf.size * 0.45, cf.size * 2, cf.size * 0.9);
    ctx.restore();
  }
}

export function renderFrame(frameDt, nowMs, debugMode) {
  if (!ctx || !activeConfig || !levelRuntime) return;
  updateCamera(frameDt);

  ctx.clearRect(0, 0, vw, vh);
  const sky = ctx.createLinearGradient(0, 0, 0, vh);
  sky.addColorStop(0, '#0a0f18'); sky.addColorStop(1, '#121b2b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, vw, vh);

  const pxPerDesign = cam.scalePxPerM * U2M;
  const viewOriginX = vw * 0.5 - (cam.x + cam.shakeX) * cam.scalePxPerM;
  const viewOriginY = vh * 0.5 - (cam.y + cam.shakeY) * cam.scalePxPerM;

  ctx.save();
  ctx.translate(viewOriginX, viewOriginY);
  ctx.scale(pxPerDesign, pxPerDesign);

  drawLevelWorld(nowMs / 1000);
  drawWheelSkin(rearWheel, true);
  drawWheelSkin(frontWheel, false);

  ctx.save();
  ctx.translate(bike.cx * UNITS_PER_METER, bike.cy * UNITS_PER_METER);
  ctx.rotate(bike.angle);
  ctx.translate(-RIG.com.x, -RIG.com.y);

  const rig = solveRearGeometry(suspState.alphaRear);
  drawRearSuspensionSkin(rig);
  const fSpec = BIKE_SPRITE_SPECS[activeConfig.skin]
    ? FORK_SPRITE_SPECS[BIKE_SPRITE_SPECS[activeConfig.skin].forkType]
    : null;
  if (fSpec?.drawBehindChassis) {
    drawFrontForkSkin(false);
    drawChassisSkin();
  } else {
    const upperForkDrawn = drawFrontForkUpperSprite();
    drawChassisSkin();
    drawFrontForkSkin(upperForkDrawn);
  }

  if (!riderState.crashed) {
    for (const id of RIDER_DRAW_ORDER) drawRiderSegmentVisual(RIDER_BY_ID[id]);
  }

  if (debugMode) {
    ctx.save();
    ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'; ctx.lineWidth = 2;
    ctx.beginPath();
    RIG.hullDesign.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.closePath(); ctx.stroke();
    ctx.restore();

    if (!riderState.crashed) {
      for (const j of RIDER_JOINTS) {
        const pB = riderLocalToWorld(j.bodyB, j.localB);
        ctx.fillStyle = j.type === 'internal' ? '#38d39f' : '#f59e0b';
        ctx.beginPath(); ctx.arc(pB.x, pB.y, 4.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();

  if (riderState.crashed) {
    for (const id of RIDER_DRAW_ORDER) drawRiderSegmentVisual(RIDER_BY_ID[id]);
  }

  ctx.restore();
}

/** Render a parked motorcycle cleanly onto Main Menu or Garage Blueprint showcase canvas. */
export function drawMenuBikeShowcase(targetCanvas, previewConfig = null, options = {}) {
  const cfg = previewConfig || activeConfig;
  if (!targetCanvas || !cfg) return;
  const cw = targetCanvas.clientWidth || 560;
  const ch = targetCanvas.clientHeight || 340;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (targetCanvas.width !== Math.round(cw * ratio) || targetCanvas.height !== Math.round(ch * ratio)) {
    targetCanvas.width = Math.round(cw * ratio);
    targetCanvas.height = Math.round(ch * ratio);
  }
  const bCtx = targetCanvas.getContext('2d');
  if (!bCtx) return;

  bCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  bCtx.clearRect(0, 0, cw, ch);

  const savedRIG = { ...RIG };
  const savedBike = { ...bike };
  const savedFront = { ...frontWheel };
  const savedRear = { ...rearWheel };
  const savedSusp = { ...suspState };
  const prevCtx = ctx;
  ctx = bCtx;
  showcaseConfigOverride = cfg;

  try {
    // Apply static level parked geometry for the inspected bike without mutating live stage state
    const rakeRad = cfg.rakeDeg * DEG2RAD;
    const toLocalM = (pt) => ({ x: (pt.x - cfg.com.x) * U2M, y: (pt.y - cfg.com.y) * U2M });
    const anchorsM = {};
    for (const [k, v] of Object.entries(cfg.anchors)) anchorsM[k] = toLocalM(v);

    const forkTravelM = cfg.fork.travel * U2M;
    const forkSLockM = (cfg.fork.bumpStopY + cfg.fork.lowerLegLen) * U2M;
    const forkSExtM = forkSLockM + forkTravelM;
    const forkAxisLocal = { x: Math.sin(rakeRad), y: Math.cos(rakeRad) };
    const uFork = forkTravelM * cfg.fork.restSag;
    const sSagFork = forkSExtM - uFork;
    const fAxleXLocal = anchorsM.headTube.x + sSagFork * forkAxisLocal.x;
    const fAxleYLocal = anchorsM.headTube.y + sSagFork * forkAxisLocal.y;

    const rearMinA = cfg.rear.minAngleDeg * DEG2RAD;
    const rearMaxA = cfg.rear.maxAngleDeg * DEG2RAD;
    const alphaRear = rearMinA + (rearMaxA - rearMinA) * cfg.rear.restSagRatio;
    const rearArmLenM = cfg.rear.armLen * U2M;
    const rAxleXLocal = anchorsM.swingarmPivot.x - rearArmLenM * Math.cos(alphaRear);
    const rAxleYLocal = anchorsM.swingarmPivot.y - rearArmLenM * Math.sin(alphaRear);

    Object.assign(RIG, {
      com: { ...cfg.com },
      rakeRad,
      anchorsDesign: cfg.anchors,
      anchorsM,
      fork: cfg.fork,
      forkTravelM,
      forkSLockM,
      forkSExtM,
      forkAxisLocal,
      rear: cfg.rear,
      rearMinA,
      rearMaxA,
      rearRestA: alphaRear,
      rearArmLenM,
      rearTopX: cfg.anchors.shockTop.x - cfg.anchors.swingarmPivot.x,
      rearTopY: cfg.anchors.shockTop.y - cfg.anchors.swingarmPivot.y,
      rearFX: cfg.anchors.linkageLower.x - cfg.anchors.swingarmPivot.x,
      rearFY: cfg.anchors.linkageLower.y - cfg.anchors.swingarmPivot.y,
      wheelRadiusM: cfg.wheelRadiusM,
      wheelRadiusDesign: cfg.wheelRadiusM * UNITS_PER_METER
    });

    const standH = fAxleYLocal + cfg.wheelRadiusM;
    bike.cx = 0;
    bike.cy = -standH;
    bike.angle = 0;
    frontWheel.x = bike.cx + fAxleXLocal;
    frontWheel.y = bike.cy + fAxleYLocal;
    frontWheel.spinAngle = 0;
    rearWheel.x = bike.cx + rAxleXLocal;
    rearWheel.y = bike.cy + rAxleYLocal;
    rearWheel.spinAngle = 0;
    suspState.uFork = uFork;
    suspState.alphaRear = alphaRear;
    suspState.rearLockFlash = 0;
    suspState.forkLockFlash = 0;

    const midX = 0.5 * (rearWheel.x + frontWheel.x) * UNITS_PER_METER;
    const groundDesignY = (Math.max(rearWheel.y, frontWheel.y) + RIG.wheelRadiusM) * UNITS_PER_METER;
    const wheelSpanDesign = Math.max(260, (frontWheel.x - rearWheel.x + RIG.wheelRadiusM * 2.25) * UNITS_PER_METER);
    const widthFactor = options.widthFactor || 0.88;
    const heightDenom = options.heightDenom || 260;
    const scale = Math.min((cw * widthFactor) / wheelSpanDesign, (ch * 0.86) / heightDenom);
    const floorY = ch * (options.floorFrac ?? 0.962);
    const originX = cw * 0.50 - midX * scale;
    const rearScreenX = originX + rearWheel.x * UNITS_PER_METER * scale;
    const frontScreenX = originX + frontWheel.x * UNITS_PER_METER * scale;
    const tireShadowRx = Math.max(22, RIG.wheelRadiusM * UNITS_PER_METER * scale * 0.88);
    const contactRy = Math.max(4, Math.min(8.5, ch * 0.028));

    // Ground contact shadows directly beneath both parked tires + soft under-frame fill
    bCtx.save();
    const baseGrad = bCtx.createRadialGradient(cw * 0.50, floorY + 1, 8, cw * 0.50, floorY + 1, cw * 0.42);
    baseGrad.addColorStop(0, 'rgba(10, 8, 7, 0.36)');
    baseGrad.addColorStop(0.7, 'rgba(10, 8, 7, 0.14)');
    baseGrad.addColorStop(1, 'rgba(10, 8, 7, 0)');
    bCtx.fillStyle = baseGrad;
    bCtx.beginPath();
    bCtx.ellipse(cw * 0.50, floorY + 1, cw * 0.42, contactRy * 1.15, 0, 0, Math.PI * 2);
    bCtx.fill();

    for (const wx of [rearScreenX, frontScreenX]) {
      const tGrad = bCtx.createRadialGradient(wx, floorY, 2, wx, floorY, tireShadowRx);
      tGrad.addColorStop(0, 'rgba(8, 6, 5, 0.68)');
      tGrad.addColorStop(0.55, 'rgba(8, 6, 5, 0.34)');
      tGrad.addColorStop(1, 'rgba(8, 6, 5, 0)');
      bCtx.fillStyle = tGrad;
      bCtx.beginPath();
      bCtx.ellipse(wx, floorY, tireShadowRx, contactRy, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.restore();

    ctx.save();
    ctx.translate(originX, floorY - groundDesignY * scale);
    ctx.scale(scale, scale);

    drawWheelSkin(rearWheel, true);
    drawWheelSkin(frontWheel, false);

    ctx.translate(bike.cx * UNITS_PER_METER, bike.cy * UNITS_PER_METER);
    ctx.rotate(bike.angle);
    ctx.translate(-RIG.com.x, -RIG.com.y);

    const rig = solveRearGeometry(suspState.alphaRear);
    drawRearSuspensionSkin(rig);
    const fSpec = BIKE_SPRITE_SPECS[cfg.skin]
      ? FORK_SPRITE_SPECS[BIKE_SPRITE_SPECS[cfg.skin].forkType]
      : null;
    if (fSpec?.drawBehindChassis) {
      drawFrontForkSkin(false);
      drawChassisSkin();
    } else {
      const upperForkDrawn = drawFrontForkUpperSprite();
      drawChassisSkin();
      drawFrontForkSkin(upperForkDrawn);
    }
    ctx.restore();
  } finally {
    ctx = prevCtx;
    showcaseConfigOverride = null;
    Object.assign(RIG, savedRIG);
    Object.assign(bike, savedBike);
    Object.assign(frontWheel, savedFront);
    Object.assign(rearWheel, savedRear);
    Object.assign(suspState, savedSusp);
  }
}
