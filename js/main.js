import {
  TUNE, FIXED_DT, bike, frontWheel, rearWheel, riderState, gameplay, input,
  applyEffectiveBikeConfig, setActiveLevelRuntime, spawnAt, stepPhysicsFrame
} from './physics.js';
import { BIKE_PRESETS, BIKE_ORDER, UPGRADE_META, getBikePreset } from './bikes.js?v=20261202l';
import { PEJMAN_PHASES, computeEffectiveBikeConfig } from './pejman.js?v=20261202p';
import { renderComicPanelVisual } from './comics.js';
import { LEVELS, BONUS_SHOWCASE_LEVEL, buildLevelRuntime } from './levels.js';
import {
  initRenderer, setRendererLevel, renderFrame, snapCameraImmediate,
  setMenuPreviewMode, drawMenuBikeShowcase
} from './renderer.js?v=20261203a';
import {
  UPGRADE_COSTS, PEJMAN_PHASE_COSTS, getSave, getWeekdayLabel,
  addCoins, selectBike, buyBike, upgradeBikePart, upgradePejmanFitness,
  isLevelUnlocked, unlockAllLevels, recordLevelCompletion, resetSaveForNewPlayer,
  setTouchControlsMode, buyShopBooster, consumeActiveShopBoosters, claimDailyShopGift
} from './storage.js?v=20261202p';
import { stuntState, resetStunts, stepStuntsPhysics, stepStuntVisuals } from './stunts.js';

let currentLevelDef = LEVELS[0];
let currentRuntime = null;
let paused = true;
let debugMode = false;
let resultHandled = false;
let finishSlowMoTimer = 0;
let garageInspectBikeId = getSave().selectedBike;
let activeGarageSubTab = 'parts';
let activeMenuTab = 'standard';

// Track custom TUNE overrides while Debug panel sliders are adjusted
let baseConfigSnapshot = null;

// =========================================================================
// INITIALIZATION & LOADOUT INJECTION
// =========================================================================
const canvas = document.getElementById('c');
initRenderer(canvas);

function applyPlayerLoadout(levelDef = currentLevelDef) {
  const save = getSave();
  const bikeId = save.selectedBike;
  const effective = computeEffectiveBikeConfig(
    bikeId,
    save.upgrades[bikeId],
    save.pejmanPhase,
    save.shopBoosters
  );
  // Road surface friction differentiation via config injection (never mutating physics.js)
  if (levelDef) {
    effective.tireFriction *= levelDef.surface === 'dirt' ? 0.92 : 1.04;
  }
  applyEffectiveBikeConfig(effective);
  baseConfigSnapshot = {
    gravity: 14.4,
    topSpeedKmh: effective.topSpeedKmh,
    suspensionHz: effective.suspensionHz,
    hopImpulse: effective.hopImpulse
  };
  syncTuneSliders();
}

function updateHUDVisibility(showGameplayHud) {
  const hud = document.getElementById('hud');
  const topRight = document.getElementById('topRight');
  const touchL = document.getElementById('touchLeft');
  const touchR = document.getElementById('touchRight');
  const keyHint = document.getElementById('keyHint');
  const touchMode = getSave().touchControlsMode || 'auto';
  const disp = showGameplayHud ? '' : 'none';
  hud.style.display = disp;
  topRight.style.display = disp;
  if (!showGameplayHud || touchMode === 'hidden') {
    touchL.style.display = 'none';
    touchR.style.display = 'none';
  } else if (touchMode === 'always') {
    touchL.style.display = 'flex';
    touchR.style.display = 'flex';
  } else {
    touchL.style.display = '';
    touchR.style.display = '';
  }
  if (keyHint) keyHint.style.display = disp;
  if (!showGameplayHud) {
    document.getElementById('pendingBadge').style.display = 'none';
    document.getElementById('statusBadge').style.display = 'none';
    document.getElementById('debugPanel').classList.remove('open');
  }
}

function loadLevelPreview(levelDef = LEVELS[0]) {
  currentLevelDef = levelDef;
  applyPlayerLoadout(levelDef);
  currentRuntime = buildLevelRuntime(levelDef);
  setActiveLevelRuntime(currentRuntime);
  setRendererLevel(currentRuntime);
  spawnAt(levelDef.spawnX, true);
  resetStunts(currentRuntime);
  snapCameraImmediate();
}

function startLevel(levelDef, showIntro = true) {
  currentLevelDef = levelDef;
  resultHandled = false;
  finishSlowMoTimer = 0;
  clearInputs();
  applyPlayerLoadout(levelDef);

  currentRuntime = buildLevelRuntime(levelDef);
  setActiveLevelRuntime(currentRuntime);
  setRendererLevel(currentRuntime);
  spawnAt(levelDef.spawnX, true);
  resetStunts(currentRuntime);
  setMenuPreviewMode(false);
  snapCameraImmediate();

  document.getElementById('crashBanner').classList.remove('show');
  closeAllModals();
  updateHUDVisibility(true);

  if (showIntro && levelDef.introDialog && levelDef.introDialog.length > 0) {
    openComicModal(levelDef.title, levelDef.introDialog, () => {
      paused = false;
    });
  } else {
    paused = false;
  }
}

// =========================================================================
// MAIN MENU, STAGE SELECT, GARAGE & PEJMAN CLUB, 3-FRAME COMICS
// =========================================================================
function closeAllModals() {
  document.querySelectorAll('.modal-backdrop, .main-menu-backdrop').forEach((m) => m.classList.remove('open'));
}

const mmModalEl = document.getElementById('mainMenuModal');
const mmBikeCanvasEl = document.getElementById('mmBikeCanvas');
const mmPejmanStandEl = document.getElementById('mmPejmanStand');

const garageModalEl = document.getElementById('garageModal');
const garageBikeCanvasEl = document.getElementById('garageBikeCanvas');
let garagePreviewCfg = null;

function syncMainMenuShowcase() {
  const save = getSave();

  const targetSrc = `./assets/sprites/pejman_menu_${save.pejmanPhase}.webp?v=20261203a`;
  if (!mmPejmanStandEl.getAttribute('src')?.endsWith(`pejman_menu_${save.pejmanPhase}.webp?v=20261203a`)) {
    mmPejmanStandEl.src = targetSrc;
  }

  const bp = getBikePreset(save.selectedBike);
  const ph = PEJMAN_PHASES[save.pejmanPhase];
  document.getElementById('mmLoadoutLine').textContent = `${bp.name} · ${ph.title}`;

  drawMenuBikeShowcase(mmBikeCanvasEl);
}

function openMainMenu() {
  paused = true;
  finishSlowMoTimer = 0;
  clearInputs();
  closeAllModals();
  document.getElementById('crashBanner').classList.remove('show');
  loadLevelPreview(LEVELS[0]);
  setMenuPreviewMode(true);
  snapCameraImmediate();
  updateHUDVisibility(false);

  syncMainMenuShowcase();
  mmModalEl.classList.add('open');
}

function openStageMenu(defaultTab = activeMenuTab) {
  activeMenuTab = defaultTab;
  paused = true;
  clearInputs();
  closeAllModals();
  updateHUDVisibility(false);

  const save = getSave();
  document.getElementById('menuWalletInfo').textContent =
    `موجودی: ${save.coins} سکه | ${getWeekdayLabel()} | ${getBikePreset(save.selectedBike).name}`;
  document.querySelectorAll('.mode-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === activeMenuTab);
  });
  renderLevelGrid();
  document.getElementById('menuModal').classList.add('open');
}

function renderLevelGrid() {
  const save = getSave();
  const grid = document.getElementById('levelGrid');
  grid.innerHTML = '';

  const filtered = LEVELS.filter((l) => l.mode === activeMenuTab);
  for (const lvl of filtered) {
    const unlocked = isLevelUnlocked(lvl.id);
    const prog = save.levelProgress[lvl.id];
    const starsStr = prog ? '⭐'.repeat(prog.stars) + '☆'.repeat(3 - prog.stars) : '☆☆☆';
    const bestTimeStr = prog?.bestTime ? `بهترین: ${prog.bestTime.toFixed(1)}s` : `سطح: ${lvl.surface === 'asphalt' ? 'آسفالت' : 'خاکی'}`;
    const card = document.createElement('div');
    card.className = `level-card ${lvl.mode === 'story' ? 'story' : ''} ${unlocked ? '' : 'locked'}`;
    card.innerHTML = `
      <span class="level-tag">${lvl.dayLabel}</span>
      <h4>${lvl.title}</h4>
      <p>${lvl.desc}</p>
      <div class="level-meta"><span>${bestTimeStr}</span><span>جایزه: ${lvl.rewardCoins} 🪙</span></div>
      <div class="level-card-foot">
        <span style="font-size:13px;">${starsStr}</span>
        <button class="primary-btn" type="button" ${unlocked ? '' : 'disabled'}>
          ${unlocked ? 'شروع ◀' : '🔒 قفل'}
        </button>
      </div>
    `;
    if (unlocked) {
      card.querySelector('button').addEventListener('click', () => startLevel(lvl, true));
    }
    grid.appendChild(card);
  }
}

function upgradeBlueprintIconSvg(key) {
  const stroke = 'stroke="#7dd3fc" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  switch (key) {
    case 'engine':
      return `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true">
        <path ${stroke} d="M16 14 L26 24 L26 48 L38 48 L38 24 L48 14 M12 18 L22 28 M52 18 L42 28"/>
        <circle ${stroke} cx="32" cy="39" r="7"/>
        <rect ${stroke} x="22" y="48" width="20" height="6" rx="2"/>
        <path ${stroke} d="M18 11 L24 17 M46 11 L40 17"/>
      </svg>`;
    case 'suspension':
      return `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true">
        <circle ${stroke} cx="16" cy="16" r="5"/>
        <circle ${stroke} cx="48" cy="48" r="5"/>
        <path ${stroke} d="M20 20 L25 25 M39 39 L44 44"/>
        <path ${stroke} d="M22 30 L32 22 L28 36 L38 28 L34 42 L44 34"/>
      </svg>`;
    case 'tires':
      return `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true">
        <circle ${stroke} cx="32" cy="32" r="22"/>
        <circle ${stroke} cx="32" cy="32" r="14"/>
        <circle ${stroke} cx="32" cy="32" r="4"/>
        <path ${stroke} d="M32 18 V28 M32 36 V46 M18 32 H28 M36 32 H46 M22 22 L29 29 M35 35 L42 42 M42 22 L35 29 M29 35 L22 42"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true">
        <path ${stroke} d="M12 38 L24 20 H44 L52 38 H36 L26 20 M24 20 L18 44 H42"/>
        <circle ${stroke} cx="20" cy="44" r="3"/>
        <circle ${stroke} cx="46" cy="44" r="3"/>
      </svg>`;
  }
}

function setGarageSubTab(tab) {
  activeGarageSubTab = tab === 'pejman' ? 'pejman' : 'parts';
  document.getElementById('btnTabGarageParts').classList.toggle('active', activeGarageSubTab === 'parts');
  document.getElementById('btnTabGarageClub').classList.toggle('active', activeGarageSubTab === 'pejman');
  document.getElementById('upgradeList').classList.toggle('hidden', activeGarageSubTab !== 'parts');
  document.getElementById('pejmanClubCard').classList.toggle('hidden', activeGarageSubTab !== 'pejman');
  document.getElementById('garagePanelHeading').textContent =
    activeGarageSubTab === 'parts' ? 'سیستم ارتقاء' : 'باشگاه پژمان';
}

function openGarageModal() {
  paused = true;
  clearInputs();
  closeAllModals();
  updateHUDVisibility(false);
  garageInspectBikeId = getSave().selectedBike;
  renderGarage();
  garageModalEl.classList.add('open');
  if (garagePreviewCfg) {
    drawMenuBikeShowcase(garageBikeCanvasEl, garagePreviewCfg, { floorFrac: 0.96, widthFactor: 0.90, heightDenom: 255 });
  }
}

function renderGarage() {
  const save = getSave();
  document.getElementById('garageWalletInfo').textContent =
    `🪙 ${save.coins} سکه · ${getWeekdayLabel()} · ${PEJMAN_PHASES[save.pejmanPhase].title}`;

  const clubTabBtn = document.getElementById('btnTabGarageClub');
  if (clubTabBtn) clubTabBtn.textContent = `باشگاه (فاز ${save.pejmanPhase})`;

  const tabsEl = document.getElementById('garageBikeTabs');
  tabsEl.innerHTML = '';
  for (const bId of BIKE_ORDER) {
    const bp = BIKE_PRESETS[bId];
    const unlocked = save.unlockedBikes.includes(bId);
    const isSel = save.selectedBike === bId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `g-bike-btn ${garageInspectBikeId === bId ? 'active' : ''}`;
    btn.textContent = unlocked ? `${isSel ? '✓ ' : ''}${bp.name}` : `🔒 ${bp.name}`;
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

  const bp = getBikePreset(garageInspectBikeId);
  const unlocked = save.unlockedBikes.includes(garageInspectBikeId);
  document.getElementById('garageBikeBlueprintTag').textContent = bp.name;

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
      <span class="gp-status-badge">${isSelected ? '✓ موتور فعال' : 'آماده سواری'}</span>
    `;
  }

  const curUpgrades = save.upgrades[garageInspectBikeId] || { engine: 0, suspension: 0, tires: 0, chassis: 0 };
  garagePreviewCfg = computeEffectiveBikeConfig(
    garageInspectBikeId,
    curUpgrades,
    save.pejmanPhase,
    save.shopBoosters
  );

  const upgEl = document.getElementById('upgradeList');
  upgEl.innerHTML = '';

  for (const meta of UPGRADE_META) {
    const lvl = curUpgrades[meta.key] || 0;
    const isMax = lvl >= 5;
    const cost = isMax ? 0 : UPGRADE_COSTS[lvl];
    let pipsHtml = '<div class="upg-pips">';
    for (let i = 1; i <= 5; i++) pipsHtml += `<span class="pip ${i <= lvl ? 'on' : ''}"></span>`;
    pipsHtml += '</div>';

    const row = document.createElement('div');
    row.className = 'gp-upg-card';
    row.innerHTML = `
      <div class="gp-upg-icon">${upgradeBlueprintIconSvg(meta.key)}</div>
      <div class="upg-info">
        <strong>${meta.label.split(' (')[0]} <small>(لول ${lvl}/5)</small></strong>
        <span class="gp-upg-desc">${meta.desc}</span>
        ${pipsHtml}
      </div>
      <button class="gp-upg-buy-btn" type="button" ${(!unlocked || isMax || save.coins < cost) ? 'disabled' : ''}>
        ${isMax ? 'فول' : `${cost} سکه`}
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

  const curPh = PEJMAN_PHASES[save.pejmanPhase];
  const nextPh = PEJMAN_PHASES[save.pejmanPhase + 1];
  const nextCost = nextPh ? PEJMAN_PHASE_COSTS[nextPh.id] : 0;

  const clubEl = document.getElementById('pejmanClubCard');
  clubEl.innerHTML = `
    <div class="gp-club-head">
      <img class="gp-club-avatar" src="./assets/sprites/pejman_menu_${save.pejmanPhase}.webp?v=20261203a" alt="${curPh.title}" />
      <div>
        <span class="club-badge">وضعیت فعلی راکب</span>
        <h3>${curPh.title}</h3>
        <p>${curPh.desc}</p>
      </div>
    </div>
    <div class="club-modifiers">
      <span class="mod-tag">سقف سرعت: ${Math.round((curPh.topSpeedMult ?? 1) * 100)}%</span>
      <span class="mod-tag">قدرت تک‌چرخ: ${Math.round((curPh.wheelieForceMult ?? 1) * 100)}%</span>
      <span class="mod-tag">ضریب وزن شاسی: ${Math.round(curPh.chassisMassMult * 100)}%</span>
      <span class="mod-tag">پرش و چرخش: ${Math.round(curPh.hopAndAirMult * 100)}%</span>
    </div>
    ${nextPh ? `
      <div class="gp-club-next">
        <span class="club-badge" style="color:#38d39f;">فاز بعدی: ${nextPh.title}</span>
        <p>با ارتقای فیتنس، کمیک داستانی جدید باز شده و قدرت اصلی تک‌چرخ و سرعت پژمان آزاد می‌شود!</p>
        <button id="btnTrainPejman" class="primary-btn full" type="button" ${save.coins < nextCost ? 'disabled' : ''}>
          ثبت‌نام و تمرین (${nextCost} سکه 🪙)
        </button>
      </div>
    ` : `
      <div class="gp-club-max">
        🏆 پژمان بعد از تمرین با دوتا سی‌جی ۱۲۵ به اوج قهرمانی رسیده است!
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

  document.getElementById('garageSpecGrid').innerHTML = `
    <div class="gp-spec-cell"><span>سرعت سقف</span><strong>${Math.round(garagePreviewCfg.topSpeedKmh)} km/h</strong></div>
    <div class="gp-spec-cell"><span>قدرت تک‌چرخ</span><strong>${Math.round((garagePreviewCfg.wheelieLiftForce || 1) * 100)}%</strong></div>
    <div class="gp-spec-cell"><span>کورس کمک‌فنر</span><strong>${Math.round(garagePreviewCfg.fork.travel)} px</strong></div>
    <div class="gp-spec-cell"><span>چسبندگی / وزن</span><strong>${garagePreviewCfg.tireFriction.toFixed(2)} · ${Math.round(garagePreviewCfg.mass * 100)}kg</strong></div>
  `;

  setGarageSubTab(activeGarageSubTab);
  if (garageModalEl.classList.contains('open')) {
    drawMenuBikeShowcase(garageBikeCanvasEl, garagePreviewCfg, { floorFrac: 0.96, widthFactor: 0.90, heightDenom: 255 });
  }
}

function openComicModal(title, frames, onDone) {
  paused = true;
  clearInputs();
  document.getElementById('comicHeaderTitle').textContent = title;
  const body = document.getElementById('comicBody');
  body.innerHTML = frames.map((f) => `
    <div class="comic-panel">
      ${renderComicPanelVisual(f)}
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

// =========================================================================
// STAGE FINISH, OBJECTIVE CHECK & RESULT BREAKDOWN TABLE
// =========================================================================
function handleStageFinished() {
  if (resultHandled) return;
  resultHandled = true;
  paused = true;
  clearInputs();

  const obj = currentLevelDef.objective;
  const t = gameplay.elapsedTime;
  let objectiveMet = true;
  if (obj.type === 'wheelieTime' && gameplay.wheelieTime < obj.target) objectiveMet = false;
  if (obj.type === 'flips' && gameplay.flipCount < obj.target) objectiveMet = false;
  if (obj.type === 'race' && !gameplay.wonRace) objectiveMet = false;
  if (obj.type === 'friday_combo') {
    const metTime = t <= obj.maxTimeSec;
    const metStunt = gameplay.wheelieTime >= obj.minWheelieSec || gameplay.flipCount >= obj.minFlips;
    objectiveMet = metTime && metStunt;
  }

  const times = currentLevelDef.starTimes || [24, 34, 48];
  let stars = 1;
  if (objectiveMet && t <= times[1]) stars = 2;
  if (objectiveMet && t <= times[0]) stars = 3;
  if (!objectiveMet) stars = 1;

  const trackCoins = gameplay.coinsCollected || 0;
  const wheelieBonus = stuntState.bankedWheelieCoins || 0;
  const trickBonus = stuntState.bankedTrickCoins || 0;
  const finishReward = objectiveMet
    ? (currentLevelDef.rewardCoins || 110)
    : Math.round((currentLevelDef.rewardCoins || 110) * 0.35);
  const totalEarned = trackCoins + wheelieBonus + trickBonus + finishReward;

  const nextUnlock = objectiveMet ? currentLevelDef.nextUnlockId : null;
  recordLevelCompletion(currentLevelDef.id, stars, t, totalEarned, nextUnlock);
  if (objectiveMet) consumeActiveShopBoosters();

  const showOutroAndResult = () => {
    updateHUDVisibility(false);
    document.getElementById('resTitle').textContent = objectiveMet
      ? 'برد! ایول پژمان تک‌چرخ 🎉'
      : 'به پایان رسیدی (هدف کامل نشد)';
    document.getElementById('resStars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);

    const ghostLine = currentRuntime && currentRuntime.ghost
      ? `<div class="res-row"><span>کورس مقابل ${currentRuntime.ghost.name}:</span><strong>${gameplay.wonRace ? 'برنده شدی 🏆' : 'رقیب جلوتر رسید'}</strong></div>`
      : '';

    document.getElementById('resBreakdown').innerHTML = `
      <div class="res-row"><span>زمان مرحله:</span><strong>${t.toFixed(2)} ثانیه</strong></div>
      <div class="res-row"><span>هدف (${obj.label}):</span><strong>${objectiveMet ? 'انجام شد ✓' : 'ناتمام ✕'}</strong></div>
      ${ghostLine}
      <div class="res-row"><span>سکه‌های مسیر:</span><strong>+${trackCoins} 🪙</strong></div>
      <div class="res-row"><span>جایزه تک‌چرخ (${gameplay.wheelieTime.toFixed(1)}s):</span><strong>+${wheelieBonus} 🪙</strong></div>
      <div class="res-row"><span>جایزه پشتک و استاپی (${gameplay.flipCount} پشتک):</span><strong>+${trickBonus} 🪙</strong></div>
      <div class="res-row"><span>جایزه پایان مرحله:</span><strong>+${finishReward} 🪙</strong></div>
      <div class="res-row res-total"><span>جمع کل دریافتی:</span><span>+${totalEarned} 🪙</span></div>
    `;

    const curIdx = LEVELS.findIndex((l) => l.id === currentLevelDef.id);
    const nextLvl = curIdx >= 0 ? LEVELS[(curIdx + 1) % LEVELS.length] : LEVELS[0];
    const nextUnlocked = isLevelUnlocked(nextLvl.id);
    const btnNext = document.getElementById('btnResNext');
    btnNext.disabled = !nextUnlocked;
    btnNext.onclick = () => startLevel(nextLvl, true);
    document.getElementById('btnResReplay').onclick = () => startLevel(currentLevelDef, false);
    document.getElementById('btnResGarage').onclick = openGarageModal;
    document.getElementById('btnResHome').onclick = openMainMenu;
    document.getElementById('resultModal').classList.add('open');
  };

  if (objectiveMet && currentLevelDef.outroDialog && currentLevelDef.outroDialog.length > 0) {
    openComicModal(`${currentLevelDef.title} — پایان`, currentLevelDef.outroDialog, showOutroAndResult);
  } else {
    showOutroAndResult();
  }
}

// =========================================================================
// DEBUG / TUNE PANEL, KEYBOARD & MULTI-TOUCH BINDINGS
// =========================================================================
function syncTuneSliders() {
  document.getElementById('slGravity').value = String(TUNE.gravity);
  document.getElementById('tvGravity').textContent = TUNE.gravity.toFixed(1);
  document.getElementById('slSpeed').value = String(Math.round(TUNE.topSpeedKmh));
  document.getElementById('tvSpeed').textContent = String(Math.round(TUNE.topSpeedKmh));
  document.getElementById('slSusp').value = String(TUNE.suspensionHz);
  document.getElementById('tvSusp').textContent = TUNE.suspensionHz.toFixed(2);
  document.getElementById('slHop').value = String(TUNE.hopImpulse);
  document.getElementById('tvHop').textContent = TUNE.hopImpulse.toFixed(2);
}

document.getElementById('slGravity').addEventListener('input', (e) => {
  TUNE.gravity = Number(e.target.value);
  document.getElementById('tvGravity').textContent = TUNE.gravity.toFixed(1);
});
document.getElementById('slSpeed').addEventListener('input', (e) => {
  TUNE.topSpeedKmh = Number(e.target.value);
  document.getElementById('tvSpeed').textContent = String(Math.round(TUNE.topSpeedKmh));
});
document.getElementById('slSusp').addEventListener('input', (e) => {
  TUNE.suspensionHz = Number(e.target.value);
  document.getElementById('tvSusp').textContent = TUNE.suspensionHz.toFixed(2);
});
document.getElementById('slHop').addEventListener('input', (e) => {
  TUNE.hopImpulse = Number(e.target.value);
  document.getElementById('tvHop').textContent = TUNE.hopImpulse.toFixed(2);
});

const debugPanelEl = document.getElementById('debugPanel');
const btnDebugToggle = document.getElementById('btnDebugToggle');
btnDebugToggle.addEventListener('click', () => {
  const isOpen = debugPanelEl.classList.toggle('open');
  btnDebugToggle.classList.toggle('active', isOpen);
});
document.getElementById('btnDebugClose').addEventListener('click', () => {
  debugPanelEl.classList.remove('open');
  btnDebugToggle.classList.remove('active');
});

document.getElementById('btnToggleSkeleton').addEventListener('click', () => {
  debugMode = !debugMode;
  document.getElementById('btnToggleSkeleton').classList.toggle('active', debugMode);
});
document.getElementById('btnAddTestCoins').addEventListener('click', () => {
  addCoins(5000);
  gameplay.trickText = '+۵۰۰۰ سکه تست اضافه شد 🪙';
  gameplay.trickTimer = 1.6;
});
document.getElementById('btnUnlockAllStages').addEventListener('click', () => {
  unlockAllLevels(LEVELS.map((l) => l.id));
  gameplay.trickText = 'همه مراحل باز شد ✓';
  gameplay.trickTimer = 1.6;
});
document.getElementById('btnLaunchSandbox').addEventListener('click', () => {
  debugPanelEl.classList.remove('open');
  startLevel(BONUS_SHOWCASE_LEVEL, false);
});
document.getElementById('btnResetTune').addEventListener('click', () => {
  if (baseConfigSnapshot) {
    Object.assign(TUNE, baseConfigSnapshot);
    syncTuneSliders();
  }
});
document.getElementById('btnResetSave').addEventListener('click', () => {
  resetSaveForNewPlayer();
  debugPanelEl.classList.remove('open');
  openMainMenu();
});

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
  finishSlowMoTimer = 0;
  gameplay.finished = false;
  spawnAt(gameplay.lastCheckpointX || currentLevelDef.spawnX, false);
  snapCameraImmediate();
}

function restartFullStage() {
  startLevel(currentLevelDef, false);
}

const SHOP_BOOSTERS = [
  { key: 'superFuel',    title: '⛽ بنزین سوپر اکتان',         desc: '۱۰٪ گشتاور و شتاب بیشتر روی سربالایی‌ها تا برد بعدی', cost: 80 },
  { key: 'proGrip',      title: '🛞 اسپری چسبندگی لاستیک',     desc: '۱۵٪ چسبندگی بهتر روی خاک و آسفالت تا برد بعدی',     cost: 90 },
  { key: 'wheelieBoost', title: '🔥 تقویت تک‌چرخ و سقف سرعت',  desc: '۱۰٪ قدرت تک‌چرخ بیشتر و ۵٪ سقف سرعت تا برد بعدی',   cost: 110 }
];

const TOUCH_MODES = [
  { id: 'auto',   label: 'خودکار (موبایل/لمسی)' },
  { id: 'always', label: 'همیشه نمایش داده شود' },
  { id: 'hidden', label: 'مخفی (فقط کیبورد)' }
];

function renderShop() {
  const save = getSave();
  document.getElementById('shopWalletInfo').textContent = `موجودی: ${save.coins} سکه | ${getWeekdayLabel()}`;
  const giftClaimed = save.dailyGiftDayIndex === save.weekdayIndex;
  const dailyEl = document.getElementById('shopDailyCard');
  dailyEl.innerHTML = `
    <div>
      <h4>🎁 هدیه روزانه ${getWeekdayLabel()}</h4>
      <p>هر روز با سر زدن به فروشگاه گاراژ، ۱۵۰ سکه رایگان دریافت کن!</p>
    </div>
    <button id="btnClaimDaily" class="primary-btn" type="button" ${giftClaimed ? 'disabled' : ''}>
      ${giftClaimed ? 'دریافت شد ✓' : 'دریافت +۱۵۰ 🪙'}
    </button>
  `;
  dailyEl.querySelector('#btnClaimDaily').addEventListener('click', () => {
    if (claimDailyShopGift(150)) renderShop();
  });

  const gridEl = document.getElementById('shopBoostersGrid');
  gridEl.innerHTML = '';
  for (const item of SHOP_BOOSTERS) {
    const owned = Boolean(save.shopBoosters?.[item.key]);
    const row = document.createElement('div');
    row.className = `shop-item-row ${owned ? 'active' : ''}`;
    row.innerHTML = `
      <div class="shop-item-info">
        <strong>${item.title}</strong>
        <span>${item.desc}</span>
      </div>
      <button class="primary-btn" type="button" ${(owned || save.coins < item.cost) ? 'disabled' : ''}>
        ${owned ? 'فعال ✓' : `${item.cost} 🪙`}
      </button>
    `;
    row.querySelector('button').addEventListener('click', () => {
      if (buyShopBooster(item.key, item.cost)) {
        applyPlayerLoadout(currentLevelDef);
        renderShop();
      }
    });
    gridEl.appendChild(row);
  }
}

function openShopModal() {
  paused = true;
  clearInputs();
  closeAllModals();
  updateHUDVisibility(false);
  renderShop();
  document.getElementById('shopModal').classList.add('open');
}

function renderSettings() {
  const save = getSave();
  const touchEl = document.getElementById('touchModeRow');
  touchEl.innerHTML = '';
  for (const tm of TOUCH_MODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pal-opt-btn ${save.touchControlsMode === tm.id ? 'active' : ''}`;
    btn.innerHTML = `<strong style="font-size:12px;">${tm.label}</strong>`;
    btn.addEventListener('click', () => {
      setTouchControlsMode(tm.id);
      renderSettings();
    });
    touchEl.appendChild(btn);
  }
}

function openSettingsModal() {
  paused = true;
  clearInputs();
  closeAllModals();
  updateHUDVisibility(false);
  renderSettings();
  document.getElementById('settingsModal').classList.add('open');
}

// Immediate press-in on pointerdown + crisp ~140ms depressed state before navigating
let menuPressLocked = false;
function bindMenuPressAction(btnId, action) {
  const el = document.getElementById(btnId);
  if (!el) return;
  el.addEventListener('pointerdown', () => {
    if (!menuPressLocked) el.classList.add('is-pressed');
  });
  const clearUncommittedPress = () => {
    if (!menuPressLocked) el.classList.remove('is-pressed');
  };
  el.addEventListener('pointercancel', clearUncommittedPress);
  el.addEventListener('pointerleave', clearUncommittedPress);
  el.addEventListener('click', () => {
    if (menuPressLocked) return;
    menuPressLocked = true;
    el.classList.add('is-pressed');
    window.setTimeout(() => {
      el.classList.remove('is-pressed');
      menuPressLocked = false;
      action();
    }, 140);
  });
}

// Navigation Listeners
bindMenuPressAction('btnMainGas', () => openStageMenu('standard'));
bindMenuPressAction('btnMainLife', () => openStageMenu('story'));
bindMenuPressAction('btnMainGarage', openGarageModal);
bindMenuPressAction('btnMainShop', openShopModal);
bindMenuPressAction('btnMainSettings', openSettingsModal);

document.getElementById('btnCloseShop').addEventListener('click', openMainMenu);
document.getElementById('btnShopToGarage').addEventListener('click', openGarageModal);
document.getElementById('btnCloseSettings').addEventListener('click', openMainMenu);
document.getElementById('btnSettingsReset').addEventListener('click', () => {
  resetSaveForNewPlayer();
  openMainMenu();
});

document.getElementById('btnHome').addEventListener('click', openMainMenu);
document.getElementById('btnGarage').addEventListener('click', openGarageModal);
document.getElementById('btnCheckpoint').addEventListener('click', restartFromCheckpoint);
document.getElementById('btnRestart').addEventListener('click', restartFullStage);
document.getElementById('btnCrashCp').addEventListener('click', restartFromCheckpoint);
document.getElementById('btnCrashRestart').addEventListener('click', restartFullStage);

document.getElementById('btnCloseMenu').addEventListener('click', () => {
  closeAllModals();
  updateHUDVisibility(true);
  setMenuPreviewMode(false);
  paused = false;
});
document.getElementById('btnBackHomeFromStages').addEventListener('click', openMainMenu);
document.getElementById('btnOpenGarageFromMenu').addEventListener('click', openGarageModal);
document.getElementById('btnBackToStages').addEventListener('click', () => openStageMenu(activeMenuTab));
document.getElementById('btnGarageHome').addEventListener('click', openMainMenu);
document.getElementById('btnTabGarageParts').addEventListener('click', () => setGarageSubTab('parts'));
document.getElementById('btnTabGarageClub').addEventListener('click', () => setGarageSubTab('pejman'));
document.getElementById('btnCloseGarage').addEventListener('click', () => {
  closeAllModals();
  applyPlayerLoadout(currentLevelDef);
  updateHUDVisibility(true);
  setMenuPreviewMode(false);
  paused = false;
});

document.querySelectorAll('.mode-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    activeMenuTab = tab.dataset.tab;
    document.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('active', t === tab));
    renderLevelGrid();
  });
});

// Multi-Touch Pointer Events
const pointerKeyMap = new Map();
const kbHeld = { gas: false, brake: false, leanBack: false, leanFwd: false };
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

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
  if (code === 'KeyD' || code === 'ArrowRight') kbHeld.gas = true;
  else if (code === 'KeyA' || code === 'ArrowLeft') kbHeld.brake = true;
  else if (code === 'KeyW' || code === 'ArrowUp') kbHeld.leanBack = true;
  else if (code === 'KeyS' || code === 'ArrowDown') kbHeld.leanFwd = true;
  else if (code === 'Space' && !e.repeat) input.hopJustPressed = true;
  else if (code === 'KeyR' && !e.repeat && !document.getElementById('mainMenuModal').classList.contains('open')) {
    if (riderState.crashed) restartFromCheckpoint();
    else restartFullStage();
  } else if (code === 'KeyB' && !e.repeat) {
    debugMode = !debugMode;
    document.getElementById('btnToggleSkeleton').classList.toggle('active', debugMode);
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
// MAIN GAME LOOP (240Hz Physics + Slow-Mo Finish + Risk/Reward HUD)
// =========================================================================
const speedEl = document.getElementById('speedVal');
const hudCoinsEl = document.getElementById('hudCoins');
const hudTimerEl = document.getElementById('hudTimer');
const objBadgeEl = document.getElementById('objBadge');
const pendingBadgeEl = document.getElementById('pendingBadge');
const statusBadgeEl = document.getElementById('statusBadge');
const crashBannerEl = document.getElementById('crashBanner');
const crashReasonTitleEl = document.getElementById('crashReasonTitle');
const crashBurnTextEl = document.getElementById('crashBurnText');
const btnHopEl = document.getElementById('btnHop');
const hopFillEl = document.getElementById('hopFill');
const hopRingRectEl = document.getElementById('hopRingRect');

function updateHUD() {
  const inModal = document.querySelector('.modal-backdrop.open, .main-menu-backdrop.open');
  if (inModal) return;

  const speedKmh = Math.round(Math.hypot(bike.vx, bike.vy) * 3.6);
  speedEl.textContent = String(speedKmh);
  hudCoinsEl.textContent = String(
    getSave().coins + gameplay.coinsCollected + stuntState.bankedWheelieCoins + stuntState.bankedTrickCoins
  );
  hudTimerEl.textContent = `${gameplay.elapsedTime.toFixed(1)}s`;

  const obj = currentLevelDef.objective;
  if (obj.type === 'friday_combo') {
    const tStr = `${gameplay.elapsedTime.toFixed(1)}/${obj.maxTimeSec}ث`;
    const stDone = gameplay.wheelieTime >= obj.minWheelieSec || gameplay.flipCount >= obj.minFlips;
    objBadgeEl.textContent = `${tStr} · ${stDone ? 'شرط حرکت ✓' : `تک‌چرخ ${gameplay.wheelieTime.toFixed(1)}/${obj.minWheelieSec}ث`}`;
  } else if (obj.type === 'race' && currentRuntime?.ghost) {
    const ahead = bike.cx >= currentRuntime.ghost.x;
    objBadgeEl.textContent = ahead ? `جلوتر از ${currentRuntime.ghost.name} ✓` : `عقب‌تر از ${currentRuntime.ghost.name}`;
  } else if (obj.type === 'wheelieTime') {
    objBadgeEl.textContent = `تک‌چرخ: ${Math.min(gameplay.wheelieTime, obj.target).toFixed(1)} / ${obj.target}s`;
  } else if (obj.type === 'flips') {
    objBadgeEl.textContent = `پشتک: ${gameplay.flipCount} / ${obj.target}`;
  } else {
    const pct = Math.max(0, Math.min(100, Math.round(((bike.cx - currentLevelDef.spawnX) / Math.max(1, currentLevelDef.finishX - currentLevelDef.spawnX)) * 100)));
    objBadgeEl.textContent = `پیشرفت: ${pct}%`;
  }

  // Risk & Reward Pending Pill
  if (stuntState.pendingCoins > 0 && !riderState.crashed) {
    pendingBadgeEl.style.display = 'inline-flex';
    pendingBadgeEl.textContent = `⏳ معلق: +${stuntState.pendingCoins} 🪙 (${stuntState.pendingLabel || 'حرکت نمایشی'}) — سالم فرود بیا!`;
  } else {
    pendingBadgeEl.style.display = 'none';
  }

  // Status / Burned / Banked / Trick Pill
  const pitchDeg = Math.round(bike.relPitchDeg);
  const isWheelie = rearWheel.grounded && !frontWheel.grounded && pitchDeg > 14 && pitchDeg < 92 && !riderState.crashed;
  const isStoppie = frontWheel.grounded && !rearWheel.grounded && pitchDeg < -14 && pitchDeg > -92 && !riderState.crashed;

  if (finishSlowMoTimer > 0) {
    statusBadgeEl.style.display = 'inline-flex';
    statusBadgeEl.className = 'pill';
    statusBadgeEl.textContent = '🏁 پایان! ایول پژمان 🎉';
  } else if (stuntState.burnedTimer > 0 && stuntState.burnedCoins > 0) {
    statusBadgeEl.style.display = 'inline-flex';
    statusBadgeEl.className = 'pill burned';
    statusBadgeEl.textContent = `💥 ${stuntState.burnedCoins} سکه معلق به خاطر زمین خوردن سوخت!`;
  } else if (stuntState.bankedToastTimer > 0 && stuntState.bankedToast) {
    statusBadgeEl.style.display = 'inline-flex';
    statusBadgeEl.className = 'pill';
    statusBadgeEl.textContent = stuntState.bankedToast;
  } else if (gameplay.trickTimer > 0 && gameplay.trickText) {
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

  // Hop cooldown indicator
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
    crashBurnTextEl.textContent = stuntState.burnedTimer > 0 && stuntState.burnedCoins > 0
      ? `💥 ${stuntState.burnedCoins} سکه معلق سوخت! از چک‌پوینت ادامه میدی یا از اول؟`
      : 'از آخرین چک‌پوینت ادامه میدی یا از اول مرحله؟';
    crashBannerEl.classList.add('show');
  } else {
    crashBannerEl.classList.remove('show');
  }
}

let lastTimeMs = performance.now();
let accumSec = 0;

function gameLoop(nowMs) {
  const rawDt = Math.min(0.05, Math.max(0, (nowMs - lastTimeMs) / 1000));
  lastTimeMs = nowMs;

  if (finishSlowMoTimer > 0) {
    // Celebratory slow-motion finish animation before opening Result Modal
    finishSlowMoTimer -= rawDt;
    accumSec += rawDt * 0.25;
    while (accumSec >= FIXED_DT) {
      stepPhysicsFrame(FIXED_DT);
      stepStuntsPhysics(FIXED_DT, currentRuntime);
      accumSec -= FIXED_DT;
    }
    stepStuntVisuals(rawDt);
    if (finishSlowMoTimer <= 0 && !resultHandled) {
      handleStageFinished();
    }
  } else if (!paused) {
    accumSec += rawDt;
    while (accumSec >= FIXED_DT) {
      stepPhysicsFrame(FIXED_DT);
      stepStuntsPhysics(FIXED_DT, currentRuntime);
      accumSec -= FIXED_DT;
    }
    stepStuntVisuals(rawDt);
    if (gameplay.finished && !resultHandled && finishSlowMoTimer <= 0) {
      finishSlowMoTimer = 0.95;
      clearInputs();
    }
  } else {
    stepStuntVisuals(rawDt);
  }

  updateHUD();
  renderFrame(rawDt, nowMs, debugMode);
  if (mmModalEl.classList.contains('open')) {
    drawMenuBikeShowcase(mmBikeCanvasEl);
  }
  if (garageModalEl.classList.contains('open') && garagePreviewCfg) {
    drawMenuBikeShowcase(garageBikeCanvasEl, garagePreviewCfg, { floorFrac: 0.96, widthFactor: 0.90, heightDenom: 255 });
  }
  requestAnimationFrame(gameLoop);
}

// Boot directly into Live Main Menu showcasing Pejman & his active bike!
openMainMenu();
requestAnimationFrame(gameLoop);
