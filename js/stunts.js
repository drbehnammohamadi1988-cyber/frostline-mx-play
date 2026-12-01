import { bike, frontWheel, rearWheel, riderState, gameplay } from './physics.js';

export const stuntState = {
  pendingCoins: 0,
  pendingWheelieCoins: 0,
  pendingStoppieCoins: 0,
  pendingFlipCoins: 0,
  pendingLabel: '',
  wheelieStreakSec: 0,
  stoppieStreakSec: 0,
  settleTimer: 0,
  prevFlipCount: 0,
  pendingSettlingFlipsCoins: 0,
  pendingSettlingWheelieCoins: 0,
  pendingSettlingStoppieCoins: 0,

  bankedWheelieCoins: 0,
  bankedTrickCoins: 0,
  stoppieTime: 0,

  burnedCoins: 0,
  burnedTimer: 0,
  bankedToast: '',
  bankedToastTimer: 0,

  collectedFlags: [],
  popups: [],
  confetti: [],
  confettiSpawned: false
};

export function resetStunts(levelRuntime) {
  stuntState.pendingCoins = 0;
  stuntState.pendingWheelieCoins = 0;
  stuntState.pendingStoppieCoins = 0;
  stuntState.pendingFlipCoins = 0;
  stuntState.pendingLabel = '';
  stuntState.wheelieStreakSec = 0;
  stuntState.stoppieStreakSec = 0;
  stuntState.settleTimer = 0;
  stuntState.prevFlipCount = gameplay.flipCount || 0;
  stuntState.pendingSettlingFlipsCoins = 0;
  stuntState.pendingSettlingWheelieCoins = 0;
  stuntState.pendingSettlingStoppieCoins = 0;

  stuntState.bankedWheelieCoins = 0;
  stuntState.bankedTrickCoins = 0;
  stuntState.stoppieTime = 0;

  stuntState.burnedCoins = 0;
  stuntState.burnedTimer = 0;
  stuntState.bankedToast = '';
  stuntState.bankedToastTimer = 0;

  stuntState.collectedFlags = levelRuntime ? levelRuntime.coins.map((c) => Boolean(c.collected)) : [];
  stuntState.popups = [];
  stuntState.confetti = [];
  stuntState.confettiSpawned = false;
}

export function spawnPopup(xM, yM, text, color = '#fbbf24') {
  stuntState.popups.push({ x: xM, y: yM, text, color, age: 0, life: 1.05 });
}

export function spawnFinishConfetti(cx, cy) {
  if (stuntState.confettiSpawned) return;
  stuntState.confettiSpawned = true;
  const cols = ['#38d39f', '#fbbf24', '#38bdf8', '#f87171', '#f472b6', '#a7f3d0'];
  for (let i = 0; i < 68; i++) {
    const ang = -Math.PI * (0.1 + Math.random() * 0.8);
    const spd = 4.5 + Math.random() * 9.5;
    stuntState.confetti.push({
      x: cx + (Math.random() - 0.5) * 1.4,
      y: cy - 0.8 + (Math.random() - 0.5) * 0.6,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 2.0,
      size: 6 + Math.random() * 8,
      color: cols[i % cols.length],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 14,
      age: 0,
      life: 2.6
    });
  }
}

function bankAllPending(showPopup = true) {
  const wCoins = stuntState.pendingWheelieCoins + stuntState.pendingSettlingWheelieCoins;
  const tCoins = stuntState.pendingStoppieCoins + stuntState.pendingSettlingStoppieCoins + stuntState.pendingSettlingFlipsCoins + stuntState.pendingFlipCoins;
  const total = wCoins + tCoins;

  if (total > 0) {
    stuntState.bankedWheelieCoins += wCoins;
    stuntState.bankedTrickCoins += tCoins;
    if (showPopup) {
      stuntState.bankedToast = `+${total} 🪙 امتیاز حرکت ثبت شد ✓`;
      stuntState.bankedToastTimer = 1.65;
      spawnPopup(bike.cx, bike.cy - 1.15, `+${total} 🪙 ثبت شد!`, '#38d39f');
    }
  }

  stuntState.pendingWheelieCoins = 0;
  stuntState.pendingStoppieCoins = 0;
  stuntState.pendingFlipCoins = 0;
  stuntState.pendingSettlingWheelieCoins = 0;
  stuntState.pendingSettlingStoppieCoins = 0;
  stuntState.pendingSettlingFlipsCoins = 0;
  stuntState.pendingCoins = 0;
  stuntState.pendingLabel = '';
  stuntState.wheelieStreakSec = 0;
  stuntState.stoppieStreakSec = 0;
  stuntState.settleTimer = 0;
}

export function stepStuntsPhysics(dt, levelRuntime) {
  if (!levelRuntime) return;

  // 1. Coin pickup check (wheels + chassis) + spawn +10 floating popup
  const coins = levelRuntime.coins;
  if (stuntState.collectedFlags.length !== coins.length) {
    stuntState.collectedFlags = coins.map((c) => Boolean(c.collected));
  }
  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (!c.collected) {
      const hitF = Math.hypot(frontWheel.x - c.x, frontWheel.y - c.y) < 0.62;
      const hitR = Math.hypot(rearWheel.x - c.x, rearWheel.y - c.y) < 0.62;
      if (hitF || hitR) {
        c.collected = true;
        gameplay.coinsCollected += 10;
      }
    }
    if (c.collected && !stuntState.collectedFlags[i]) {
      stuntState.collectedFlags[i] = true;
      spawnPopup(c.x, c.y - 0.35, '+10 🪙', '#fbbf24');
    }
  }

  // 2. Burn pending coins immediately if crashed!
  if (riderState.crashed) {
    const lost =
      stuntState.pendingWheelieCoins +
      stuntState.pendingStoppieCoins +
      stuntState.pendingFlipCoins +
      stuntState.pendingSettlingWheelieCoins +
      stuntState.pendingSettlingStoppieCoins +
      stuntState.pendingSettlingFlipsCoins;

    if (lost > 0) {
      stuntState.burnedCoins = lost;
      stuntState.burnedTimer = 2.6;
      spawnPopup(bike.cx, bike.cy - 1.1, `💥 سوخت -${lost} 🪙`, '#f87171');
    }
    stuntState.pendingWheelieCoins = 0;
    stuntState.pendingStoppieCoins = 0;
    stuntState.pendingFlipCoins = 0;
    stuntState.pendingSettlingWheelieCoins = 0;
    stuntState.pendingSettlingStoppieCoins = 0;
    stuntState.pendingSettlingFlipsCoins = 0;
    stuntState.pendingCoins = 0;
    stuntState.pendingLabel = '';
    stuntState.wheelieStreakSec = 0;
    stuntState.stoppieStreakSec = 0;
    stuntState.settleTimer = 0;
    return;
  }

  // 3. Detect flips banked by physics.js landing transition & hold safely in settling pool for 0.18s
  if (gameplay.flipCount > stuntState.prevFlipCount) {
    const diff = gameplay.flipCount - stuntState.prevFlipCount;
    stuntState.prevFlipCount = gameplay.flipCount;
    stuntState.pendingSettlingFlipsCoins += diff * 60;
    stuntState.pendingFlipCoins = 0;
    stuntState.settleTimer = 0;
  }

  const pitchDeg = Math.round(bike.relPitchDeg);
  const bothGrounded = frontWheel.grounded && rearWheel.grounded;
  const isWheelie = rearWheel.grounded && !frontWheel.grounded && pitchDeg > 14 && pitchDeg < 92;
  const isStoppie = frontWheel.grounded && !rearWheel.grounded && pitchDeg < -14 && pitchDeg > -92;
  const isAirborne = !frontWheel.grounded && !rearWheel.grounded;

  if (isWheelie) {
    stuntState.wheelieStreakSec += dt;
    if (stuntState.wheelieStreakSec >= 0.20) {
      stuntState.pendingWheelieCoins = Math.max(2, Math.floor(stuntState.wheelieStreakSec * 16));
    }
    stuntState.settleTimer = 0;
  } else if (stuntState.pendingWheelieCoins > 0) {
    stuntState.pendingSettlingWheelieCoins += stuntState.pendingWheelieCoins;
    stuntState.pendingWheelieCoins = 0;
    stuntState.wheelieStreakSec = 0;
  } else {
    stuntState.wheelieStreakSec = 0;
  }

  if (isStoppie) {
    stuntState.stoppieTime += dt;
    stuntState.stoppieStreakSec += dt;
    if (stuntState.stoppieStreakSec >= 0.18) {
      stuntState.pendingStoppieCoins = Math.max(2, Math.floor(stuntState.stoppieStreakSec * 20));
    }
    stuntState.settleTimer = 0;
  } else if (stuntState.pendingStoppieCoins > 0) {
    stuntState.pendingSettlingStoppieCoins += stuntState.pendingStoppieCoins;
    stuntState.pendingStoppieCoins = 0;
    stuntState.stoppieStreakSec = 0;
  } else {
    stuntState.stoppieStreakSec = 0;
  }

  if (isAirborne) {
    const absRot = Math.abs(gameplay.airAngleAccum);
    if (absRot >= 5.2) {
      const airFlips = Math.max(1, Math.round(absRot / (Math.PI * 1.85)));
      stuntState.pendingFlipCoins = airFlips * 60;
    } else {
      stuntState.pendingFlipCoins = 0;
    }
    stuntState.settleTimer = 0;
  } else {
    stuntState.pendingFlipCoins = 0;
  }

  stuntState.pendingCoins =
    stuntState.pendingWheelieCoins +
    stuntState.pendingStoppieCoins +
    stuntState.pendingFlipCoins +
    stuntState.pendingSettlingWheelieCoins +
    stuntState.pendingSettlingStoppieCoins +
    stuntState.pendingSettlingFlipsCoins;

  const labels = [];
  if (stuntState.wheelieStreakSec >= 0.20) labels.push(`تک‌چرخ ${stuntState.wheelieStreakSec.toFixed(1)}s`);
  if (stuntState.stoppieStreakSec >= 0.18) labels.push(`استاپی ${stuntState.stoppieStreakSec.toFixed(1)}s`);
  if (stuntState.pendingFlipCoins > 0 || stuntState.pendingSettlingFlipsCoins > 0) labels.push('پشتک');
  stuntState.pendingLabel = labels.join(' + ');

  if (gameplay.finished) {
    bankAllPending(true);
    spawnFinishConfetti(bike.cx, bike.cy);
    return;
  }

  // Only confirm & bank stunt reward when safely settled on BOTH wheels without crashing!
  if (bothGrounded && stuntState.pendingCoins > 0) {
    stuntState.settleTimer += dt;
    if (stuntState.settleTimer >= 0.16) {
      bankAllPending(true);
    }
  }
}

export function stepStuntVisuals(frameDt) {
  if (stuntState.burnedTimer > 0) stuntState.burnedTimer = Math.max(0, stuntState.burnedTimer - frameDt);
  if (stuntState.bankedToastTimer > 0) stuntState.bankedToastTimer = Math.max(0, stuntState.bankedToastTimer - frameDt);

  for (let i = stuntState.popups.length - 1; i >= 0; i--) {
    const p = stuntState.popups[i];
    p.age += frameDt;
    p.y -= 1.05 * frameDt;
    if (p.age >= p.life) stuntState.popups.splice(i, 1);
  }

  for (let i = stuntState.confetti.length - 1; i >= 0; i--) {
    const cf = stuntState.confetti[i];
    cf.age += frameDt;
    cf.vy += 9.8 * frameDt;
    cf.vx *= Math.exp(-0.9 * frameDt);
    cf.x += cf.vx * frameDt;
    cf.y += cf.vy * frameDt;
    cf.rot += cf.vRot * frameDt;
    if (cf.age >= cf.life) stuntState.confetti.splice(i, 1);
  }
}
