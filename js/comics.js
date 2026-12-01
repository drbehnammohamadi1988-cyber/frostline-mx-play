// Pure Vector SVG Comic Panel Renderer (Phase 2)
// Ready for 1-line WebP/PNG replacement in Phase 3 via frame.imageSrc!

const ART_SVGS = {
  scale_shock: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#0f172a"/>
      <line x1="15" y1="102" x2="205" y2="102" stroke="#475569" stroke-width="3"/>
      <!-- Crushed rear wheel & sagged CG -->
      <circle cx="62" cy="86" r="16" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
      <circle cx="132" cy="86" r="16" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
      <path d="M58 76 L98 76 L124 62 L62 66 Z" fill="#dc2626"/>
      <!-- Spring squashed alert -->
      <path d="M74 68 L68 74 L76 78 L66 84" fill="none" stroke="#ef4444" stroke-width="3"/>
      <text x="155" y="42" text-anchor="middle" fill="#f87171" font-size="10.5" font-weight="800">قژژژ! کمک خوابید!</text>
      <!-- Chubby Pejman -->
      <ellipse cx="90" cy="48" rx="19" ry="15" fill="#b91c1c" stroke="#fca5a5" stroke-width="2"/>
      <circle cx="98" cy="24" r="11" fill="#fdba74"/>
      <path d="M90 28 Q98 33 106 28" stroke="#171717" stroke-width="4" fill="none" stroke-linecap="round"/>
      <rect x="86" y="8" width="22" height="9" rx="3" fill="#18181b"/>
      <line x1="84" y1="16" x2="112" y2="16" stroke="#dc2626" stroke-width="2.5"/>
    </svg>
  `,
  kababi_run: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#172033"/>
      <line x1="10" y1="104" x2="210" y2="104" stroke="#64748b" stroke-width="3"/>
      <!-- Kababi Haj Naser Stall -->
      <rect x="18" y="34" width="84" height="68" rx="5" fill="#7c2d12" stroke="#f59e0b" stroke-width="2"/>
      <rect x="22" y="20" width="76" height="18" rx="4" fill="#b45309"/>
      <text x="60" y="33" text-anchor="middle" fill="#fef3c7" font-size="10" font-weight="800">کبابی حاج ناصر</text>
      <path d="M35 66 Q40 50 36 42 M55 66 Q60 50 56 42 M75 66 Q80 50 76 42" stroke="#cbd5e1" stroke-width="2.2" fill="none" opacity="0.7"/>
      <rect x="28" y="68" width="64" height="8" rx="2" fill="#451a03"/>
      <text x="60" y="92" text-anchor="middle" fill="#fde68a" font-size="9" font-weight="700">بیا تو کوبیده داغه!</text>
      <!-- Pejman sprinting fast past kababi -->
      <line x1="112" y1="54" x2="128" y2="54" stroke="#38bdf8" stroke-width="2.5"/>
      <line x1="106" y1="68" x2="126" y2="68" stroke="#38bdf8" stroke-width="2.5"/>
      <path d="M156 76 L142 98 M164 76 L180 96" stroke="#1e3a8a" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="160" cy="54" rx="14" ry="17" transform="rotate(14 160 54)" fill="#1e3a8a" stroke="#93c5fd" stroke-width="2"/>
      <circle cx="168" cy="28" r="10.5" fill="#fdba74"/>
      <path d="M161 32 Q168 36 175 32" stroke="#171717" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <rect x="157" y="13" width="21" height="8" rx="3" fill="#18181b"/>
      <circle cx="152" cy="26" r="2.5" fill="#38bdf8"/>
    </svg>
  `,
  cg_wheel_dumbbell: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#0f172a"/>
      <line x1="15" y1="104" x2="205" y2="104" stroke="#334155" stroke-width="3"/>
      <!-- Pejman curling a CG 125 front wheel as dumbbell -->
      <rect x="92" y="42" width="36" height="44" rx="10" fill="#1e3a8a" stroke="#38d39f" stroke-width="2"/>
      <circle cx="110" cy="28" r="11" fill="#fdba74"/>
      <path d="M103 31 Q110 36 117 31" stroke="#171717" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <rect x="99" y="12" width="22" height="8" rx="3" fill="#18181b"/>
      <!-- Raised forearm holding CG wheel! -->
      <path d="M126 52 L148 56 L152 36" fill="none" stroke="#fdba74" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="156" cy="30" r="17" fill="none" stroke="#475569" stroke-width="6"/>
      <circle cx="156" cy="30" r="11" fill="none" stroke="#cbd5e1" stroke-width="2.5"/>
      <circle cx="156" cy="30" r="4" fill="#f59e0b"/>
      <text x="156" y="66" text-anchor="middle" fill="#fbbf24" font-size="9.5" font-weight="800">چرخ CG!</text>
      <!-- Left wheel dumbbell -->
      <path d="M92 52 L72 60 L66 44" fill="none" stroke="#fdba74" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="62" cy="38" r="15" fill="none" stroke="#475569" stroke-width="5"/>
      <circle cx="62" cy="38" r="9" fill="none" stroke="#cbd5e1" stroke-width="2"/>
    </svg>
  `,
  treadmill_fit: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#131c2e"/>
      <!-- Treadmill deck -->
      <rect x="44" y="88" width="132" height="14" rx="6" fill="#334155" stroke="#64748b" stroke-width="2"/>
      <path d="M148 88 L158 38 L138 38" fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      <text x="148" y="31" text-anchor="middle" fill="#38d39f" font-size="9" font-weight="800">SPEED MAX</text>
      <!-- Leaner Pejman running -->
      <path d="M104 68 L88 86 M112 68 L128 84" stroke="#1e293b" stroke-width="7" stroke-linecap="round"/>
      <rect x="98" y="40" width="24" height="32" rx="9" fill="#18181b" stroke="#dc2626" stroke-width="2"/>
      <circle cx="114" cy="25" r="10" fill="#fdba74"/>
      <path d="M107 28 Q114 32 121 28" stroke="#171717" stroke-width="3.5" fill="none"/>
      <rect x="103" y="10" width="21" height="8" rx="3" fill="#18181b"/>
    </svg>
  `,
  leather_jacket: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#0f172a"/>
      <rect x="78" y="38" width="64" height="62" rx="14" fill="#18181b" stroke="#a1a1aa" stroke-width="2.5"/>
      <rect x="90" y="42" width="40" height="10" rx="3" fill="#dc2626"/>
      <line x1="110" y1="54" x2="110" y2="96" stroke="#fbbf24" stroke-width="2.5"/>
      <circle cx="110" cy="24" r="13" fill="#18181b" stroke="#e2e8f0" stroke-width="2"/>
      <circle cx="110" cy="26" r="8" fill="#fdba74"/>
      <rect x="102" y="21" width="16" height="6" rx="2" fill="#0f172a" stroke="#f59e0b" stroke-width="1.5"/>
      <path d="M104 31 Q110 34 116 31" stroke="#171717" stroke-width="3" fill="none"/>
      <text x="110" y="114" text-anchor="middle" fill="#38bdf8" font-size="10" font-weight="800">کاپشن چرم + کاسکت نیمه</text>
    </svg>
  `,
  akbar_mirror: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#172033"/>
      <circle cx="72" cy="56" r="22" fill="#1e293b" stroke="#38d39f" stroke-width="2"/>
      <text x="72" y="54" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="800">پژمان</text>
      <text x="72" y="67" text-anchor="middle" fill="#a7f3d0" font-size="8.5">وزن ایده‌آل ✓</text>
      <circle cx="148" cy="56" r="22" fill="#3f1d28" stroke="#f87171" stroke-width="2"/>
      <text x="148" y="54" text-anchor="middle" fill="#fca5a5" font-size="10" font-weight="800">اکبر آپاچی</text>
      <text x="148" y="67" text-anchor="middle" fill="#fde68a" font-size="8.5">جمعه می‌بینمت!</text>
      <path d="M98 56 L122 56" stroke="#f59e0b" stroke-width="3" stroke-dasharray="4 3"/>
    </svg>
  `,
  heavy_warmup: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#111827"/>
      <text x="110" y="24" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="800">باشگاه حرفه‌ای — آخرین مرحله!</text>
      <rect x="86" y="42" width="48" height="48" rx="12" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
      <circle cx="110" cy="36" r="10" fill="#fdba74"/>
      <path d="M58 60 L162 60" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      <rect x="44" y="44" width="14" height="32" rx="4" fill="#334155" stroke="#cbd5e1"/>
      <rect x="162" y="44" width="14" height="32" rx="4" fill="#334155" stroke="#cbd5e1"/>
      <text x="110" y="108" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-weight="700">وزنه‌های معمولی دیگه جواب نمیدن...</text>
    </svg>
  `,
  double_cg_barbell: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#0f172a"/>
      <!-- Main barbell overhead -->
      <line x1="22" y1="36" x2="198" y2="36" stroke="#e2e8f0" stroke-width="5" stroke-linecap="round"/>
      <!-- LEFT FULL CG 125 TIED TO BARBELL -->
      <g transform="translate(38, 36) scale(0.55)">
        <circle cx="-26" cy="24" r="14" fill="#1e293b" stroke="#cbd5e1" stroke-width="3"/>
        <circle cx="26" cy="24" r="14" fill="#1e293b" stroke="#cbd5e1" stroke-width="3"/>
        <path d="M-28 8 L22 8 L30 20 L-20 20 Z" fill="#dc2626"/>
        <rect x="-14" y="-6" width="24" height="10" rx="3" fill="#0f172a"/>
      </g>
      <!-- RIGHT FULL CG 125 TIED TO BARBELL -->
      <g transform="translate(182, 36) scale(0.55)">
        <circle cx="-26" cy="24" r="14" fill="#1e293b" stroke="#cbd5e1" stroke-width="3"/>
        <circle cx="26" cy="24" r="14" fill="#1e293b" stroke="#cbd5e1" stroke-width="3"/>
        <path d="M-28 8 L22 8 L30 20 L-20 20 Z" fill="#dc2626"/>
        <rect x="-14" y="-6" width="24" height="10" rx="3" fill="#0f172a"/>
      </g>
      <!-- Muscled Pejman lifting TWO CG125 bikes! -->
      <path d="M92 66 L76 36 M128 66 L144 36" stroke="#fdba74" stroke-width="7" stroke-linecap="round"/>
      <path d="M92 64 L128 64 L120 96 L100 96 Z" fill="#1e293b" stroke="#f59e0b" stroke-width="2.2"/>
      <circle cx="110" cy="54" r="9.5" fill="#fdba74"/>
      <path d="M104 57 Q110 61 116 57" stroke="#171717" stroke-width="3" fill="none"/>
      <text x="110" y="113" text-anchor="middle" fill="#fbbf24" font-size="9.5" font-weight="800">هالتر با دوتا هوندا سی‌جی ۱۲۵!!</text>
    </svg>
  `,
  podium_king: `
    <svg viewBox="0 0 220 120" class="comic-svg">
      <rect width="220" height="120" rx="10" fill="#162033"/>
      <rect x="78" y="64" width="64" height="44" rx="6" fill="#f59e0b" stroke="#fef08a" stroke-width="2"/>
      <text x="110" y="92" text-anchor="middle" fill="#0f172a" font-size="18" font-weight="900">1</text>
      <circle cx="110" cy="36" r="14" fill="#cbd5e1" stroke="#38bdf8" stroke-width="2.5"/>
      <rect x="103" y="14" width="14" height="7" rx="2" fill="#d97706" stroke="#fef08a"/>
      <text x="110" y="15" text-anchor="middle" fill="#fbbf24" font-size="8.5" font-weight="800">👑 سلطان تک‌چرخ</text>
    </svg>
  `
};

export function renderComicPanelVisual(frame) {
  if (frame.imageSrc) {
    return `<img src="${frame.imageSrc}" alt="${frame.speaker || ''}" class="comic-img" />`;
  }
  if (frame.artId && ART_SVGS[frame.artId]) {
    return ART_SVGS[frame.artId];
  }
  return '';
}
