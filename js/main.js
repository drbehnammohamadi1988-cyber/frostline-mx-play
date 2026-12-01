import { FIXED_DT, bike, frontWheel, rearWheel, riderState, gameplay, input, applyEffectiveBikeConfig, setActiveLevelRuntime, spawnAt, stepPhysicsFrame } from './physics.js';
import { BIKE_PRESETS, BIKE_ORDER, UPGRADE_META } from './bikes.js';
import { PEJMAN_PHASES, computeEffectiveBikeConfig } from './pejman.js';
import { LEVELS, buildLevelRuntime } from './levels.js';
import { initRenderer, setRendererLevel, renderFrame, snapCameraImmediate } from './renderer.js';
import { getSave, addCoins, selectBike, buyBike, upgradeBikePart, upgradePejmanFitness, recordLevelCompletion, UPGRADE_COSTS, PEJMAN_PHASE_COSTS } from './storage.js';

let currentLevelDef = LEVELS[0];
let currentRuntime = null;
let paused = false;
let debugMode = false;
let resultHandled = false;
let garageInspectBikeId = getSave().selectedBike;
let activeMenuTab = 'standard';
let testBikeOverride = null;
let testPhaseOverride = null;

// =========================================================================
// INITIALIZATION & LEVEL LOADING
// =========================================================================
const canvas = document.getElementById('c');
initRenderer(canvas);

function getActiveBikeId() {
  return testBikeOverride || getSave().selectedBike;
}

function getActivePhaseId() {
  return testPhaseOverride || getSave().pejmanPhase;
}

function applyPlayerLoadout() {
  const save = getSave();
  const bikeId = getActiveBikeId();
  const phaseId = getActivePhaseId();
  const effective = computeEffectiveBikeConfig(
    bikeId,
    save.upgrades[bikeId] || { engine: 0, suspension: 0, tires: 0, chassis: 0 },
    phaseId
  );
  applyEffectiveBikeConfig(effective);
  syncQuickTestBar();
}

function syncQuickTestBar() {
  const activeBike = getActiveBikeId();
  const activePhase = String(getActivePhaseId());
  document.querySelectorAll('#qtBikes .qt-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.bike === activeBike);
  });
  document.querySelectorAll('#qtPhases .qt-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.phase === activePhase);
  });
}

function renderZoneButtons(levelDef) {
  const zonesEl = document.getElementById('qtZones');
  const wraps = document.querySelectorAll('.qt-zone-wrap');
  if (!levelDef.zones || levelDef.zones.length === 0) {
    wraps.forEach((w) => { w.style.display = 'none'; });
    zonesEl.innerHTML = '';
    return;
  }
  wraps.forEach((w) => { w.style.display = ''; });
  zonesEl.innerHTML = '<span class="qt-label">بخش:</span>';
  for (const z of levelDef.zones) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'qt-btn';
    btn.textContent = z.label;
    btn.addEventListener('click', () => {
      document.getElementById('crashBanner').classList.remove('show');
      closeAllModals();
      paused = false;
      resultHandled = false;
      gameplay.finished = false;
      gameplay.lastCheckpointX = z.x;
      spawnAt(z.x, false);
      snapCameraImmediate();
      gameplay.trickText = `پرش به بخش: ${z.label}`;
      gameplay.trickTimer = 1.6;
    });
    zonesEl.appendChild(btn);
  }
}

function swapLoadoutLive(newBikeId, newPhaseId) {
  const save = getSave();
  if (newBikeId) {
    testBikeOverride = newBikeId;
    if (save.unlockedBikes.includes(newBikeId)) selectBike(newBikeId);
  }
  if (newPhaseId) {
    testPhaseOverride = Number(newPhaseId);
  }
  applyPlayerLoadout();
  // Slight clearance lift so taller bikes/tires never intersect floor on instant live swap
  if (!riderState.crashed) {
    bike.cy -= 0.14;
    frontWheel.y -= 0.14;
    rearWheel.y -= 0.14;
  }
  const bName = BIKE_PRESETS[getActiveBikeId()].name;
  const pTitle = PEJMAN_PHASES[getActivePhaseId()].title;
  gameplay.trickText = `${bName} · ${pTitle}`;
  gameplay.trickTimer = 1.6;
}

function startLevel(levelDef, showIntro = true) {
  currentLevelDef = levelDef;
  resultHandled = false;
  applyPlayerLoadout();

  currentRuntime = buildLevelRuntime(levelDef);
  setActiveLevelRuntime(currentRuntime);
  setRendererLevel(currentRuntime);
  spawnAt(levelDef.spawnX, true);
  snapCameraImmediate();
  renderZoneButtons(levelDef);

  document.getElementById('crashBanner').classList.remove('show');
  closeAllModals();

  if (showIntro && levelDef.introDialog && levelDef.introDialog.length > 0) {
    openComicModal(levelDef.title, levelDef.introDialog, () => {
      paused = false;
    });
  } else {
    paused = false;
  }
}

// =========================================================================
// MODALS & UI RENDERING (Stage Select, Garage, Pejman Gym, Micro-Comic)
// =========================================================================
function closeAllModals() {
  document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('open'));
}

function openStageMenu() {
  paused = true;
  closeAllModals();
  const save = getSave();
  document.getElementById('menuWalletInfo').textContent =
    `موجودی: ${save.coins} سکه | موتور: ${BIKE_PRESETS[save.selectedBike].name} | ${PEJMAN_PHASES[save.pejmanPhase].title}`;
  renderLevelGrid();
  document.getElementById('menuModal').classList.add('open');
}

function renderLevelGrid() {
  const save = getSave();
  const grid = document.getElementById('levelGrid');
  grid.innerHTML = '';

  const filtered = LEVELS.filter((l) => l.mode === activeMenuTab);
  for (const lvl of filtered) {
    const prog = save.levelProgress[lvl.id];
    const starsStr = prog ? '⭐'.repeat(prog.stars) + '☆'.repeat(3 - prog.stars) : '☆☆☆';
    const card = document.createElement('div');
    card.className = `level-card ${lvl.mode === 'story' ? 'story' : ''}`;
    card.innerHTML = `
      <span class="level-tag">${lvl.dayLabel}</span>
      <h4>${lvl.title}</h4>
      <p>${lvl.desc}</p>
      <div class="level-card-foot">
        <span style="font-size:13px;">${starsStr}</span>
        <button class="primary-btn" type="button">شروع ◀</button>
      </div>
    `;
    card.querySelector('button').addEventListener('click', () => startLevel(lvl, true));
    grid.appendChild(card);
  }
}

function openGarageModal() {
  paused = true;
  closeAllModals();
  garageInspectBikeId = getSave().selectedBike;
  renderGarage();
  document.getElementById('garageModal').classList.add('open');
}

function renderGarage() {
  const save = getSave();
  document.getElementById('garageWalletInfo').textContent = `موجودی: ${save.coins} سکه`;

  // 1. Bike Selector Tabs
  const tabsEl = document.getElementById('garageBikeTabs');
  tabsEl.innerHTML = '';
  for (const bId of BIKE_ORDER) {
    const bp = BIKE_PRESETS[bId];
    const unlocked = save.unlockedBikes.includes(bId);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `g-bike-btn ${garageInspectBikeId === bId ? 'active' : ''}`;
    btn.textContent = unlocked ? bp.name : `🔒 ${bp.name}`;
    btn.addEventListener('click', () => {
      garageInspectBikeId = bId;
      if (unlocked) {
        selectBike(bId);
        applyPlayerLoadout();
      }
      renderGarage();
    });
    tabsEl.appendChild(btn);
  }

  // Buy / Equip Bar
  const bp = BIKE_PRESETS[garageInspectBikeId];
  const unlocked = save.unlockedBikes.includes(garageInspectBikeId);
  const actionBar = document.getElementById('garageBikeAction');
  if (!unlocked) {
    actionBar.innerHTML = `
      <span>${bp.subtitle} — قیمت: <strong>${bp.price} سکه</strong></span>
      <button id="btnBuyBike" class="primary-btn" type="button" ${save.coins < bp.price ? 'disabled' : ''}>خرید موتور</button>
    `;
    actionBar.querySelector('#btnBuyBike').addEventListener('click', () => {
      if (buyBike(garageInspectBikeId, bp.price)) {
        applyPlayerLoadout();
        renderGarage();
      }
    });
  } else {
    const isSelected = save.selectedBike === garageInspectBikeId;
    actionBar.innerHTML = `
      <span>${bp.subtitle}</span>
      <span style="color:#38d39f;font-weight:800;">${isSelected ? '✓ موتور فعال' : 'آماده سواری'}</span>
    `;
  }

  // 4 Upgrades List (Engine, Suspension, Tires, Chassis)
  const upgEl = document.getElementById('upgradeList');
  upgEl.innerHTML = '';
  const curUpgrades = save.upgrades[garageInspectBikeId] || { engine: 0, suspension: 0, tires: 0, chassis: 0 };

  for (const meta of UPGRADE_META) {
    const lvl = curUpgrades[meta.key] || 0;
    const isMax = lvl >= 5;
    const cost = isMax ? 0 : UPGRADE_COSTS[lvl];
    let pipsHtml = '<div class="upg-pips">';
    for (let i = 1; i <= 5; i++) pipsHtml += `<span class="pip ${i <= lvl ? 'on' : ''}"></span>`;
    pipsHtml += '</div>';

    const row = document.createElement('div');
    row.className = 'upg-row';
    row.innerHTML = `
      <div class="upg-info">
        <strong>${meta.label} (لول ${lvl}/5)</strong>
        <span>${meta.desc}</span>
        ${pipsHtml}
      </div>
      <button class="primary-btn" type="button" ${(!unlocked || isMax || save.coins < cost) ? 'disabled' : ''}>
        ${isMax ? 'فول تیون' : `${cost} 🪙`}
      </button>
    `;
    row.querySelector('button').addEventListener('click', () => {
      if (upgradeBikePart(garageInspectBikeId, meta.key)) {
        applyPlayerLoadout();
        renderGarage();
      }
    });
    upgEl.appendChild(row);
  }

  // 2. Pejman Fitness Club (4 Phases)
  const curPh = PEJMAN_PHASES[save.pejmanPhase];
  const nextPh = PEJMAN_PHASES[save.pejmanPhase + 1];
  const nextCost = nextPh ? PEJMAN_PHASE_COSTS[nextPh.id] : 0;

  const clubEl = document.getElementById('pejmanClubCard');
  clubEl.innerHTML = `
    <span class="club-badge">وضعیت فعلی راکب</span>
    <h3>${curPh.title}</h3>
    <p>${curPh.desc}</p>
    <div class="club-modifiers">
      <span class="mod-tag">ضریب وزن شاسی: ${Math.round(curPh.chassisMassMult * 100)}%</span>
      <span class="mod-tag">پرش و چرخش: ${Math.round(curPh.hopAndAirMult * 100)}%</span>
    </div>
    ${nextPh ? `
      <hr style="border-color:rgba(148,163,184,0.2);margin:4px 0;">
      <span class="club-badge" style="color:#38d39f;">مرحله بعدی تمرین: ${nextPh.title}</span>
      <p style="font-size:11.5px;">با رفتن به باشگاه، شکم پژمان کوچک‌تر میشه و کنترل موتور روی زمین و هوا ارتقا پیدا می‌کنه.</p>
      <button id="btnTrainPejman" class="primary-btn full" type="button" ${save.coins < nextCost ? 'disabled' : ''}>
        شروع تمرین باشگاه (${nextCost} سکه 🪙)
      </button>
    ` : `
      <div style="color:#38d39f;font-weight:800;font-size:12.5px;margin-top:6px;">
        🏆 پژمان به اوج آمادگی بدنی و قهرمانی رسیده است!
      </div>
    `}
  `;

  if (nextPh) {
    clubEl.querySelector('#btnTrainPejman').addEventListener('click', () => {
      if (upgradePejmanFitness()) {
        applyPlayerLoadout();
        const unlockedPhase = PEJMAN_PHASES[getSave().pejmanPhase];
        if (unlockedPhase.comic && unlockedPhase.comic.length > 0) {
          closeAllModals();
          openComicModal(`باشگاه پژمان — ${unlockedPhase.title}`, unlockedPhase.comic, () => {
            openGarageModal();
          });
        } else {
          renderGarage();
        }
      }
    });
  }
}

function openComicModal(title, frames, onDone) {
  paused = true;
  document.getElementById('comicHeaderTitle').textContent = title;
  const body = document.getElementById('comicBody');
  body.innerHTML = frames.map((f) => `
    <div class="comic-panel">
      <div class="comic-speaker">${f.speaker}</div>
      <div class="comic-text">${f.text}</div>
    </div>
  `).join('');

  const modal = document.getElementById('comicModal');
  modal.classList.add('open');

  const finish = () => {
    modal.classList.remove('open');
    if (onDone) onDone();
  };
  document.getElementById('btnNextComic').onclick = finish;
  document.getElementById('btnSkipComic').onclick = finish;
}

function handleStageFinished() {
  if (resultHandled) return;
  resultHandled = true;
  paused = true;

  const obj = currentLevelDef.objective;
  let objectiveMet = true;
  if (obj.type === 'wheelieTime' && gameplay.wheelieTime < obj.target) objectiveMet = false;
  if (obj.type === 'flips' && gameplay.flipCount < obj.target) objectiveMet = false;
  if (obj.type === 'race' && !gameplay.wonRace) objectiveMet = false;

  const t = gameplay.elapsedTime;
  const times = currentLevelDef.starTimes || [25, 38, 55];
  let stars = 1;
  if (objectiveMet && t <= times[1]) stars = 2;
  if (objectiveMet && t <= times[0]) stars = 3;
  if (!objectiveMet) stars = 1;

  const baseReward = objectiveMet ? (currentLevelDef.rewardCoins || 120) : Math.round((currentLevelDef.rewardCoins || 120) * 0.45);
  const totalEarned = baseReward + gameplay.coinsCollected;
  recordLevelCompletion(currentLevelDef.id, stars, t, totalEarned);

  const showOutroAndResult = () => {
    document.getElementById('resTitle').textContent = objectiveMet
      ? 'ایول پژمان! مرحله با موفقیت تمام شد 🎉'
      : 'به خط پایان رسیدی (هدف کامل نشد)';
    document.getElementById('resStars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    const ghostLine = currentRuntime && currentRuntime.ghost
      ? `<div>نتیجه کورس: <strong>${gameplay.wonRace ? 'برنده شدی! 🏆' : 'حریف زودتر رسید'}</strong></div>`
      : '';
    document.getElementById('resBreakdown').innerHTML = `
      <div>زمان ثبت شده: <strong>${t.toFixed(2)} ثانیه</strong></div>
      <div>سکه‌های جمع‌آوری + جایزه: <strong>+${totalEarned} 🪙</strong></div>
      <div>مدت تک‌چرخ: <strong>${gameplay.wheelieTime.toFixed(1)} ثانیه</strong> · پشتک: <strong>${gameplay.flipCount}</strong></div>
      <div>هدف مرحله: <strong>${obj.label}</strong> (${objectiveMet ? 'انجام شد ✓' : 'ناتمام'})</div>
      ${ghostLine}
    `;

    const curIdx = LEVELS.findIndex((l) => l.id === currentLevelDef.id);
    const nextLvl = LEVELS[(curIdx + 1) % LEVELS.length];
    document.getElementById('btnResNext').onclick = () => startLevel(nextLvl, true);
    document.getElementById('btnResGarage').onclick = () => openGarageModal();
    document.getElementById('btnResReplay').onclick = () => startLevel(currentLevelDef, false);
    document.getElementById('resultModal').classList.add('open');
  };

  if (objectiveMet && currentLevelDef.outroDialog && currentLevelDef.outroDialog.length > 0) {
    openComicModal(`${currentLevelDef.title} — پایان`, currentLevelDef.outroDialog, showOutroAndResult);
  } else {
    showOutroAndResult();
  }
}

// =========================================================================
// UI CONTROLS, QUICK TEST BAR, KEYBOARD & MULTI-TOUCH BINDINGS
// =========================================================================
function clearInputs() {
  input.gas = false;
  input.brake = false;
  input.leanBack = false;
  input.leanFwd = false;
  input.hopJustPressed = false;
  document.querySelectorAll('.tbtn.pressed').forEach((el) => el.classList.remove('pressed'));
}

function restartFromCheckpoint() {
  document.getElementById('crashBanner').classList.remove('show');
  closeAllModals();
  clearInputs();
  paused = false;
  resultHandled = false;
  gameplay.finished = false;
  spawnAt(gameplay.lastCheckpointX || currentLevelDef.spawnX, false);
  snapCameraImmediate();
}

function restartFullStage() {
  startLevel(currentLevelDef, false);
}

// Quick 1-click switcher buttons
document.querySelectorAll('#qtBikes .qt-btn').forEach((btn) => {
  btn.addEventListener('click', () => swapLoadoutLive(btn.dataset.bike, null));
});
document.querySelectorAll('#qtPhases .qt-btn').forEach((btn) => {
  btn.addEventListener('click', () => swapLoadoutLive(null, btn.dataset.phase));
});

const quickTestBarEl = document.getElementById('quickTestBar');
const btnToggleTestBar = document.getElementById('btnToggleTestBar');
btnToggleTestBar.addEventListener('click', () => {
  const collapsed = quickTestBarEl.classList.toggle('collapsed');
  btnToggleTestBar.textContent = collapsed ? 'تست سریع ◂' : 'تست سریع ▾';
  document.getElementById('statusBadge').style.top = collapsed ? '46px' : '';
});

// Top-bar action buttons
document.getElementById('btnMenu').addEventListener('click', openStageMenu);
document.getElementById('btnGarage').addEventListener('click', openGarageModal);
document.getElementById('btnCheckpoint').addEventListener('click', restartFromCheckpoint);
document.getElementById('btnRestart').addEventListener('click', restartFullStage);
document.getElementById('btnDebug').addEventListener('click', () => {
  debugMode = !debugMode;
  document.getElementById('btnDebug').classList.toggle('active', debugMode);
});

// Crash Banner actions
document.getElementById('btnCrashCp').addEventListener('click', restartFromCheckpoint);
document.getElementById('btnCrashRestart').addEventListener('click', restartFullStage);

// Modals navigation
document.getElementById('btnCloseMenu').addEventListener('click', () => {
  closeAllModals();
  paused = false;
});
document.getElementById('btnOpenGarageFromMenu').addEventListener('click', openGarageModal);
document.getElementById('btnBackToStages').addEventListener('click', openStageMenu);
document.getElementById('btnCloseGarage').addEventListener('click', () => {
  closeAllModals();
  paused = false;
});

document.querySelectorAll('.mode-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    activeMenuTab = tab.dataset.tab;
    document.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('active', t === tab));
    renderLevelGrid();
  });
});

// Garage sync with test overrides
const origGarageClose = document.getElementById('btnCloseGarage');
origGarageClose.addEventListener('click', () => {
  testBikeOverride = null;
  testPhaseOverride = null;
  applyPlayerLoadout();
});

// Multi-touch Pointer Event Controls (independent pointerIds for mobile thumbs)
const pointerKeyMap = new Map();
const TOUCH_BTNS = [
  { el: document.getElementById('btnGas'), key: 'gas' },
  { el: document.getElementById('btnBrake'), key: 'brake' },
  { el: document.getElementById('btnLeanBack'), key: 'leanBack' },
  { el: document.getElementById('btnLeanFwd'), key: 'leanFwd' },
  { el: document.getElementById('btnHop'), key: 'hop' }
];

function recomputeTouchStates() {
  let g = false, b = false, lb = false, lf = false, hp = false;
  for (const k of pointerKeyMap.values()) {
    if (k === 'gas') g = true;
    else if (k === 'brake') b = true;
    else if (k === 'leanBack') lb = true;
    else if (k === 'leanFwd') lf = true;
    else if (k === 'hop') hp = true;
  }
  input.gas = g || kbHeld.gas;
  input.brake = b || kbHeld.brake;
  input.leanBack = lb || kbHeld.leanBack;
  input.leanFwd = lf || kbHeld.leanFwd;
  document.getElementById('btnGas').classList.toggle('pressed', g);
  document.getElementById('btnBrake').classList.toggle('pressed', b);
  document.getElementById('btnLeanBack').classList.toggle('pressed', lb);
  document.getElementById('btnLeanFwd').classList.toggle('pressed', lf);
  document.getElementById('btnHop').classList.toggle('pressed', hp);
}

const kbHeld = { gas: false, brake: false, leanBack: false, leanFwd: false };

for (const { el, key } of TOUCH_BTNS) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch {}
    pointerKeyMap.set(e.pointerId, key);
    if (key === 'hop') input.hopJustPressed = true;
    recomputeTouchStates();
  });
  const release = (e) => {
    if (pointerKeyMap.has(e.pointerId)) {
      pointerKeyMap.delete(e.pointerId);
      recomputeTouchStates();
    }
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  if (code === 'KeyD' || code === 'ArrowRight') kbHeld.gas = true;
  else if (code === 'KeyA' || code === 'ArrowLeft') kbHeld.brake = true;
  else if (code === 'KeyW' || code === 'ArrowUp') kbHeld.leanBack = true;
  else if (code === 'KeyS' || code === 'ArrowDown') kbHeld.leanFwd = true;
  else if (code === 'Space' && !e.repeat) input.hopJustPressed = true;
  else if (code === 'KeyR' && !e.repeat) {
    if (riderState.crashed) restartFromCheckpoint();
    else restartFullStage();
  } else if (code === 'KeyB' && !e.repeat) {
    debugMode = !debugMode;
    document.getElementById('btnDebug').classList.toggle('active', debugMode);
  } else if (code === 'Escape') {
    closeAllModals();
    paused = false;
  }
  recomputeTouchStates();
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyD' || code === 'ArrowRight') kbHeld.gas = false;
  else if (code === 'KeyA' || code === 'ArrowLeft') kbHeld.brake = false;
  else if (code === 'KeyW' || code === 'ArrowUp') kbHeld.leanBack = false;
  else if (code === 'KeyS' || code === 'ArrowDown') kbHeld.leanFwd = false;
  recomputeTouchStates();
});

window.addEventListener('blur', () => {
  pointerKeyMap.clear();
  kbHeld.gas = kbHeld.brake = kbHeld.leanBack = kbHeld.leanFwd = false;
  clearInputs();
});

// =========================================================================
// MAIN 240HZ FIXED-TIMESTEP GAME LOOP & TELEMETRY HUD
// =========================================================================
const speedEl = document.getElementById('speedVal');
const hudCoinsEl = document.getElementById('hudCoins');
const hudTimerEl = document.getElementById('hudTimer');
const objBadgeEl = document.getElementById('objBadge');
const statusBadgeEl = document.getElementById('statusBadge');
const crashBannerEl = document.getElementById('crashBanner');
const crashReasonTitleEl = document.getElementById('crashReasonTitle');
const btnHopEl = document.getElementById('btnHop');
const hopFillEl = document.getElementById('hopFill');
const hopRingRectEl = document.getElementById('hopRingRect');

function updateHUD() {
  const speedKmh = Math.round(Math.hypot(bike.vx, bike.vy) * 3.6);
  speedEl.textContent = String(speedKmh);
  hudCoinsEl.textContent = String(getSave().coins + gameplay.coinsCollected);
  hudTimerEl.textContent = `${gameplay.elapsedTime.toFixed(1)}s`;

  const obj = currentLevelDef.objective;
  if (obj.type === 'wheelieTime') {
    objBadgeEl.textContent = `تک‌چرخ: ${Math.min(gameplay.wheelieTime, obj.target).toFixed(1)} / ${obj.target}s`;
  } else if (obj.type === 'flips') {
    objBadgeEl.textContent = `پشتک: ${gameplay.flipCount} / ${obj.target}`;
  } else {
    const pct = Math.max(0, Math.min(100, Math.round(((bike.cx - currentLevelDef.spawnX) / Math.max(1, currentLevelDef.finishX - currentLevelDef.spawnX)) * 100)));
    objBadgeEl.textContent = `پیشرفت: ${pct}%`;
  }

  // Dynamic Trick / Status Badge
  const pitchDeg = Math.round(bike.relPitchDeg);
  const isWheelie = rearWheel.grounded && !frontWheel.grounded && pitchDeg > 14 && pitchDeg < 92 && !riderState.crashed;
  const isStoppie = frontWheel.grounded && !rearWheel.grounded && pitchDeg < -14 && pitchDeg > -92 && !riderState.crashed;

  if (gameplay.trickTimer > 0 && gameplay.trickText) {
    statusBadgeEl.style.display = 'inline-flex';
    statusBadgeEl.className = 'pill';
    statusBadgeEl.textContent = gameplay.trickText;
  } else if (isWheelie) {
    statusBadgeEl.style.display = 'inline-flex';
    statusBadgeEl.className = 'pill wheelie';
    statusBadgeEl.textContent = `🔥 تک‌چرخ (${pitchDeg}°)`;
  } else if (isStoppie) {
    statusBadgeEl.style.display = 'inline-flex';
    statusBadgeEl.className = 'pill stoppie';
    statusBadgeEl.textContent = `⚡ استاپی (${Math.abs(pitchDeg)}°)`;
  } else {
    statusBadgeEl.style.display = 'none';
  }

  // Hop cooldown & SVG ring feedback
  let readyFrac = 1.0;
  if (gameplay.hopLocked) {
    readyFrac = (frontWheel.grounded || rearWheel.grounded) && !gameplay.wasAirborne
      ? Math.max(0, Math.min(1, gameplay.recoveryTimer / Math.max(0.05, gameplay.recoveryDuration)))
      : 0.0;
  }
  btnHopEl.classList.toggle('locked', gameplay.hopLocked);
  hopFillEl.style.transform = `scaleY(${readyFrac.toFixed(3)})`;
  hopRingRectEl.style.strokeDashoffset = String(((1 - readyFrac) * 100).toFixed(1));

  // Crash banner
  if (riderState.crashed) {
    crashReasonTitleEl.textContent = riderState.crashReason || 'آخ! کله پژمان خورد زمین!';
    crashBannerEl.classList.add('show');
  } else {
    crashBannerEl.classList.remove('show');
  }
}

let lastTimeMs = performance.now();
let accumSec = 0;

function gameLoop(nowMs) {
  const frameDt = Math.min(0.05, Math.max(0, (nowMs - lastTimeMs) / 1000));
  lastTimeMs = nowMs;

  if (!paused) {
    accumSec += frameDt;
    while (accumSec >= FIXED_DT) {
      stepPhysicsFrame(FIXED_DT);
      accumSec -= FIXED_DT;
    }
    if (gameplay.finished && !resultHandled) {
      handleStageFinished();
    }
  }

  updateHUD();
  renderFrame(frameDt, nowMs, debugMode);
  requestAnimationFrame(gameLoop);
}

// Instant 1-click boot straight into the Showcase Test Stage!
startLevel(LEVELS[0], false);
requestAnimationFrame(gameLoop);
