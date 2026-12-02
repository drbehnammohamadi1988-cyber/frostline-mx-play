import { BIKE_PRESETS } from './bikes.js?v=20261202l';

export const PEJMAN_PHASES = {
  1: {
    id: 1,
    title: 'فاز ۱: پژمان فابریک (تپل)',
    desc: 'سیبیل پرپشت، پیراهن چارخونه و کلاه باباکرمی! وزنش باعث میشه کمک عقب بیشتر بخوابه، سقف سرعت موتور ۱۰٪ کمتر و تک‌چرخ زدن حدود ۲۰٪ سخت‌تر بشه.',
    chassisMassMult: 1.13,
    comOffsetDesignX: -6,
    hopAndAirMult: 0.90,
    topSpeedMult: 0.90,
    wheelieForceMult: 0.85,
    wheelieRateMult: 0.64,
    posturalSupport: 0.75,
    seatStiffness: 350,
    seatDamping: 16,
    seatSagY: 9,
    muscleScale: 0.80,
    bellyBulge: 27,
    torsoBack: 22,
    pelvisScale: 1.24,
    thighScale: 1.22,
    shinScale: 1.12,
    armScale: 1.18,
    cheekBulge: 4.5,
    outfit: 'plaid_babakarmi',
    comic: []
  },
  2: {
    id: 2,
    title: 'فاز ۲: شروع باشگاه',
    desc: 'پژمان کباب کوبیده رو کنار گذاشته و با گرمکن ورزشی شروع به دویدن و دمبل زدن با چرخ سی‌جی کرده!',
    chassisMassMult: 1.06,
    comOffsetDesignX: -2,
    hopAndAirMult: 0.96,
    topSpeedMult: 1.00,
    wheelieForceMult: 1.06,
    wheelieRateMult: 0.98,
    posturalSupport: 0.81,
    seatStiffness: 420,
    seatDamping: 18,
    seatSagY: 4,
    muscleScale: 0.92,
    bellyBulge: 14,
    torsoBack: 20,
    pelvisScale: 1.11,
    thighScale: 1.10,
    shinScale: 1.05,
    armScale: 1.08,
    cheekBulge: 2.0,
    outfit: 'tracksuit_gym',
    comic: [
      { artId: 'scale_shock', speaker: 'پژمان (به خودش اومدن)', text: 'ای وای! با این وزن کمک‌فنر عقب سی‌جی مرخص شد! دیگه وقت باشگاه و لاغریه!', imageSrc: null },
      { artId: 'kababi_run', speaker: 'دویدن از جلوی کبابی حاج ناصر', text: 'از جلوی کبابی حاج ناصر عین برق رد شدم و به بوی کوبیده لبیک نگفتم!', imageSrc: null },
      { artId: 'cg_wheel_dumbbell', speaker: 'باشگاه محله', text: 'با چرخ جلو سی‌جی ۱۲۵ دمبل زدم! ۷٪ کاهش وزن و شتاب بیشتر آماده است.', imageSrc: null }
    ]
  },
  3: {
    id: 3,
    title: 'فاز ۳: روی فرم (موتورباز)',
    desc: 'کاپشن چرم، کلاه ایمنی نیمه و سبیل بیرون‌زده! وزن کاملاً استاندارد و آماده مسابقات سنگین.',
    chassisMassMult: 1.00,
    comOffsetDesignX: 0,
    hopAndAirMult: 1.00,
    topSpeedMult: 1.03,
    wheelieForceMult: 1.16,
    wheelieRateMult: 1.10,
    posturalSupport: 0.85,
    seatStiffness: 490,
    seatDamping: 20,
    seatSagY: 0,
    muscleScale: 1.05,
    bellyBulge: 3,
    torsoBack: 20,
    pelvisScale: 1.00,
    thighScale: 1.00,
    shinScale: 1.00,
    armScale: 1.00,
    cheekBulge: 0,
    outfit: 'leather_openface',
    comic: [
      { artId: 'treadmill_fit', speaker: 'تردمیل سرعت', text: 'کوبیده‌خور سابق حالا روزی نیم‌ساعت رو تردمیل می‌تازه!', imageSrc: null },
      { artId: 'leather_jacket', speaker: 'تیپ جدید موتورباز', text: 'کاپشن چرم و کاسکت نیمه ردیف شد؛ سبیل اصیل هم سر جاشه!', imageSrc: null },
      { artId: 'akbar_mirror', speaker: 'کل‌کل با اکبر آپاچی', text: 'اکبر آپاچی میگه جمعه تو پیست خاکی می‌بینمت! وزن کاملاً استاندارد شد.', imageSrc: null }
    ]
  },
  4: {
    id: 4,
    title: 'فاز ۴: سلطان تک‌چرخ',
    desc: 'کت‌وشلوار مشکی، عینک دودی و سبیل افسانه‌ای سلطان تک‌چرخ! نهایت قدرت تک‌چرخ، تعادل و سقف سرعت.',
    chassisMassMult: 0.94,
    comOffsetDesignX: 3,
    hopAndAirMult: 1.08,
    topSpeedMult: 1.06,
    wheelieForceMult: 1.26,
    wheelieRateMult: 1.22,
    posturalSupport: 0.90,
    seatStiffness: 560,
    seatDamping: 22,
    seatSagY: -3,
    muscleScale: 1.22,
    bellyBulge: -2,
    torsoBack: 22,
    pelvisScale: 0.94,
    thighScale: 0.95,
    shinScale: 0.98,
    armScale: 1.03,
    cheekBulge: 0,
    outfit: 'pro_mx_king',
    comic: [
      { artId: 'heavy_warmup', speaker: 'باشگاه قهرمانی', text: 'دیگه وزنه‌های باشگاه برای عضلات پژمان سبک شدن... وقت چالش نهاییه!', imageSrc: null },
      { artId: 'double_cg_barbell', speaker: 'رکورد افسانه‌ای!', text: 'پژمان دوتا هوندا سی‌جی ۱۲۵ کامل رو بسته به دو سر میله و داره باهاشون هالتر می‌زنه!!', imageSrc: null },
      { artId: 'podium_king', speaker: 'سلطان تک‌چرخ', text: 'حداکثر چابکی و کنترل پرش با نشان طلایی کلاه باباکرمی روی کاسکت حرفه‌ای!', imageSrc: null }
    ]
  }
};

const lerp = (a, b, t) => a + (b - a) * t;

export function computeEffectiveBikeConfig(bikeId, upgrades, pejmanPhaseId, boosters = {}) {
  const preset = BIKE_PRESETS[bikeId] || BIKE_PRESETS.cg125;
  const phase = PEJMAN_PHASES[pejmanPhaseId] || PEJMAN_PHASES[1];
  const u = upgrades || { engine: 0, suspension: 0, tires: 0, chassis: 0 };
  const b = boosters || {};

  const tEng  = (u.engine || 0) / 5;
  const tSusp = (u.suspension || 0) / 5;
  const tTire = (u.tires || 0) / 5;
  const tChas = (u.chassis || 0) / 5;

  const baseMass = lerp(preset.base.mass, preset.max.mass, tChas);
  const finalMass = baseMass * phase.chassisMassMult;

  const topSpeedMult = (phase.topSpeedMult ?? 1.0) * (b.wheelieBoost ? 1.05 : 1.0);
  const bikeWheelieForceMult = 1.0 + 0.07 * tEng + 0.05 * tChas;
  const bikeWheelieRateMult = 1.0 + 0.05 * tEng + 0.05 * tChas;
  const boosterWheelieMult = b.wheelieBoost ? 1.10 : 1.0;
  const wheelieForceMult = (phase.wheelieForceMult ?? 1.0) * bikeWheelieForceMult * boosterWheelieMult;
  const wheelieRateMult = (phase.wheelieRateMult ?? 1.0) * bikeWheelieRateMult * (b.wheelieBoost ? 1.06 : 1.0);
  const driveMult = b.superFuel ? 1.10 : 1.0;
  const tireMult = b.proGrip ? 1.15 : 1.0;

  return {
    id: preset.id,
    name: preset.name,
    skin: preset.skin,
    chassisStyle: preset.chassisStyle || null,
    chassisPalette: preset.chassisPalette || null,
    treadStyle: preset.treadStyle,
    upgrades: { engine: u.engine || 0, suspension: u.suspension || 0, tires: u.tires || 0, chassis: u.chassis || 0 },
    pejmanPhase: phase,

    mass: finalMass,
    gyrationDesign: preset.gyrationDesign,
    com: {
      x: preset.com.x + phase.comOffsetDesignX,
      y: preset.com.y
    },
    rakeDeg: preset.rakeDeg,
    wheelRadiusM: preset.wheelRadiusM,
    frontWheelMass: preset.frontWheelMass,
    rearWheelMass: preset.rearWheelMass,
    frontWeightShare: preset.frontWeightShare,
    torsoLeanDeg: preset.torsoLeanDeg,

    driveForce: lerp(preset.base.driveForce, preset.max.driveForce, tEng) * driveMult,
    topSpeedKmh: lerp(preset.base.topSpeedKmh, preset.max.topSpeedKmh, tEng) * topSpeedMult,
    lowEndRatio: lerp(preset.base.lowEndRatio, preset.max.lowEndRatio, tEng),
    engineBraking: lerp(preset.base.engineBraking, preset.max.engineBraking, tEng),

    brakeScale: lerp(preset.base.brakeScale, preset.max.brakeScale, tChas),
    tireFriction: lerp(preset.base.tireFriction, preset.max.tireFriction, tTire) * tireMult,

    suspensionHz: lerp(preset.base.suspensionHz, preset.max.suspensionHz, tSusp),
    compDamping: preset.base.compDamping || 0.32,
    reboundDamping: lerp(preset.base.reboundDamping, preset.max.reboundDamping, tSusp),
    extReturnDamping: 0.56,
    recoveryScale: lerp(preset.base.recoveryScale, preset.max.recoveryScale, tSusp),

    airPitchMax: lerp(preset.base.airPitchMax, preset.max.airPitchMax, tChas) * phase.hopAndAirMult,
    hopImpulse: lerp(preset.base.hopImpulse, preset.max.hopImpulse, tChas) * phase.hopAndAirMult,

    wheelieLiftForce: preset.wheelieLiftForce * wheelieForceMult,
    wheelieHoldForce: preset.wheelieHoldForce * wheelieForceMult,
    wheelieMaxUpOmega: preset.wheelieMaxUpOmega * wheelieRateMult,
    wheelieSaveForce: preset.wheelieSaveForce,
    stoppieGain: preset.stoppieGain,

    anchors: preset.anchors,
    hull: preset.hull,
    fork: {
      ...preset.fork,
      travel: Math.round(lerp(preset.base.forkTravel, preset.max.forkTravel, tSusp))
    },
    rear: preset.rear
  };
}
