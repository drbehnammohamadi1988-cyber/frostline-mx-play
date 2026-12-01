import { BIKE_PRESETS } from './bikes.js';

export const PEJMAN_PHASES = {
  1: {
    id: 1,
    title: 'فاز ۱: پژمان فابریک (تپل)',
    desc: 'سیبیل پرپشت، پیراهن چارخونه و کلاه باباکرمی! وزنش باعث میشه کمک عقب بیشتر بخوابه و تو سربالایی‌ها موتور کمی نفس‌نفس بزنه.',
    chassisMassMult: 1.13,
    comOffsetDesignX: -6,
    hopAndAirMult: 0.90,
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
      { speaker: 'مربی باشگاه', text: 'پژمان! با این شکم که کمک عقب سی‌جی رو مرخص کردی، بپر رو تردمیل!' },
      { speaker: 'پژمان تک‌چرخ', text: 'حله مربی! فقط کلاه باباکرمیم رو درنمیارم که اصالتم حفظ شه!' },
      { speaker: 'نتیجه تمرین', text: '۷٪ کاهش وزن! شتاب و پرش موتور به وضوح بهتر شد.' }
    ]
  },
  3: {
    id: 3,
    title: 'فاز ۳: روی فرم (موتورباز)',
    desc: 'کاپشن چرم، کلاه ایمنی نیمه و سبیل بیرون‌زده! وزن کاملاً استاندارد و آماده مسابقات سنگین.',
    chassisMassMult: 1.00,
    comOffsetDesignX: 0,
    hopAndAirMult: 1.00,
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
      { speaker: 'اکبر آپاچی', text: 'به به! پژمان چقدر جمع‌وجور شدی، دیگه فنر موتورت زوزه نمی‌کشه!' },
      { speaker: 'پژمان تک‌چرخ', text: 'تازه اولشه اکبر، جمعه تو پیست خاکی می‌بینمت!' },
      { speaker: 'نتیجه تمرین', text: 'وزن ایده‌آل و تعادل کامل روی یک چرخ و پرش‌ها.' }
    ]
  },
  4: {
    id: 4,
    title: 'فاز ۴: سلطان تک‌چرخ',
    desc: 'بدن فیت و عضلانی با لباس حرفه‌ای و نشان طلایی کلاه باباکرمی روی کاسکت!',
    chassisMassMult: 0.94,
    comOffsetDesignX: 3,
    hopAndAirMult: 1.08,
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
      { speaker: 'گزارشگر پیست', text: 'باورکردنی نیست! پژمان تک‌چرخ مثل پر رو هوا پشتک می‌زنه!' },
      { speaker: 'پژمان تک‌چرخ', text: 'از سی‌جی فابریک تا قهرمانی پیست... پرچم باباکرمی همیشه بالاست!' },
      { speaker: 'نتیجه تمرین', text: 'حداکثر چابکی، پرش بلندتر و چرخش سریع‌تر در هوا.' }
    ]
  }
};

const lerp = (a, b, t) => a + (b - a) * t;

export function computeEffectiveBikeConfig(bikeId, upgrades, pejmanPhaseId) {
  const preset = BIKE_PRESETS[bikeId] || BIKE_PRESETS.cg125;
  const phase = PEJMAN_PHASES[pejmanPhaseId] || PEJMAN_PHASES[1];
  const u = upgrades || { engine: 0, suspension: 0, tires: 0, chassis: 0 };

  const tEng  = (u.engine || 0) / 5;
  const tSusp = (u.suspension || 0) / 5;
  const tTire = (u.tires || 0) / 5;
  const tChas = (u.chassis || 0) / 5;

  const baseMass = lerp(preset.base.mass, preset.max.mass, tChas);
  const finalMass = baseMass * phase.chassisMassMult;

  return {
    id: preset.id,
    name: preset.name,
    skin: preset.skin,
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

    driveForce: lerp(preset.base.driveForce, preset.max.driveForce, tEng),
    topSpeedKmh: lerp(preset.base.topSpeedKmh, preset.max.topSpeedKmh, tEng),
    lowEndRatio: lerp(preset.base.lowEndRatio, preset.max.lowEndRatio, tEng),
    engineBraking: lerp(preset.base.engineBraking, preset.max.engineBraking, tEng),

    brakeScale: lerp(preset.base.brakeScale, preset.max.brakeScale, tChas),
    tireFriction: lerp(preset.base.tireFriction, preset.max.tireFriction, tTire),

    suspensionHz: lerp(preset.base.suspensionHz, preset.max.suspensionHz, tSusp),
    compDamping: preset.base.compDamping || 0.32,
    reboundDamping: lerp(preset.base.reboundDamping, preset.max.reboundDamping, tSusp),
    extReturnDamping: 0.56,
    recoveryScale: lerp(preset.base.recoveryScale, preset.max.recoveryScale, tSusp),

    airPitchMax: lerp(preset.base.airPitchMax, preset.max.airPitchMax, tChas) * phase.hopAndAirMult,
    hopImpulse: lerp(preset.base.hopImpulse, preset.max.hopImpulse, tChas) * phase.hopAndAirMult,

    wheelieLiftForce: preset.wheelieLiftForce,
    wheelieHoldForce: preset.wheelieHoldForce,
    wheelieMaxUpOmega: preset.wheelieMaxUpOmega,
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
