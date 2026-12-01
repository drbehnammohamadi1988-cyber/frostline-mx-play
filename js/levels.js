const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hermiteSegment(t, h0, m0, h1, m1, dx) {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * h0 + (t3 - 2 * t2 + t) * (m0 * dx) + (-2 * t3 + 3 * t2) * h1 + (t3 - t2) * (m1 * dx);
}

function evalKnotSpline(knots, x) {
  if (x <= knots[0].x) return knots[0].h;
  for (let i = 0; i < knots.length - 1; i++) {
    const k0 = knots[i], k1 = knots[i + 1];
    if (x <= k1.x) {
      const dx = k1.x - k0.x;
      return hermiteSegment((x - k0.x) / dx, k0.h, k0.m, k1.h, k1.m, dx);
    }
  }
  return knots[knots.length - 1].h;
}

function applyPitsToHeight(baseH, x, pits) {
  if (!pits || pits.length === 0) return baseH;
  for (const pit of pits) {
    if (x >= pit.startX && x <= pit.endX) {
      const wall = pit.wallWidth || 1.15;
      const dLeft = smoothstep(pit.startX, pit.startX + wall, x);
      const dRight = 1 - smoothstep(pit.endX - wall, pit.endX, x);
      const cut = dLeft * dRight;
      return baseH + (pit.floorH - baseH) * cut;
    }
  }
  return baseH;
}

const TEST_SHOWCASE_PITS = [
  { id: 'pit_1', startX: 60.3, endX: 66.8, floorH: -7.5, wallWidth: 0.45, triggerDropM: 1.5, label: 'چاله اول' },
  { id: 'pit_gears', startX: 167.1, endX: 192.6, floorH: -8.5, wallWidth: 0.50, triggerDropM: 2.2, label: 'دره چرخ‌دنده‌ها' },
  { id: 'pit_canyon', startX: 214.3, endX: 222.8, floorH: -8.5, wallWidth: 0.45, triggerDropM: 1.8, label: 'پرتگاه بزرگ' },
  { id: 'pit_abyss', startX: 351.8, endX: 360.8, floorH: -8.5, wallWidth: 0.45, triggerDropM: 1.8, label: 'دره نهایی' }
];

// Bonus Playground Stage (accessible from Debug panel for free obstacle/gear testing)
export const BONUS_SHOWCASE_LEVEL = {
    id: 'test_showcase',
    mode: 'standard',
    isShowcase: true,
    dayLabel: 'آزمایشگاه جامع · ۴ موتور + ۴ فاز پژمان',
    title: 'پیست تستی موانع، چاله‌ها و چرخ‌دنده‌ها',
    desc: 'مسیر بلند و چالشی با جعبه‌ها، بشکه‌ها، چرخ‌دنده‌های تیغ‌دار و گردان، پل چوبی و ۴ چاله پرش بزرگ.',
    surface: 'dirt',
    spawnX: 10,
    finishX: 492,
    starTimes: [44, 58, 82],
    rewardCoins: 400,
    objective: { type: 'finish', target: 1, label: 'عبور از موانع، چرخ‌دنده‌ها و چاله‌ها' },
    checkpoints: [74, 154, 232, 326, 414],
    zones: [
      { label: 'شروع', x: 10 },
      { label: 'چاله ۱', x: 46 },
      { label: 'پله/تیغ', x: 80 },
      { label: 'چرخ‌دنده‌ها', x: 154 },
      { label: 'پل و مانع', x: 232 },
      { label: 'دره بزرگ', x: 326 },
      { label: 'شیب قهرمانی', x: 414 }
    ],
    pits: TEST_SHOWCASE_PITS,
    platforms: [
      // Concrete step block & ramp near 85..95m
      { x0: 84.0, h0: 0.02, x1: 87.2, h1: 0.62, kind: 'concrete' },
      { x0: 87.2, h0: 0.62, x1: 91.5, h1: 0.62, kind: 'concrete' },
      { x0: 91.5, h0: 0.62, x1: 94.8, h1: 0.02, kind: 'concrete' },
      // Elevated wooden plank bridge spanning dip (242..271m)
      { x0: 242.0, h0: 0.04, x1: 247.0, h1: 1.48, kind: 'wood' },
      { x0: 247.0, h0: 1.48, x1: 266.0, h1: 1.48, kind: 'wood' },
      { x0: 266.0, h0: 1.48, x1: 271.5, h1: 0.04, kind: 'wood' }
    ],
    gears: [
      // Ground serrated sawblade protruding through road (hop over!)
      { id: 'saw_1', kind: 'hazard', x: 112.0, yOffSurf: 0.08, radius: 0.88, teeth: 14, omega: -4.2 },
      // Oscillating overhead hazard gear (timing hurdle!)
      { id: 'saw_over', kind: 'hazard', x: 132.5, yOffSurf: -2.45, radius: 0.86, teeth: 14, omega: 4.8, bobAmp: 0.60, bobFreq: 2.3, phase: 0.0 },
      // 3 Giant rideable toothed cogwheels bridging the canyon gorge!
      { id: 'cog_1', kind: 'drive', x: 171.6, yWorld: 1.48, radius: 2.45, teeth: 18, omega: 0.55 },
      { id: 'cog_2', kind: 'drive', x: 179.4, yWorld: 1.38, radius: 2.45, teeth: 18, omega: 0.65 },
      { id: 'cog_3', kind: 'drive', x: 187.2, yWorld: 1.48, radius: 2.45, teeth: 18, omega: 0.55 },
      // High-speed ground sawblade after whoops prep & late hurdle
      { id: 'saw_2', kind: 'hazard', x: 282.0, yOffSurf: 0.06, radius: 0.84, teeth: 14, omega: -4.6 },
      { id: 'saw_3', kind: 'hazard', x: 392.0, yOffSurf: 0.06, radius: 0.90, teeth: 16, omega: -5.2 }
    ],
    props: [
      // Smashable wooden crate pyramid right after start
      { id: 'crate_1', kind: 'crate', x: 33.5, stackHeight: 0, size: 0.66 },
      { id: 'crate_2', kind: 'crate', x: 34.4, stackHeight: 0, size: 0.66 },
      { id: 'crate_3', kind: 'crate', x: 33.95, stackHeight: 0.68, size: 0.64 },
      // Bridge crates & oil barrels (automatically snap onto elevated plank bridge)
      { id: 'barrel_1', kind: 'barrel', x: 253.5, stackHeight: 0, radius: 0.36 },
      { id: 'crate_4', kind: 'crate', x: 259.0, stackHeight: 0, size: 0.64 },
      { id: 'barrel_2', kind: 'barrel', x: 263.5, stackHeight: 0, radius: 0.36 },
      // Late run crate wall before saw_3 / final climb
      { id: 'barrel_3', kind: 'barrel', x: 376.0, stackHeight: 0, radius: 0.38 },
      { id: 'crate_5', kind: 'crate', x: 403.5, stackHeight: 0, size: 0.68 },
      { id: 'crate_6', kind: 'crate', x: 404.3, stackHeight: 0, size: 0.68 }
    ],
    coinRows: [
      { startX: 21, count: 4, stepX: 2.8, height: 1.1 },
      { startX: 60.5, count: 4, stepX: 1.8, height: 3.1 },
      { startX: 109.5, count: 3, stepX: 2.4, height: 1.9 },
      { startX: 175.0, count: 5, stepX: 2.6, height: 2.3 },
      { startX: 215.5, count: 4, stepX: 2.0, height: 3.6 },
      { startX: 250.0, count: 5, stepX: 3.2, height: 2.6 },
      { startX: 353.0, count: 4, stepX: 2.0, height: 3.5 },
      { startX: 432.0, count: 6, stepX: 4.5, height: 1.4 }
    ],
    heightFn: (x) => {
      if (x < 0) return 0.05 * x * x;
      let baseH = 0;
      if (x <= 42) {
        baseH = 0;
      } else if (x <= 60.2) {
        baseH = evalKnotSpline([
          { x: 42.0, h: 0.00, m: 0.00 },
          { x: 51.0, h: 0.72, m: 0.22 },
          { x: 60.2, h: 2.05, m: 0.44 }
        ], x);
      } else if (x <= 78) {
        baseH = evalKnotSpline([
          { x: 60.2, h: 2.05, m: 0.00 },
          { x: 66.8, h: 0.85, m: -0.18 },
          { x: 78.0, h: 0.00, m: 0.00 }
        ], x);
      } else if (x <= 104) {
        baseH = 0;
      } else if (x <= 116) {
        // Kicker bump before saw_1 (112m)
        baseH = evalKnotSpline([
          { x: 104.0, h: 0.00, m: 0.00 },
          { x: 108.6, h: 0.82, m: 0.36 },
          { x: 110.2, h: 0.55, m: -0.20 },
          { x: 116.0, h: 0.00, m: 0.00 }
        ], x);
      } else if (x <= 146) {
        baseH = 0;
      } else if (x <= 167) {
        baseH = evalKnotSpline([
          { x: 146.0, h: 0.00, m: 0.00 },
          { x: 158.0, h: 0.45, m: 0.10 },
          { x: 167.0, h: 0.92, m: 0.14 }
        ], x);
      } else if (x <= 199) {
        baseH = evalKnotSpline([
          { x: 167.0, h: 0.92, m: 0.00 },
          { x: 192.5, h: 0.90, m: -0.18 },
          { x: 199.0, h: 0.00, m: 0.00 }
        ], x);
      } else if (x <= 223.5) {
        // Big canyon jump ramp (peak at 214m)
        baseH = evalKnotSpline([
          { x: 199.0, h: 0.00, m: 0.00 },
          { x: 207.5, h: 1.05, m: 0.30 },
          { x: 214.2, h: 2.65, m: 0.52 },
          { x: 222.5, h: 0.95, m: -0.22 },
          { x: 223.5, h: 0.72, m: -0.18 }
        ], x);
      } else if (x <= 240) {
        baseH = evalKnotSpline([
          { x: 223.5, h: 0.72, m: -0.14 },
          { x: 233.0, h: 0.00, m: 0.00 },
          { x: 240.0, h: 0.00, m: 0.00 }
        ], x);
      } else if (x <= 274) {
        // Under-bridge basin with small mud bumps
        const dip = smoothstep(243, 249, x) * (1 - smoothstep(265, 272, x));
        baseH = -0.55 * dip;
      } else if (x <= 290) {
        // Kicker before saw_2 (282m)
        baseH = evalKnotSpline([
          { x: 274.0, h: 0.00, m: 0.00 },
          { x: 278.5, h: 0.84, m: 0.36 },
          { x: 280.2, h: 0.50, m: -0.20 },
          { x: 290.0, h: 0.00, m: 0.00 }
        ], x);
      } else if (x <= 322) {
        // MX Whoops (chain bumps)
        const env = smoothstep(290, 294, x) * (1 - smoothstep(318, 322, x));
        baseH = env * 0.21 * (1 - Math.cos((2 * Math.PI * (x - 290)) / 4.0));
      } else if (x <= 362) {
        // Downhill speed run into mega abyss jump lip at 351.6m
        baseH = evalKnotSpline([
          { x: 322.0, h: 0.00, m: 0.00 },
          { x: 331.0, h: 0.00, m: -0.04 },
          { x: 343.0, h: -1.55, m: 0.08 },
          { x: 351.6, h: 1.75, m: 0.56 },
          { x: 360.8, h: 0.65, m: -0.18 },
          { x: 362.0, h: 0.45, m: -0.14 }
        ], x);
      } else if (x <= 422) {
        // Recovery flat + kicker before saw_3 (392m)
        baseH = evalKnotSpline([
          { x: 362.0, h: 0.45, m: -0.10 },
          { x: 369.0, h: 0.00, m: 0.00 },
          { x: 384.0, h: 0.00, m: 0.00 },
          { x: 388.4, h: 0.88, m: 0.38 },
          { x: 390.2, h: 0.52, m: -0.22 },
          { x: 396.0, h: 0.00, m: 0.00 },
          { x: 422.0, h: 0.00, m: 0.00 }
        ], x);
      } else {
        // Hero Finale 32-deg Mountain Ascent + Summit Mesa -> Finish 492m
        baseH = evalKnotSpline([
          { x: 422.0, h: 0.00, m: 0.00 },
          { x: 428.0, h: 1.70, m: 0.54 },
          { x: 454.0, h: 16.20, m: 0.56 },
          { x: 462.0, h: 18.60, m: 0.00 },
          { x: 472.0, h: 16.50, m: -0.15 },
          { x: 482.0, h: 15.80, m: 0.00 },
          { x: 504.0, h: 15.80, m: 0.00 },
          { x: 520.0, h: 22.00, m: 0.70 }
        ], x);
      }
      return applyPitsToHeight(baseH, x, TEST_SHOWCASE_PITS);
    }
};

// JSON Level Definitions — 5 Core Balanced Phase-2 Stages (3 Standard + 2 Story/Friday)
export const LEVELS = [
  {
    id: 'stage_1',
    mode: 'standard',
    nextUnlockId: 'stage_2',
    dayLabel: 'مراحلی ۱ · آسفالت محله',
    title: 'کوچه‌پس‌کوچه‌های محل',
    desc: 'مسیر آسفالت با سرعت‌گیرها و رمپ‌های ملایم؛ ایده‌آل برای شروع با سی‌جی فابریک و پژمان تپل!',
    surface: 'asphalt',
    spawnX: 10,
    finishX: 165,
    starTimes: [16, 22, 30],
    rewardCoins: 110,
    objective: { type: 'finish', target: 1, label: 'رسیدن به خط پایان محله' },
    checkpoints: [66, 118],
    coinRows: [
      { startX: 26, count: 4, stepX: 3.2, height: 1.05 },
      { startX: 72, count: 4, stepX: 4.0, height: 1.45 },
      { startX: 126, count: 4, stepX: 2.5, height: 2.7 }
    ],
    heightFn: (x) => {
      if (x < 0) return 0.05 * x * x;
      if (x <= 32) return 0;
      if (x <= 56) {
        // Gentle neighborhood speed bumps
        const env = smoothstep(32, 35, x) * (1 - smoothstep(53, 56, x));
        return env * 0.16 * (1 - Math.cos((2 * Math.PI * (x - 32)) / 8.0));
      }
      if (x <= 64) return 0;
      if (x <= 104) {
        const w = smoothstep(64, 71, x) * (1 - smoothstep(97, 104, x));
        return w * 1.05 * (1 - Math.cos((2 * Math.PI * (x - 64)) / 20));
      }
      if (x <= 114) return 0;
      if (x <= 145) {
        return evalKnotSpline([
          { x: 114, h: 0, m: 0 },
          { x: 124, h: 1.80, m: 0.50 },
          { x: 129, h: 1.80, m: -0.42 },
          { x: 145, h: 0, m: 0 }
        ], x);
      }
      if (x > 175) return 0.08 * (x - 175) * (x - 175);
      return 0;
    }
  },

  {
    id: 'stage_2',
    mode: 'standard',
    nextUnlockId: 'stage_3',
    dayLabel: 'مراحلی ۲ · پیست خاکی حاشیه',
    title: 'تپه‌های حاشیه شهر',
    desc: 'تپه‌های پیوسته، رمپ پرش استاندارد برای پشتک زدن و سربالایی متوسط (انجین و لاستیک رو آپگرید کن!).',
    surface: 'dirt',
    spawnX: 10,
    finishX: 215,
    starTimes: [21, 28, 39],
    rewardCoins: 175,
    objective: { type: 'finish', target: 1, label: 'پشتک روی رمپ میانی و فتح تپه خاکی' },
    checkpoints: [84, 148],
    coinRows: [
      { startX: 34, count: 4, stepX: 3.8, height: 1.2 },
      { startX: 104, count: 5, stepX: 2.5, height: 3.3 },
      { startX: 162, count: 5, stepX: 3.6, height: 1.3 }
    ],
    heightFn: (x) => {
      if (x < 0) return 0.05 * x * x;
      if (x <= 34) return 0;
      if (x <= 80) {
        const w = smoothstep(34, 42, x) * (1 - smoothstep(72, 80, x));
        return w * 1.55 * (1 - Math.cos((2 * Math.PI * (x - 34)) / 23));
      }
      if (x <= 92) return 0;
      if (x <= 136) {
        // Big clean kicker ramp for backflips!
        return evalKnotSpline([
          { x: 92.0, h: 0.00, m: 0.00 },
          { x: 101.0, h: 1.15, m: 0.42 },
          { x: 105.0, h: 2.75, m: 0.65 },
          { x: 112.0, h: 1.85, m: -0.30 },
          { x: 122.0, h: 0.55, m: -0.18 },
          { x: 136.0, h: 0.00, m: 0.00 }
        ], x);
      }
      if (x <= 152) return 0;
      return evalKnotSpline([
        { x: 152.0, h: 0.00, m: 0.00 },
        { x: 160.0, h: 1.35, m: 0.36 },
        { x: 184.0, h: 10.20, m: 0.40 },
        { x: 194.0, h: 11.80, m: 0.00 },
        { x: 226.0, h: 11.80, m: 0.00 },
        { x: 240.0, h: 16.50, m: 0.65 }
      ], x);
    }
  },

  {
    id: 'stage_3',
    mode: 'standard',
    nextUnlockId: null,
    dayLabel: 'مراحلی ۳ · پیست فنی و گردنه',
    title: 'پیست دست‌انداز و گردنه',
    desc: 'بخش فنی Whoops، پرش‌های ترکیبی و شیب تند ۳۵ درجه! نیازمند آپگرید جدی موتور یا باشگاه پژمان.',
    surface: 'dirt',
    spawnX: 10,
    finishX: 255,
    starTimes: [25, 34, 46],
    rewardCoins: 260,
    objective: { type: 'finish', target: 1, label: 'عبور از Whoops و صعود گردنه ۳۵ درجه' },
    checkpoints: [95, 174],
    coinRows: [
      { startX: 38, count: 5, stepX: 4.0, height: 1.25 },
      { startX: 114, count: 5, stepX: 4.2, height: 1.5 },
      { startX: 196, count: 5, stepX: 3.5, height: 1.35 }
    ],
    heightFn: (x) => {
      if (x < 0) return 0.05 * x * x;
      if (x <= 42) return 0;
      if (x <= 90) {
        const w = smoothstep(42, 49, x) * (1 - smoothstep(83, 90, x));
        return w * 2.1 * (1 - Math.cos((2 * Math.PI * (x - 42)) / 24));
      }
      if (x <= 104) return 0;
      if (x <= 156) {
        // Technical MX Whoops
        const env = smoothstep(104, 109, x) * (1 - smoothstep(151, 156, x));
        return env * 0.21 * (1 - Math.cos((2 * Math.PI * (x - 104)) / 4.2));
      }
      if (x <= 178) return 0;
      return evalKnotSpline([
        { x: 178.0, h: 0.00,  m: 0.000 },
        { x: 184.0, h: 2.10,  m: 0.700 },
        { x: 208.0, h: 18.90, m: 0.700 },
        { x: 216.0, h: 21.70, m: 0.000 },
        { x: 262.0, h: 21.70, m: 0.000 },
        { x: 274.0, h: 27.50, m: 0.800 }
      ], x);
    }
  },

  {
    id: 'story_1',
    mode: 'story',
    nextUnlockId: 'story_friday_1',
    dayLabel: 'داستانی ۱ (پنج‌شنبه) · کل‌کل سر کوچه',
    title: 'کل‌کل سر کوچه با ممد ویگو',
    desc: 'پنج‌شنبه شده و ممد ویگو سر کوچه رجز می‌خونه! توی کورس خیابانی ازش جلو بزن و اول به خط پایان برس.',
    surface: 'asphalt',
    spawnX: 10,
    finishX: 205,
    starTimes: [19, 25, 34],
    rewardCoins: 290,
    objective: { type: 'race', target: 1, label: 'اول شدن در کورس مقابل ممد ویگو' },
    ghostRacer: {
      name: 'ممد ویگو',
      skin: 'wego',
      color: '#0ea5e9',
      baseSpeedMs: 10.4,
      finishX: 205
    },
    checkpoints: [100],
    coinRows: [
      { startX: 40, count: 5, stepX: 4.5, height: 1.3 },
      { startX: 120, count: 5, stepX: 4.5, height: 1.4 }
    ],
    introDialog: [
      { speaker: 'ممد ویگو', text: 'پژمان! با این وزن و کلاه باباکرمی و سی‌جی فابریک که به گرد اسکوتر ویگوی منم نمی‌رسی!' },
      { speaker: 'پژمان تک‌چرخ', text: 'حرف نزن ممد، گاز بده! تا انتهای خیابون معلوم میشه کی جلوتره!' }
    ],
    outroDialog: [
      { speaker: 'ممد ویگو', text: 'ایول عجب شتابی گرفت سی‌جی! ولی فردا جمعه تو پیست خاکی اکبر آپاچی منتظرته!' }
    ],
    heightFn: (x) => {
      if (x < 0) return 0.05 * x * x;
      if (x <= 68) return 0;
      if (x <= 116) {
        const w = smoothstep(68, 76, x) * (1 - smoothstep(108, 116, x));
        return w * 1.15 * (1 - Math.cos((2 * Math.PI * (x - 68)) / 24));
      }
      if (x > 216) return 0.08 * (x - 216) * (x - 216);
      return 0;
    }
  },

  {
    id: 'story_friday_1',
    mode: 'story',
    nextUnlockId: null,
    dayLabel: 'داستانی ۲ (رویداد جمعه!) · دورهمی پیست خاکی',
    title: 'دورهمی جمعه در پیست خاکی',
    desc: 'جمعه رفقا جمعن! در حضور اکبر آپاچی زیر ۲۸ ثانیه تمام کن و حداقل ۳ ثانیه تک‌چرخ یا ۱ پشتک سالم بزن!',
    surface: 'dirt',
    spawnX: 10,
    finishX: 235,
    starTimes: [21, 27, 36],
    rewardCoins: 380,
    objective: {
      type: 'friday_combo',
      maxTimeSec: 28.0,
      minWheelieSec: 3.0,
      minFlips: 1,
      label: 'زیر ۲۸ ثانیه + ۳ ثانیه تک‌چرخ یا ۱ پشتک سالم'
    },
    ghostRacer: {
      name: 'اکبر آپاچی',
      skin: 'apache',
      color: '#ef4444',
      baseSpeedMs: 11.4,
      finishX: 235
    },
    checkpoints: [110, 172],
    coinRows: [
      { startX: 45, count: 4, stepX: 4.0, height: 1.3 },
      { startX: 128, count: 5, stepX: 2.6, height: 3.4 },
      { startX: 185, count: 4, stepX: 4.0, height: 1.3 }
    ],
    introDialog: [
      { speaker: 'اکبر آپاچی (جمعه در پیست)', text: 'جمعه بخیر پژمان! شرط امروز هم سرعته هم نمایش؛ زیر ۲۸ ثانیه برس و یا ۳ ثانیه تک‌چرخ بزن یا یه پشتک!' },
      { speaker: 'پژمان تک‌چرخ', text: 'پرچم بالاست اکبر! بچرخ تا بچرخیم!' }
    ],
    outroDialog: [
      { speaker: 'اکبر آپاچی', text: 'دمت گرم سلطان! سکه‌هات رو ببر گاراژ و باشگاه پژمان که دیگه کسی جلودارت نیست!' }
    ],
    heightFn: (x) => {
      if (x < 0) return 0.05 * x * x;
      if (x <= 55) return 0;
      if (x <= 105) {
        const w = smoothstep(55, 64, x) * (1 - smoothstep(96, 105, x));
        return w * 2.2 * (1 - Math.cos((2 * Math.PI * (x - 55)) / 25));
      }
      if (x <= 118) return 0;
      if (x <= 155) {
        return evalKnotSpline([
          { x: 118.0, h: 0.00, m: 0.00 },
          { x: 124.0, h: 0.84, m: 0.28 },
          { x: 127.8, h: 2.84, m: 0.84 },
          { x: 129.6, h: 2.84, m: -0.68 },
          { x: 134.4, h: 1.15, m: 0.00 },
          { x: 139.0, h: 2.25, m: 0.00 },
          { x: 149.0, h: 0.65, m: -0.32 },
          { x: 155.0, h: 0.00, m: 0.00 }
        ], x);
      }
      if (x <= 170) return 0;
      if (x <= 212) {
        const env = smoothstep(170, 175, x) * (1 - smoothstep(207, 212, x));
        return env * 0.16 * (1 - Math.cos((2 * Math.PI * (x - 170)) / 4.2));
      }
      if (x > 246) return 0.08 * (x - 246) * (x - 246);
      return 0;
    }
  }
];

export function buildLevelRuntime(levelDef) {
  const step = 0.25;
  const xMin = -14;
  const xMax = Math.max(levelDef.finishX + 26, 280);
  const pts = [];

  for (let x = xMin; x <= xMax + 0.001; x += step) {
    pts.push({ x, y: -levelDef.heightFn(x), nx: 0, ny: -1, tx: 1, ty: 0 });
  }
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[Math.min(pts.length - 1, i + 1)];
    const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len;
    pts[i].ty = dy / len;
    pts[i].nx = dy / len;
    pts[i].ny = -dx / len;
  }

  const sampleAt = (x) => {
    const idxF = clamp((x - xMin) / step, 0, pts.length - 1.001);
    const i0 = Math.floor(idxF), f = idxF - i0;
    const p0 = pts[i0], p1 = pts[i0 + 1];
    const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
    return { x, y: p0.y + (p1.y - p0.y) * f, tx: dx / len, ty: dy / len, nx: dy / len, ny: -dx / len };
  };

  // Build collectible coins along terrain
  const coins = [];
  for (const row of levelDef.coinRows || []) {
    for (let i = 0; i < row.count; i++) {
      const cx = row.startX + i * row.stepX;
      const surf = sampleAt(cx);
      coins.push({ x: cx, y: surf.y - row.height, collected: false });
    }
  }

  const checkpoints = (levelDef.checkpoints || []).map((cx) => ({ x: cx, reached: false }));

  // Build deep jump pits with canyon rim trigger depth (canvas positive Y = down!)
  const pits = (levelDef.pits || []).map((pit) => {
    const rimLeft = sampleAt(Math.max(xMin, pit.startX - 0.4));
    const rimRight = sampleAt(Math.min(xMax, pit.endX + 0.4));
    const rimLowY = Math.max(rimLeft.y, rimRight.y);
    return {
      ...pit,
      rimLeftY: rimLeft.y,
      rimRightY: rimRight.y,
      floorY: -pit.floorH,
      triggerY: rimLowY + (pit.triggerDropM || 1.65)
    };
  });

  // Build elevated platforms / concrete blocks / wooden bridge spans
  const platforms = (levelDef.platforms || []).map((pl) => {
    const y0 = -pl.h0, y1 = -pl.h1;
    const dx = pl.x1 - pl.x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    return {
      ...pl,
      y0,
      y1,
      tx: dx / len,
      ty: dy / len,
      nx: dy / len,
      ny: -dx / len
    };
  });

  const sampleSupportAt = (x, refY = null) => {
    let best = sampleAt(x);
    for (const pl of platforms) {
      if (x >= pl.x0 && x <= pl.x1) {
        const t = clamp((x - pl.x0) / (pl.x1 - pl.x0 || 1), 0, 1);
        const py = pl.y0 + (pl.y1 - pl.y0) * t;
        if (refY === null ? py < best.y : (py < best.y && refY <= py + 0.55)) {
          best = { x, y: py, tx: pl.tx, ty: pl.ty, nx: pl.nx, ny: pl.ny };
        }
      }
    }
    return best;
  };

  // Build spinning gears (deadly serrated blades & rideable drive cogwheels)
  const gears = (levelDef.gears || []).map((g) => {
    const surf = sampleAt(g.x);
    const baseY = g.yWorld !== undefined ? g.yWorld : surf.y + (g.yOffSurf || 0);
    return {
      ...g,
      baseY,
      curY: baseY,
      angle: g.initAngle || 0
    };
  });

  // Build dynamic pushable/knockable props (crates & barrels)
  const props = (levelDef.props || []).map((p) => {
    const surf = sampleSupportAt(p.x);
    const radius = p.kind === 'barrel' ? (p.radius || 0.36) : ((p.size || 0.65) * 0.5);
    const restY = surf.y - radius - (p.stackHeight || 0);
    return {
      ...p,
      radius,
      restX: p.x,
      restY,
      x: p.x,
      y: restY,
      vx: 0,
      vy: 0,
      angle: 0,
      omega: 0,
      mass: p.kind === 'barrel' ? 0.38 : 0.24
    };
  });

  return {
    def: levelDef,
    xMin,
    xMax,
    step,
    pts,
    sampleAt,
    sampleSupportAt,
    coins,
    checkpoints,
    pits,
    platforms,
    gears,
    props,
    ghost: levelDef.ghostRacer
      ? { ...levelDef.ghostRacer, x: levelDef.spawnX, y: sampleAt(levelDef.spawnX).y - 0.55, angle: 0, finished: false, finishTime: 0 }
      : null
  };
}
