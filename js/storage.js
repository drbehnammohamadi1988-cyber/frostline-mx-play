import { BIKE_ORDER } from './bikes.js?v=20261202l';

const STORAGE_KEY = 'pejman_tak_charkh_save_v2';
const LEGACY_KEY = 'pejman_tak_charkh_save_v1';

export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه!'];
export const UPGRADE_COSTS = [90, 180, 320, 520, 800];
export const PEJMAN_PHASE_COSTS = { 2: 320, 3: 680, 4: 1250 };
export const MENU_PALETTES = ['cinema', 'psycho', 'turquoise'];

function ensureUpgradeMap(existing = {}) {
  const out = {};
  for (const bId of BIKE_ORDER) {
    const cur = existing[bId] || {};
    out[bId] = {
      engine: cur.engine || 0,
      suspension: cur.suspension || 0,
      tires: cur.tires || 0,
      chassis: cur.chassis || 0
    };
  }
  return out;
}

function createDefaultSave() {
  return {
    coins: 80,
    selectedBike: 'cg125',
    unlockedBikes: ['cg125'],
    upgrades: ensureUpgradeMap(),
    pejmanPhase: 1,
    weekdayIndex: 0,
    unlockedLevels: ['stage_1', 'story_1'],
    levelProgress: {},
    menuPalette: 'cinema',
    touchControlsMode: 'auto',
    shopBoosters: { superFuel: false, proGrip: false, wheelieBoost: false },
    dailyGiftDayIndex: -1
  };
}

let state = loadFromDisk();

function loadFromDisk() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    const def = createDefaultSave();
    const unlockedSet = new Set(Array.isArray(parsed.unlockedLevels) ? parsed.unlockedLevels : def.unlockedLevels);
    unlockedSet.add('stage_1');
    unlockedSet.add('story_1');
    return {
      ...def,
      ...parsed,
      unlockedBikes: Array.isArray(parsed.unlockedBikes) && parsed.unlockedBikes.length > 0
        ? Array.from(new Set(['cg125', ...parsed.unlockedBikes]))
        : def.unlockedBikes,
      upgrades: ensureUpgradeMap(parsed.upgrades),
      pejmanPhase: Math.min(4, Math.max(1, Number(parsed.pejmanPhase) || 1)),
      weekdayIndex: ((Number(parsed.weekdayIndex) || 0) % WEEKDAYS.length + WEEKDAYS.length) % WEEKDAYS.length,
      unlockedLevels: Array.from(unlockedSet),
      levelProgress: { ...(parsed.levelProgress || {}) },
      menuPalette: MENU_PALETTES.includes(parsed.menuPalette) ? parsed.menuPalette : 'cinema',
      touchControlsMode: ['auto', 'always', 'hidden'].includes(parsed.touchControlsMode) ? parsed.touchControlsMode : 'auto',
      shopBoosters: { ...def.shopBoosters, ...(parsed.shopBoosters || {}) },
      dailyGiftDayIndex: Number.isInteger(parsed.dailyGiftDayIndex) ? parsed.dailyGiftDayIndex : -1
    };
  } catch {
    return createDefaultSave();
  }
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted WebViews
  }
}

export function getSave() {
  state.upgrades = ensureUpgradeMap(state.upgrades);
  return state;
}

export function getWeekdayLabel() {
  return WEEKDAYS[state.weekdayIndex % WEEKDAYS.length];
}

export function advanceWeekday(steps = 1) {
  state.weekdayIndex = (state.weekdayIndex + steps) % WEEKDAYS.length;
  saveState();
  return getWeekdayLabel();
}

export function addCoins(amount) {
  state.coins = Math.max(0, Math.round(state.coins + amount));
  saveState();
}

export function selectBike(bikeId) {
  if (!state.unlockedBikes.includes(bikeId)) return false;
  state.selectedBike = bikeId;
  saveState();
  return true;
}

export function buyBike(bikeId, price) {
  if (state.unlockedBikes.includes(bikeId)) return true;
  if (state.coins < price) return false;
  state.coins -= price;
  state.unlockedBikes.push(bikeId);
  state.selectedBike = bikeId;
  saveState();
  return true;
}

export function upgradeBikePart(bikeId, partKey) {
  if (!state.unlockedBikes.includes(bikeId)) return false;
  state.upgrades = ensureUpgradeMap(state.upgrades);
  const curLvl = state.upgrades[bikeId][partKey] || 0;
  if (curLvl >= 5) return false;
  const cost = UPGRADE_COSTS[curLvl];
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.upgrades[bikeId][partKey] = curLvl + 1;
  saveState();
  return true;
}

export function upgradePejmanFitness() {
  const nextPhase = state.pejmanPhase + 1;
  if (nextPhase > 4) return false;
  const cost = PEJMAN_PHASE_COSTS[nextPhase];
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.pejmanPhase = nextPhase;
  saveState();
  return true;
}

export function isLevelUnlocked(levelId) {
  return state.unlockedLevels.includes(levelId);
}

export function unlockLevel(levelId) {
  if (levelId && !state.unlockedLevels.includes(levelId)) {
    state.unlockedLevels.push(levelId);
    saveState();
  }
}

export function unlockAllLevels(allIds) {
  state.unlockedLevels = Array.from(new Set([...state.unlockedLevels, ...allIds]));
  saveState();
}

export function recordLevelCompletion(levelId, stars, timeSec, earnedCoins = 0, nextUnlockId = null) {
  const prev = state.levelProgress[levelId];
  state.levelProgress[levelId] = {
    completed: true,
    stars: prev ? Math.max(prev.stars, stars) : stars,
    bestTime: prev ? Math.min(prev.bestTime, timeSec) : timeSec
  };
  if (earnedCoins > 0) {
    state.coins = Math.max(0, Math.round(state.coins + earnedCoins));
  }
  if (nextUnlockId && !state.unlockedLevels.includes(nextUnlockId)) {
    state.unlockedLevels.push(nextUnlockId);
  }
  state.weekdayIndex = (state.weekdayIndex + 1) % WEEKDAYS.length;
  saveState();
}

export function setMenuPalette(paletteId) {
  state.menuPalette = MENU_PALETTES.includes(paletteId) ? paletteId : 'cinema';
  saveState();
}

export function setTouchControlsMode(mode) {
  state.touchControlsMode = ['auto', 'always', 'hidden'].includes(mode) ? mode : 'auto';
  saveState();
}

export function buyShopBooster(key, cost) {
  if (!state.shopBoosters || !(key in state.shopBoosters)) return false;
  if (state.shopBoosters[key]) return false;
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.shopBoosters[key] = true;
  saveState();
  return true;
}

export function consumeActiveShopBoosters() {
  if (!state.shopBoosters) return;
  let changed = false;
  for (const k of Object.keys(state.shopBoosters)) {
    if (state.shopBoosters[k]) {
      state.shopBoosters[k] = false;
      changed = true;
    }
  }
  if (changed) saveState();
}

export function claimDailyShopGift(amount = 150) {
  if (state.dailyGiftDayIndex === state.weekdayIndex) return false;
  state.dailyGiftDayIndex = state.weekdayIndex;
  state.coins = Math.max(0, Math.round(state.coins + amount));
  saveState();
  return true;
}

export function resetSaveForNewPlayer() {
  state = createDefaultSave();
  saveState();
  return state;
}
