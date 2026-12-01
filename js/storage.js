const STORAGE_KEY = 'pejman_tak_charkh_save_v1';

export const UPGRADE_COSTS = [120, 240, 420, 680, 1000];
export const PEJMAN_PHASE_COSTS = { 2: 350, 3: 750, 4: 1400 };

function createDefaultSave() {
  return {
    coins: 250,
    selectedBike: 'cg125',
    unlockedBikes: ['cg125'],
    upgrades: {
      cg125:  { engine: 0, suspension: 0, tires: 0, chassis: 0 },
      wego:   { engine: 0, suspension: 0, tires: 0, chassis: 0 },
      apache: { engine: 0, suspension: 0, tires: 0, chassis: 0 },
      mx450:  { engine: 0, suspension: 0, tires: 0, chassis: 0 }
    },
    pejmanPhase: 1,
    levelProgress: {}
  };
}

let state = loadFromDisk();

function loadFromDisk() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      levelProgress: { ...(parsed.levelProgress || {}) }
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
  return state;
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
  if (!state.upgrades[bikeId]) {
    state.upgrades[bikeId] = { engine: 0, suspension: 0, tires: 0, chassis: 0 };
  }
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

export function recordLevelCompletion(levelId, stars, timeSec) {
  const prev = state.levelProgress[levelId];
  state.levelProgress[levelId] = {
    completed: true,
    stars: prev ? Math.max(prev.stars, stars) : stars,
    bestTime: prev ? Math.min(prev.bestTime, timeSec) : timeSec
  };
  saveState();
}
