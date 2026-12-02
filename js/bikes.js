const DEG2RAD = Math.PI / 180;

export const BIKE_ORDER = ['cg125', 'wego', 'apache', 'mx450'];

// Future motorcycles (XL 125, Pulsar NS, Trial, Benelli, etc.) can register directly via registerBikePreset()
// Future scooters can reuse createScooterChassisBlueprint() so ergonomics & step-through proportions stay consistent.
export function getBikePreset(bikeId) {
  return BIKE_PRESETS[bikeId] || BIKE_PRESETS.cg125;
}

export function registerBikePreset(preset) {
  if (!preset || !preset.id) return;
  BIKE_PRESETS[preset.id] = preset;
  if (!BIKE_ORDER.includes(preset.id)) BIKE_ORDER.push(preset.id);
}

/**
 * Reference-calibrated step-through scooter chassis template (modeled on TVS Wego 110 profile).
 * Future scooter presets should merge this blueprint (`...createScooterChassisBlueprint()`)
 * and customize stats or `chassisPalette` overrides cleanly.
 */
export function createScooterChassisBlueprint(overrides = {}) {
  const baseAnchors = {
    headTube:      { x: 94,  y: -86 },
    swingarmPivot: { x: -56, y: 44 },
    shockTop:      { x: -126, y: -16 },
    linkageLower:  { x: -56, y: 58 },
    handlebars:    { x: 70,  y: -120 },
    seat:          { x: -82, y: -58 },
    footpegs:      { x: 40,  y: 50 }
  };
  return {
    skin: 'wego',
    chassisStyle: 'scooter',
    chassisPalette: {
      bodyLight: '#f8fafc',
      bodyShade: '#cbd5e1',
      innerShield: '#334155',
      seatDark: '#1e293b',
      stripePrimary: '#dc2626',
      stripeAccent: '#334155',
      ...(overrides.chassisPalette || {})
    },
    treadStyle: 'scooter',
    rakeDeg: 22,
    wheelRadiusM: 0.216,
    frontWheelMass: 0.088,
    rearWheelMass: 0.132,
    frontWeightShare: 0.45,
    com: { x: -4, y: 44 },
    gyrationDesign: 84,
    torsoLeanDeg: 6,
    anchors: { ...baseAnchors, ...(overrides.anchors || {}) },
    hull: overrides.hull || [
      { x: -188, y: -42 },
      { x: -158, y: -74 },
      { x: 78,   y: -128 },
      { x: 112,  y: -110 },
      { x: 146,  y: -42 },
      { x: 108,  y: 46 },
      { x: 52,   y: 66 },
      { x: -56,  y: 66 },
      { x: -108, y: 42 }
    ],
    fork: {
      bumpStopY: 54, lowerLegLen: 88, restSag: 0.28,
      stanchionTop: -24, stanchionBot: 86, stanchionW: 13, sliderW: 18,
      ...(overrides.fork || {})
    },
    rear: {
      type: 'direct',
      minAngleDeg: -15, maxAngleDeg: 3, restSagRatio: 0.30,
      armLen: 102, mountDist: 88,
      ...(overrides.rear || {})
    }
  };
}

export const UPGRADE_META = [
  { key: 'engine',     label: 'انجین (شتاب و سرعت)',     desc: 'افزایش گشتاور سربالایی، سقف سرعت و کمک به بلندشدن تک‌چرخ' },
  { key: 'suspension', label: 'کمک‌فنر (نرمی و بازیابی)', desc: 'کورس کمک بیشتر و ریکاوری سریع‌تر پرش' },
  { key: 'tires',      label: 'لاستیک (چسبندگی)',        desc: 'افزایش چسبندگی روی خاک و شیب‌های تند' },
  { key: 'chassis',    label: 'شاسی (وزن و تعادل)',      desc: 'کاهش وزن، ترمز قوی‌تر، کنترل هوا و تک‌چرخ روان‌تر' }
];

// Each preset defines Base (Level 0) and Max (Level 5) physics bounds
// so upgrades feel rewarding without ever breaking the 240Hz solver!
export const BIKE_PRESETS = {
  cg125: {
    id: 'cg125',
    name: 'هوندا CG 125',
    subtitle: 'موتور کلاسیک و سبک شروع بازی',
    price: 0,
    skin: 'cg125',
    treadStyle: 'street',
    rakeDeg: 26,
    wheelRadiusM: 0.296,
    frontWheelMass: 0.095,
    rearWheelMass: 0.115,
    frontWeightShare: 0.47,
    com: { x: -4, y: 38 },
    gyrationDesign: 84,
    torsoLeanDeg: 11,
    wheelieLiftForce: 1.18,
    wheelieHoldForce: 1.02,
    wheelieMaxUpOmega: 2.35,
    wheelieSaveForce: 1.65,
    stoppieGain: 0.72,
    base: {
      mass: 0.92,
      driveForce: 13.4,
      topSpeedKmh: 45,
      lowEndRatio: 0.54,
      engineBraking: 3.4,
      brakeScale: 0.86,
      tireFriction: 1.88,
      forkTravel: 34,
      suspensionHz: 3.05,
      reboundDamping: 0.74,
      recoveryScale: 1.0,
      airPitchMax: 6.3,
      hopImpulse: 3.35
    },
    max: {
      mass: 0.84,
      driveForce: 16.4,
      topSpeedKmh: 54,
      lowEndRatio: 0.62,
      engineBraking: 3.8,
      brakeScale: 1.12,
      tireFriction: 2.22,
      forkTravel: 44,
      suspensionHz: 2.65,
      reboundDamping: 0.66,
      recoveryScale: 0.78,
      airPitchMax: 7.2,
      hopImpulse: 3.95
    },
    anchors: {
      headTube:      { x: 102, y: -62 },
      swingarmPivot: { x: -44, y: 39 },
      shockTop:      { x: -120, y: -26 },
      linkageLower:  { x: -44, y: 55 },
      handlebars:    { x: 84,  y: -102 },
      seat:          { x: -64, y: -42 },
      footpegs:      { x: -12, y: 66 }
    },
    hull: [
      { x: -158, y: -46 }, { x: -44, y: -50 }, { x: 88, y: -104 }, { x: 120, y: -62 },
      { x: 88, y: 46 },    { x: 52,  y: 78 },  { x: -50, y: 78 },  { x: -96, y: 30 }
    ],
    fork: {
      bumpStopY: 30, lowerLegLen: 86, restSag: 0.28,
      stanchionTop: -34, stanchionBot: 94, stanchionW: 14, sliderW: 20
    },
    rear: {
      type: 'direct',
      minAngleDeg: -19, maxAngleDeg: 3, restSagRatio: 0.30,
      armLen: 118, mountDist: 102
    }
  },

  wego: {
    id: 'wego',
    name: 'اسکوتر ویگو ۱۲۵',
    subtitle: 'چابک و مرکز جرم پایین مخصوص موانع شهری',
    price: 450,
    ...createScooterChassisBlueprint(),
    wheelieLiftForce: 0.94,
    wheelieHoldForce: 0.88,
    wheelieMaxUpOmega: 2.05,
    wheelieSaveForce: 1.60,
    stoppieGain: 0.65,
    base: {
      mass: 0.94,
      driveForce: 12.2,
      topSpeedKmh: 43,
      lowEndRatio: 0.50,
      engineBraking: 2.3,
      brakeScale: 0.94,
      tireFriction: 1.82,
      forkTravel: 24,
      suspensionHz: 3.65,
      reboundDamping: 0.80,
      recoveryScale: 1.0,
      airPitchMax: 6.0,
      hopImpulse: 2.75
    },
    max: {
      mass: 0.86,
      driveForce: 15.2,
      topSpeedKmh: 52,
      lowEndRatio: 0.58,
      engineBraking: 2.8,
      brakeScale: 1.18,
      tireFriction: 2.15,
      forkTravel: 32,
      suspensionHz: 3.10,
      reboundDamping: 0.70,
      recoveryScale: 0.78,
      airPitchMax: 6.9,
      hopImpulse: 3.35
    }
  },

  apache: {
    id: 'apache',
    name: 'آپاچی RTR 200',
    subtitle: 'شتاب‌گیر خیابانی با ترمز دیسکی و استاپی قوی',
    price: 950,
    skin: 'apache',
    treadStyle: 'sport',
    rakeDeg: 25,
    wheelRadiusM: 0.292,
    frontWheelMass: 0.11,
    rearWheelMass: 0.13,
    frontWeightShare: 0.53,
    com: { x: 10, y: 38 },
    gyrationDesign: 88,
    torsoLeanDeg: 23,
    wheelieLiftForce: 1.22,
    wheelieHoldForce: 1.05,
    wheelieMaxUpOmega: 2.40,
    wheelieSaveForce: 1.75,
    stoppieGain: 1.25,
    base: {
      mass: 1.06,
      driveForce: 16.4,
      topSpeedKmh: 56,
      lowEndRatio: 0.62,
      engineBraking: 3.9,
      brakeScale: 1.26,
      tireFriction: 2.06,
      forkTravel: 36,
      suspensionHz: 3.20,
      reboundDamping: 0.76,
      recoveryScale: 1.0,
      airPitchMax: 6.6,
      hopImpulse: 3.6
    },
    max: {
      mass: 0.96,
      driveForce: 19.6,
      topSpeedKmh: 66,
      lowEndRatio: 0.68,
      engineBraking: 4.3,
      brakeScale: 1.50,
      tireFriction: 2.38,
      forkTravel: 46,
      suspensionHz: 2.75,
      reboundDamping: 0.68,
      recoveryScale: 0.76,
      airPitchMax: 7.5,
      hopImpulse: 4.2
    },
    anchors: {
      headTube:      { x: 106, y: -56 },
      swingarmPivot: { x: -46, y: 44.6 },
      shockTop:      { x: -116, y: -22 },
      linkageLower:  { x: -46, y: 60 },
      handlebars:    { x: 94,  y: -88 },
      seat:          { x: -66, y: -46 },
      footpegs:      { x: -34, y: 66 }
    },
    hull: [
      { x: -158, y: -58 }, { x: -50, y: -54 }, { x: 96, y: -92 }, { x: 128, y: -54 },
      { x: 94, y: 52 },    { x: 56,  y: 84 },  { x: -52, y: 84 }, { x: -102, y: 32 }
    ],
    fork: {
      bumpStopY: 30, lowerLegLen: 84, restSag: 0.28,
      stanchionTop: -34, stanchionBot: 94, stanchionW: 16, sliderW: 22
    },
    rear: {
      type: 'direct',
      minAngleDeg: -19, maxAngleDeg: 3, restSagRatio: 0.30,
      armLen: 122, mountDist: 106
    }
  },

  mx450: {
    id: 'mx450',
    name: 'کراس حرفه‌ای MX 450',
    subtitle: 'تعلیق لینکِیج ۲۸ سانتی، سلطان پرش و دست‌انداز',
    price: 1800,
    skin: 'mx450',
    treadStyle: 'knobby',
    rakeDeg: 27,
    wheelRadiusM: 0.34,
    frontWheelMass: 0.11,
    rearWheelMass: 0.13,
    frontWeightShare: 0.48,
    com: { x: -4, y: 34 },
    gyrationDesign: 88,
    torsoLeanDeg: 15,
    wheelieLiftForce: 1.32,
    wheelieHoldForce: 1.12,
    wheelieMaxUpOmega: 2.70,
    wheelieSaveForce: 1.80,
    stoppieGain: 0.95,
    base: {
      mass: 1.00,
      driveForce: 16.0,
      topSpeedKmh: 53,
      lowEndRatio: 0.58,
      engineBraking: 3.6,
      brakeScale: 1.04,
      tireFriction: 2.15,
      forkTravel: 70,
      suspensionHz: 2.20,
      reboundDamping: 0.68,
      recoveryScale: 1.0,
      airPitchMax: 6.8,
      hopImpulse: 4.5
    },
    max: {
      mass: 0.91,
      driveForce: 19.5,
      topSpeedKmh: 63,
      lowEndRatio: 0.66,
      engineBraking: 4.1,
      brakeScale: 1.30,
      tireFriction: 2.48,
      forkTravel: 78,
      suspensionHz: 1.95,
      reboundDamping: 0.60,
      recoveryScale: 0.74,
      airPitchMax: 7.7,
      hopImpulse: 5.1
    },
    anchors: {
      headTube:      { x: 118, y: -74 },
      swingarmPivot: { x: -48, y: 52 },
      shockTop:      { x: -34, y: -26 },
      linkageLower:  { x: -54, y: 78 },
      handlebars:    { x: 96,  y: -112 },
      seat:          { x: -66, y: -56 },
      footpegs:      { x: -24, y: 74 }
    },
    hull: [
      { x: -164, y: -64 }, { x: -58, y: -66 }, { x: 102, y: -116 }, { x: 134, y: -76 },
      { x: 102, y: 48 },   { x: 64,  y: 88 },  { x: -56, y: 88 },   { x: -102, y: 34 }
    ],
    fork: {
      bumpStopY: 36, lowerLegLen: 105, restSag: 0.32,
      stanchionTop: -40, stanchionBot: 120, stanchionW: 18, sliderW: 24
    },
    rear: {
      type: 'linkage',
      minAngleDeg: -26, maxAngleDeg: 3, restSagRatio: 0.33,
      armLen: 148, dPull: 52, yPullOff: 10.5,
      r1: 25.5, lDog: 44, r2: 29, bellOffset: 48 * DEG2RAD
    }
  }
};
