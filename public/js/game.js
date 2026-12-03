(function () {
  'use strict';

  const Engine = globalThis.AbyssEngine;
  const Progression = globalThis.AbyssProgression;
  const Storage = globalThis.AbyssStorage;
  const Flow = globalThis.AbyssFlow;
  const Zones = globalThis.AbyssZones;
  const Chest = globalThis.AbyssChest;
  const Intel = globalThis.AbyssIntel;
  const Meta = globalThis.AbyssMeta;
  const Achievements = globalThis.AbyssAchievements;
  const Relics = globalThis.AbyssRelics;
  const Expedition = globalThis.AbyssExpedition;
  const AudioMod = globalThis.AbyssAudio;
  const BgmMod = globalThis.AbyssBgm;

  const {
    CORE_HP, CORE_RADIUS, DISTANCE_TO_SLOT, MAX_LEVEL, MAX_SLOTS, MAX_BASE_TIER,
    SPEED_OPTIONS, SONAR_PULSE, MODULES, ENEMIES, BOSS_PROFILES, OUTPOST_UPGRADES,
    BASE_UNLOCKED_MODULES, CHEST_POOL_MODULES, ATTACKING_MODULE_TYPES, ENERGY_MODULE_TYPES,
    TARGET_PRIORITIES, TARGET_PRIORITY_LABELS,
    OVERCLOCK_DURATION_MS, OVERCLOCK_RATE_MULT, OVERCLOCK_CRIT_BONUS,
    moduleUpgradeCost, moduleRefundScrap, moduleStats, computeLoadoutStats,
    canPlaceModule, generateWave, getModuleBranches, getBranchAvailability,
    hasAllBranchesTaken, needsBranchChoice, applyUpgrade, getSlotCapacityForTier,
    getRingBonusForSlot, getOverclockCost, computeEarlyCallBonus,
    getOutpostUpgradeCost, canPurchaseOutpostUpgrade, applyOutpostUpgrade, sortTargets,
  } = Engine;

  const { PHASES } = Flow;
  const skills = Zones.createSkillManager();
  const SPRITE_MODULE_TYPES = new Set(['turret', 'sonar', 'armor']);

  const percent = new Intl.NumberFormat('zh-CN', { style: 'percent' });
  const numFmt = new Intl.NumberFormat('zh-CN');
  const damageFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fullTurn = Math.PI * 2;
  const fixedStepMs = 1000 / 60;

  const moduleIcons = {
    armor: 'M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6Z M8 12l3 3 5-6',
    turret: 'M6 19h12 M8 19v-5h8v5 M12 5v4 M5 8l3 3 M19 8l-3 3 M12 11v3',
    sonar: 'M12 19v-4 M9 12a4 4 0 0 1 6 0 M6 9a8 8 0 0 1 12 0 M3 6a12 12 0 0 1 18 0',
    torpedo: 'M12 3l4 6v7l-4 5-4-5V9Z M9 13h6',
    laser: 'M12 4v6 M12 14l-6 6 M12 14l6 6 M8 10h8',
    emp: 'M13 3L6 13h5l-1 8 8-11h-5Z',
    drone: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M5 5l4 4 M19 5l-4 4 M5 19l4-4 M19 19l-4-4',
    gravity: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M12 4a8 8 0 1 1 -6.9 4',
    acid: 'M12 3c4 6 6 9 6 12a6 6 0 1 1 -12 0c0-3 2-6 6-12Z',
    amplifier: 'M12 4l8 14H4Z M12 10v4',
    harvester: 'M7 4h10v5l-5 11-5-11Z M9 9h6',
  };

  const $ = (id) => document.getElementById(id);
  const game = document.querySelector('.game');
  const arena = document.querySelector('.arena');
  const core = document.querySelector('.core');
  const waveBanner = $('wave-banner');
  const threatLog = $('threat-log');
  const shakeWrap = $('shake-wrap');
  const fxLayer = document.querySelector('.fx-layer');
  const scene = $('scene').getContext('2d');
  const stageCanvas = $('three-stage');
  const combat = $('combat').getContext('2d');

  const enemySprites = {
    small: { file: 'jelly.png', width: 36, height: 36 },
    eel: { file: 'eel.svg', width: 42, height: 48 },
    medium: { file: 'crab.png', width: 56, height: 50 },
    splitter: { file: 'splitter.svg', width: 52, height: 52 },
    phantom: { file: 'phantom.svg', width: 46, height: 46 },
    aegis: { file: 'aegis.svg', width: 56, height: 56 },
    frostbite: { file: 'frostbite.svg', width: 46, height: 46 },
    jammer: { file: 'jammer.svg', width: 50, height: 50 },
    insulator: { file: 'insulator.svg', width: 48, height: 48 },
    bulwark: { file: 'bulwark.svg', width: 58, height: 58 },
    giant: { file: 'giant.png', width: 96, height: 96 },
  };
  for (const sprite of Object.values(enemySprites)) {
    sprite.image = new Image();
    sprite.image.src = `art/sprite/${sprite.file}`;
  }

  const bossSprites = {};
  for (const file of ['boss-leviathan.svg', 'boss-siren.svg', 'boss-colossus.svg', 'boss-overlord.svg']) {
    const img = new Image();
    img.src = `art/sprite/${file}`;
    bossSprites[file] = img;
  }

  const particles = Array.from({ length: 20 }, () => ({
    x: Math.random(), y: Math.random(), radius: 1 + Math.random(), alpha: 0.15 + Math.random() * 0.25,
  }));

  const preview = document.createElement('div');
  preview.className = 'plate chip drag-preview';
  preview.hidden = true;
  document.body.append(preview);

  const flow = Flow.createFlowController({ initialPhase: PHASES.TITLE });
  const audio = AudioMod?.createAudioEngine
    ? AudioMod.createAudioEngine({ storage: globalThis.localStorage })
    : null;
  const bgm = BgmMod?.createBgmEngine
    ? BgmMod.createBgmEngine({ storage: globalThis.localStorage })
    : null;

  function renderMuteButton() {
    const btn = $('mute-btn');
    if (!btn) return;
    const muted = Boolean(audio?.isMuted());
    btn.textContent = muted ? '🔇' : '🔊';
    btn.setAttribute('aria-pressed', String(muted));
    btn.title = muted ? '音效已静音（点击开启）' : '音效已开启（点击静音）';
  }

  function renderBgmButton() {
    const btn = $('bgm-btn');
    if (!btn) return;
    const enabled = Boolean(bgm?.isEnabled());
    btn.textContent = enabled ? '🎵' : '♪';
    btn.setAttribute('aria-pressed', String(enabled));
    btn.title = enabled ? '深海动态 BGM 已开启（点击静音）' : '深海动态 BGM 已关闭（点击开启）';
  }

  function syncBgmMood() {
    if (!bgm || !state) return;
    const zone = Zones.getZoneForWave(state.wave);
    const hasBoss = Boolean(currentWaveDef?.isBoss && enemies.some((e) => e.isBossUnit && e.hp > 0));
    const phase = flow.getState().phase;
    bgm.setMood({ zoneId: zone.id, boss: hasBoss });
    bgm.setDucked(phase !== PHASES.PLAYING);
  }

  function renderChassisSvg(level, branch, color) {
    if (!level || level <= 1) return '';
    const stroke = branch ? (color || '#ffd166') : level >= 4 ? '#ffd166' : '#3fe0c4';
    let parts = '';
    // Lv.2+: Twin side stabilizer fins
    parts += `<path d="M5 32 L13 26 L13 54 L5 48 Z M79 32 L71 26 L71 54 L79 48 Z" fill="${stroke}26" stroke="${stroke}" stroke-width="1.3"/>`;
    if (level >= 3) {
      // Lv.3+: Top & bottom armor chevrons + inner technical ring
      parts += `<path d="M29 6 L42 1 L55 6 M29 74 L42 79 L55 74" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>`;
      parts += `<circle cx="42" cy="40" r="27" fill="none" stroke="${stroke}55" stroke-width="1.2" stroke-dasharray="6 4"/>`;
    }
    if (level >= 4) {
      // Lv.4+: Rotating segmented energy halo
      parts += `<circle class="chassis-spin" cx="42" cy="40" r="33" fill="none" stroke="${stroke}aa" stroke-width="1.6" stroke-dasharray="10 8"/>`;
    }
    if (level >= 5) {
      // Lv.5 & Lv.6: Pulsing high-energy outer aura ring
      parts += `<circle class="chassis-pulse" cx="42" cy="40" r="37" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="${branch ? '18 6' : '4 5'}"/>`;
    }
    return parts;
  }

  function branchArtSvg(branchId, className = 'slot-branch-art') {
    const svgStart = `<svg class="${className}" viewBox="0 0 64 64" aria-hidden="true">`;
    if (branchId === 'plasma') {
      // Triple-barrel high-speed cyan plasma gatling
      return `${svgStart}
        <defs>
          <radialGradient id="plCore" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#e8ffff"/><stop offset="60%" stop-color="#38f0ff"/><stop offset="100%" stop-color="#0b4e66"/></radialGradient>
        </defs>
        <circle class="spin-slow" cx="32" cy="34" r="24" fill="none" stroke="#38f0ff66" stroke-width="1.5" stroke-dasharray="6 6"/>
        <rect x="20" y="6" width="5" height="26" rx="2" fill="#133d4f" stroke="#38f0ff" stroke-width="1.4"/>
        <rect x="29.5" y="3" width="5" height="29" rx="2" fill="#1b596e" stroke="#a6fbff" stroke-width="1.5"/>
        <rect x="39" y="6" width="5" height="26" rx="2" fill="#133d4f" stroke="#38f0ff" stroke-width="1.4"/>
        <path d="M16 26 L48 26 L52 42 L42 52 L22 52 L12 42 Z" fill="#0c2b3a" stroke="#38f0ff" stroke-width="1.8"/>
        <path d="M12 33 L18 33 M46 33 L52 33 M14 40 L20 40 M44 40 L50 40" stroke="#7ef6ff" stroke-width="2" stroke-linecap="round"/>
        <circle class="pulse-core" cx="32" cy="38" r="8.5" fill="url(#plCore)" stroke="#ffffff" stroke-width="1.2"/>
        <circle cx="22.5" cy="9" r="2" fill="#b4ffff"/><circle cx="32" cy="6" r="2.3" fill="#ffffff"/><circle cx="41.5" cy="9" r="2" fill="#b4ffff"/>
      </svg>`;
    }
    if (branchId === 'heavy') {
      // Massive broad-bore abyssal siege rail-cannon
      return `${svgStart}
        <defs>
          <radialGradient id="hvCore" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff4cc"/><stop offset="55%" stop-color="#ff7b3b"/><stop offset="100%" stop-color="#5e1b0a"/></radialGradient>
        </defs>
        <rect x="22" y="4" width="20" height="28" rx="3" fill="#2a1917" stroke="#ff7b3b" stroke-width="2"/>
        <rect x="27" y="4" width="10" height="24" rx="1.5" fill="#ff9e52" opacity="0.85"/>
        <path d="M12 24 L22 20 L42 20 L52 24 L56 44 L44 56 L20 56 L8 44 Z" fill="#1e1416" stroke="#ff7b3b" stroke-width="2.2"/>
        <path d="M14 30 L20 30 L20 46 L14 46 Z M44 30 L50 30 L50 46 L44 46 Z" fill="#3a201b" stroke="#ffb870" stroke-width="1.3"/>
        <circle class="pulse-core" cx="32" cy="39" r="9.5" fill="url(#hvCore)" stroke="#ffe0a3" stroke-width="1.6"/>
        <path d="M22 10 L42 10 M22 16 L42 16" stroke="#ffcf8c" stroke-width="1.6"/>
      </svg>`;
    }
    if (branchId === 'cryo') {
      // 6-point crystalline frost prism array
      return `${svgStart}
        <g class="spin-slow">
          <polygon points="32,4 38,22 56,18 44,32 56,46 38,42 32,60 26,42 8,46 20,32 8,18 26,22" fill="#10384e" stroke="#6ce8ff" stroke-width="1.8"/>
        </g>
        <polygon points="32,14 46,23 46,41 32,50 18,41 18,23" fill="#1a5875" stroke="#c8f8ff" stroke-width="1.8"/>
        <circle class="pulse-core" cx="32" cy="32" r="7.5" fill="#b8f7ff" stroke="#ffffff" stroke-width="1.5"/>
      </svg>`;
    }
    if (branchId === 'beacon') {
      // Golden orbital targeting radar array
      return `${svgStart}
        <circle cx="32" cy="32" r="24" fill="#1f1b10" stroke="#ffc857" stroke-width="1.8" stroke-dasharray="12 5"/>
        <g class="spin-slow">
          <path d="M32 6 L32 16 M32 48 L32 58 M6 32 L16 32 M48 32 L58 32" stroke="#ffe28a" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="32" cy="32" r="16" fill="none" stroke="#ffc857" stroke-width="1.6"/>
        </g>
        <polygon points="32,17 44,32 32,47 20,32" fill="#3b2d0c" stroke="#ffe28a" stroke-width="1.8"/>
        <circle class="pulse-core" cx="32" cy="32" r="6" fill="#fff0a8" stroke="#ff9900" stroke-width="1.6"/>
      </svg>`;
    }
    if (branchId === 'thorns') {
      // Spiked violet Tesla bulwark
      return `${svgStart}
        <polygon points="32,3 39,15 54,12 49,26 61,32 49,38 54,52 39,49 32,61 25,49 10,52 15,38 3,32 15,26 10,12 25,15" fill="#211438" stroke="#b47cff" stroke-width="1.8"/>
        <polygon points="32,15 47,23 47,41 32,49 17,41 17,23" fill="#321d54" stroke="#dec2ff" stroke-width="1.8"/>
        <path class="pulse-core" d="M26 24 L35 31 L29 33 L38 41" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }
    if (branchId === 'nano') {
      return `${svgStart}
        <circle class="spin-slow" cx="32" cy="32" r="25" fill="none" stroke="#4ef29b88" stroke-width="1.8" stroke-dasharray="9 6"/>
        <polygon points="32,9 51,20 51,44 32,55 13,44 13,20" fill="#0d2e22" stroke="#4ef29b" stroke-width="2"/>
        <circle class="pulse-core" cx="32" cy="32" r="12" fill="#17543c" stroke="#9cffc9" stroke-width="1.6"/>
        <path d="M32 24 V40 M24 32 H40" stroke="#d4ffea" stroke-width="3.6" stroke-linecap="round"/>
      </svg>`;
    }
    // V4.1 16 new Lv.6 branch silhouettes (distinct per branch!)
    const v41Art = {
      cluster: `<rect x="16" y="7" width="8" height="24" rx="3" fill="#3a2010" stroke="#ffb84d" stroke-width="1.6"/><rect x="28" y="4" width="8" height="27" rx="3" fill="#4f2910" stroke="#ffe09e" stroke-width="1.8"/><rect x="40" y="7" width="8" height="24" rx="3" fill="#3a2010" stroke="#ffb84d" stroke-width="1.6"/><path d="M12 28h40l-4 24H16Z" fill="#241510" stroke="#ffb84d" stroke-width="1.8"/><circle class="pulse-core" cx="32" cy="40" r="7" fill="#ffb84d"/>`,
      nuke: `<path d="M24 5h16l5 22H19Z" fill="#3d1410" stroke="#ff5238" stroke-width="2"/><path d="M14 27h36l6 24H8Z" fill="#241010" stroke="#ff8252" stroke-width="2"/><circle class="pulse-core" cx="32" cy="39" r="10" fill="#ff5238" stroke="#fff0b8" stroke-width="1.8"/><circle cx="32" cy="39" r="4" fill="#fff4cc"/>`,
      meltdown: `<polygon points="32,4 40,26 24,26" fill="#ff3b7f" stroke="#ffd4e5" stroke-width="1.6"/><polygon points="16,26 48,26 52,52 12,52" fill="#2e1022" stroke="#ff3b7f" stroke-width="2"/><circle class="pulse-core" cx="32" cy="39" r="9" fill="#ff3b7f" stroke="#ffffff" stroke-width="1.5"/>`,
      prism: `<g class="spin-slow"><polygon points="32,6 54,48 10,48" fill="none" stroke="#ff85d088" stroke-width="1.8"/></g><polygon points="32,12 50,46 14,46" fill="#2c1428" stroke="#ff85d0" stroke-width="2"/><circle class="pulse-core" cx="32" cy="34" r="7" fill="#ffd1ef"/>`,
      breaker: `<circle class="spin-slow" cx="32" cy="32" r="24" fill="none" stroke="#52b8ff88" stroke-width="2" stroke-dasharray="10 5"/><polygon points="32,10 50,32 32,54 14,32" fill="#102742" stroke="#52b8ff" stroke-width="2"/><path class="pulse-core" d="M34 18 L24 33 H32 L30 46 L40 31 H32 Z" fill="#b8ecff"/>`,
      storm: `<circle cx="32" cy="32" r="23" fill="#1b1438" stroke="#9c7bff" stroke-width="2"/><path class="pulse-core" d="M22 14 L34 26 L26 28 L42 46" fill="none" stroke="#e4d6ff" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="18" r="3" fill="#9c7bff"/><circle cx="50" cy="18" r="3" fill="#9c7bff"/><circle cx="50" cy="46" r="3" fill="#9c7bff"/><circle cx="14" cy="46" r="3" fill="#9c7bff"/>`,
      swarm: `<circle cx="32" cy="32" r="22" fill="#0d2e29" stroke="#2ee6b8" stroke-width="1.8"/><g class="spin-slow"><polygon points="32,6 37,16 27,16" fill="#7effdc"/><polygon points="56,32 46,37 46,27" fill="#7effdc"/><polygon points="32,58 27,48 37,48" fill="#7effdc"/><polygon points="8,32 18,27 18,37" fill="#7effdc"/></g><circle class="pulse-core" cx="32" cy="32" r="7" fill="#2ee6b8"/>`,
      support: `<polygon points="32,8 52,20 52,44 32,56 12,44 12,20" fill="#10362a" stroke="#7ef7b0" stroke-width="2"/><path d="M32 20V44 M20 32H44" stroke="#b8ffda" stroke-width="4" stroke-linecap="round"/><circle class="spin-slow" cx="32" cy="32" r="24" fill="none" stroke="#7ef7b0aa" stroke-width="1.5" stroke-dasharray="8 6"/>`,
      blackhole: `<circle class="spin-slow" cx="32" cy="32" r="25" fill="none" stroke="#c47dff" stroke-width="2" stroke-dasharray="14 6"/><circle cx="32" cy="32" r="16" fill="#1b092b" stroke="#e3b8ff" stroke-width="2"/><circle class="pulse-core" cx="32" cy="32" r="8" fill="#06020d" stroke="#c47dff" stroke-width="2.5"/>`,
      repulsor: `<circle class="pulse-core" cx="32" cy="32" r="24" fill="none" stroke="#6ec6ff88" stroke-width="2"/><circle cx="32" cy="32" r="16" fill="#0d2840" stroke="#6ec6ff" stroke-width="2"/><path d="M32 10 L38 18 H26 Z M54 32 L46 38 V26 Z M32 54 L26 46 H38 Z M10 32 L18 26 V38 Z" fill="#b8e6ff"/>`,
      mist: `<circle class="pulse-core" cx="32" cy="32" r="23" fill="#183310" stroke="#7ef53b" stroke-width="2"/><circle cx="24" cy="26" r="6" fill="#7ef53b88"/><circle cx="40" cy="28" r="5" fill="#7ef53baa"/><circle cx="32" cy="40" r="6.5" fill="#b8ff6b"/>`,
      corrosive: `<path d="M24 6h16v22H24Z" fill="#233b0c" stroke="#c9ff3b" stroke-width="1.8"/><path d="M14 28h36l-4 24H18Z" fill="#19290a" stroke="#c9ff3b" stroke-width="2"/><circle class="pulse-core" cx="32" cy="40" r="8" fill="#c9ff3b"/>`,
      overclock: `<g class="spin-slow"><polygon points="32,4 56,32 32,60 8,32" fill="none" stroke="#ffea6b" stroke-width="1.8"/></g><polygon points="32,12 50,32 32,52 14,32" fill="#332c0d" stroke="#ffea6b" stroke-width="2"/><circle class="pulse-core" cx="32" cy="32" r="8" fill="#fff4a3"/>`,
      focus: `<circle cx="32" cy="32" r="23" fill="#331f0a" stroke="#ffaa3b" stroke-width="2"/><polygon points="32,10 48,46 16,46" fill="#522f0c" stroke="#ffd280" stroke-width="2"/><circle class="pulse-core" cx="32" cy="35" r="7" fill="#ffe299"/>`,
      miner: `<polygon points="16,10 48,10 52,32 32,56 12,32" fill="#0d3328" stroke="#3cf2b5" stroke-width="2"/><path d="M22 22h20 M24 30h16 M27 38h10" stroke="#9effdf" stroke-width="2.4" stroke-linecap="round"/>`,
      smelter: `<rect x="12" y="14" width="40" height="38" rx="6" fill="#30230c" stroke="#ffd166" stroke-width="2"/><circle class="pulse-core" cx="32" cy="33" r="11" fill="#ff9e3b" stroke="#fff0b3" stroke-width="1.8"/>`,
    };
    return `${svgStart}${v41Art[branchId] || `<circle cx="32" cy="32" r="18" fill="#123846" stroke="#3fe0c4" stroke-width="2"/>`}</svg>`;
  }

  function moduleBaseSvg(type, className = 'slot-svg-base') {
    const color = MODULES[type]?.color || '#3fe0c4';
    const shapes = {
      torpedo: `<rect x="24" y="8" width="16" height="24" rx="4" fill="#2c1912" stroke="${color}" stroke-width="2"/><path d="M16 30h32l-4 22H20Z" fill="#1b1414" stroke="${color}" stroke-width="1.8"/><circle cx="32" cy="40" r="6" fill="${color}"/>`,
      laser: `<polygon points="32,8 46,48 18,48" fill="#281224" stroke="${color}" stroke-width="2"/><circle cx="32" cy="34" r="7" fill="${color}"/>`,
      emp: `<circle cx="32" cy="32" r="20" fill="#10223b" stroke="${color}" stroke-width="2"/><path d="M35 16 L24 33 H32 L29 48 L40 31 H32 Z" fill="#b8ddff"/>`,
      drone: `<circle cx="32" cy="32" r="18" fill="#0e2f2b" stroke="${color}" stroke-width="2"/><path d="M16 16l10 10 M48 16l-10 10 M16 48l10-10 M48 48l-10-10" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="32" r="6" fill="#b8fff0"/>`,
      gravity: `<circle cx="32" cy="32" r="20" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="10 5"/><circle cx="32" cy="32" r="11" fill="#1d1033" stroke="${color}" stroke-width="2"/><circle cx="32" cy="32" r="4.5" fill="#e6c8ff"/>`,
      acid: `<path d="M32 10 C42 24 48 32 48 40 A16 16 0 1 1 16 40 C16 32 22 24 32 10 Z" fill="#1a300e" stroke="${color}" stroke-width="2"/><circle cx="32" cy="40" r="6" fill="${color}"/>`,
      amplifier: `<polygon points="32,10 52,48 12,48" fill="#2e240c" stroke="${color}" stroke-width="2"/><circle cx="32" cy="36" r="6.5" fill="${color}"/>`,
      harvester: `<polygon points="18,12 46,12 48,30 32,52 16,30" fill="#0f3026" stroke="${color}" stroke-width="2"/><path d="M24 24h16 M27 33h10" stroke="#b8ffe6" stroke-width="2.4" stroke-linecap="round"/>`,
    };
    return `<svg class="${className}" style="--mod-color:${color}" viewBox="0 0 64 64" aria-hidden="true">${shapes[type] || `<circle cx="32" cy="32" r="16" fill="#123846" stroke="${color}" stroke-width="2"/>`}</svg>`;
  }

  let state = Storage.createDefaultState();
  let stats = computeLoadoutStats(state.loadout, state.maxPower, CORE_HP);
  let hasExistingSave = false;
  let directions = [];
  let positions = [];
  let beams = [];
  let slotViews = [];
  let trayViews = new Map();

  const enemies = [];
  const projectiles = [];
  const shotEffects = [];
  const shockwaves = [];
  const muzzleFlashes = [];
  const vortices = [];
  const acidPools = [];
  const bubbles = [];
  const enemyHits = new WeakMap();
  const flashTimers = new WeakMap();

  const discoveryQueue = [];
  let discoveryOpen = false;
  let nextWaveTotalWaitMs = 4500;
  let mapOpen = false;
  let mapCanDismiss = false;
  let mapScroll3D = null;
  let mobileMenuOpen = false;
  let nodeWavesRemaining = 0;
  let activeNodeMutator = null;
  let relicOnPicked = null;
  let chestAfterCallback = null;
  let armedBuildType = null;

  let pendingOffline = null;
  let selectedSlot = null;
  let branchListKey = null;
  let chestSelectedId = null;
  const seenIntelStages = [];
  let harvesterScrapAcc = 0;
  let outpostOpen = false;
  let outpostListBuilt = false;
  let codexOpen = false;
  let codexTab = 'towers';
  let metaState = Meta ? Meta.createDefaultMetaState() : null;
  let metaOpen = false;
  let metaTab = 'talents';
  let achToastQueue = [];
  let achToastTimer = null;
  let lastBreachCrystalKey = '';
  let priorityRowBuilt = false;
  let zoneBannerTimer = null;
  let initialized = false;
  let resettingSave = false;
  let currentWaveDef = null;
  let nextWaveAt = null;
  let simTimeMs = 0;
  let lastFrameNow = 0;
  let lastSaveNow = 0;
  let lastHitAt = -Infinity;
  let cryoTimerMs = 0;
  let shieldHp = 0;
  let shieldTimerMs = 0;
  let lastCountdownNum = 0;

  let width = 0;
  let height = 0;
  let drag = null;
  let hoverSlot = null;

  let threeStage = null;
  let stageAttempted = false;
  let stageContextLost = false;
  let threeActive = false;

  const stageState = {
    now: 0, dt: 0, phase: 'battle', replayProgress: 0, hpRatio: 1, dangerLevel: 0,
    beams, reducedMotion: false, replayBlip: { x: 0, y: 0 },
  };

  const iconSvg = (type) =>
    `<svg class="module-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${moduleIcons[type]}"/></svg>`;

  function addModuleSprite(container, type, className) {
    const fallback = container.querySelector('.module-icon');
    const sprite = new Image();
    sprite.className = className;
    sprite.alt = '';
    sprite.hidden = true;
    sprite.addEventListener('load', () => {
      if (fallback) fallback.style.display = 'none';
      sprite.hidden = false;
    }, { once: true });
    sprite.src = `art/sprite/${type}.png`;
    if (fallback) fallback.before(sprite);
    else container.prepend(sprite);
    return sprite;
  }

  function flash(element, className, duration) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    if (duration === undefined) return;
    clearTimeout(flashTimers.get(element));
    flashTimers.set(element, setTimeout(() => {
      element.classList.remove(className);
      flashTimers.delete(element);
    }, duration + 60));
  }

  function addEffect(className, duration) {
    const effect = document.createElement('span');
    effect.className = className;
    const fallback = setTimeout(cleanup, duration + 60);
    function cleanup() {
      clearTimeout(fallback);
      effect.remove();
    }
    effect.addEventListener('animationend', cleanup, { once: true });
    effect.addEventListener('animationcancel', cleanup, { once: true });
    fxLayer.append(effect);
    return effect;
  }

  function logThreat(message) {
    const entry = document.createElement('li');
    entry.textContent = message;
    threatLog.prepend(entry);
    while (threatLog.children.length > 5) threatLog.lastElementChild.remove();
  }

  function syncFlowUI() {
    const fs = flow.getState();
    game.dataset.flow = fs.phase;

    $('title-modal').hidden = fs.phase !== PHASES.TITLE;
    $('pause-modal').hidden = fs.phase !== PHASES.PAUSED;
    $('countdown-modal').hidden = fs.phase !== PHASES.RESUMING;

    if (fs.phase === PHASES.RESUMING) {
      if (fs.resumeSeconds !== lastCountdownNum && fs.resumeSeconds > 0) {
        lastCountdownNum = fs.resumeSeconds;
        const numEl = $('countdown-num');
        numEl.textContent = String(fs.resumeSeconds);
        flash(numEl, 'pop', 650);
        audio?.playCountdown(fs.resumeSeconds);
      }
    } else {
      lastCountdownNum = 0;
    }

    // Lock pause, speed & outpost buttons outside playing
    const pauseBtn = $('pause-btn');
    pauseBtn.disabled = fs.phase !== PHASES.PLAYING;
    pauseBtn.textContent = fs.phase === PHASES.PAUSED ? '已暂停' : '暂停';
    pauseBtn.setAttribute('aria-pressed', String(fs.phase === PHASES.PAUSED));
    $('speed-btn').disabled = !fs.canInteract;
    $('outpost-btn').disabled = !fs.canInteract;
    $('outpost-btn').setAttribute('aria-pressed', String(outpostOpen));
    $('codex-btn').disabled = fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING;
    const metaBtn = $('meta-btn');
    if (metaBtn) metaBtn.disabled = fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING;
    const mapBtn = $('map-btn');
    if (mapBtn) mapBtn.disabled = fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING || fs.phase === PHASES.TITLE;
    const mmBtn = $('mobile-menu-btn');
    if (mmBtn) mmBtn.disabled = fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING;
    $('reset-save').disabled = !fs.canInteract;
    if (!fs.canInteract && outpostOpen) {
      outpostOpen = false;
      $('outpost-drawer').hidden = true;
    }
    if ((fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING) && codexOpen) {
      codexOpen = false;
      $('codex-modal').hidden = true;
    }
    if ((fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING) && metaOpen) {
      metaOpen = false;
      $('meta-modal').hidden = true;
    }
    if ((fs.phase === PHASES.PAUSED || fs.phase === PHASES.RESUMING) && discoveryOpen) {
      discoveryOpen = false;
      $('discovery-modal').hidden = true;
    }
    syncBgmMood();
  }

  function applyZoneVisuals(waveNumber, announce = false) {
    const zone = Zones.getZoneForWave(waveNumber);
    game.dataset.zone = zone.id;
    game.style.setProperty('--zone-accent', zone.accent);
    game.style.setProperty('--zone-tint', zone.tint);
    $('zone-badge').textContent = `${zone.name} · ${zone.depth}`;
    $('stat-zone').textContent = `${zone.name} ${zone.depth}`;
    $('stat-zone-mod').textContent = zone.modifierLabel;
    if (announce) {
      const banner = $('zone-banner');
      $('zone-banner-title').textContent = `深度下潜 · ${zone.depth} ${zone.name}`;
      $('zone-banner-sub').textContent = zone.modifierLabel;
      banner.hidden = false;
      clearTimeout(zoneBannerTimer);
      zoneBannerTimer = setTimeout(() => { banner.hidden = true; }, 4200);
      logThreat(`🌊 进入新海域【${zone.name} · ${zone.depth}】${zone.modifierLabel}`);
      audio?.playWaveStart(true);
    }
  }

  function syncBaseTierVisual(animate = false) {
    const baseEl = $('base-structure');
    if (!baseEl) return;
    const tier = state.baseTier || 1;
    baseEl.dataset.tier = String(tier);
    if (animate && !motion.matches) {
      flash(baseEl, 'base-expanding', 780);
      shockwaves.push({
        x: 0, y: 0,
        maxRadius: tier === 3 ? 210 : 155,
        color: tier === 3 ? '#ffd166' : '#3fe0c4',
        createdAt: simTimeMs,
        expiresAt: simTimeMs + 560,
      });
    }
  }

  function renderOutpostModal() {
    if (!outpostOpen) return;
    $('outpost-scrap').textContent = `⚙ ${numFmt.format(state.scrap)}`;
    const list = $('outpost-list');
    const kinds = ['base', 'slots', 'power', 'firepower', 'salvage', 'hull'];
    if (!outpostListBuilt) {
      outpostListBuilt = true;
      list.replaceChildren();
      for (const kind of kinds) {
        const def = OUTPOST_UPGRADES[kind];
        const row = document.createElement('div');
        row.className = 'outpost-row';
        row.dataset.kind = kind;
        row.innerHTML = `
          <div class="outpost-row-info">
            <div class="outpost-row-title">
              <strong>${def.name}</strong>
              <span class="outpost-row-lv"></span>
            </div>
            <p class="outpost-row-desc">${def.detail}</p>
          </div>
          <button type="button" class="primary outpost-buy-btn"></button>`;
        row.querySelector('.outpost-buy-btn').addEventListener('click', () => buyOutpostUpgrade(kind));
        list.append(row);
      }
    }

    const slotCheck = canPurchaseOutpostUpgrade(state, 'slots');
    const needBase = slotCheck.reason === 'need_base_expansion';

    for (const row of list.children) {
      const kind = row.dataset.kind;
      const def = OUTPOST_UPGRADES[kind];
      const lvEl = row.querySelector('.outpost-row-lv');
      const descEl = row.querySelector('.outpost-row-desc');
      const btn = row.querySelector('.outpost-buy-btn');
      const tier = state.baseTier || 1;
      const cap = getSlotCapacityForTier(tier);

      row.classList.toggle('highlight', kind === 'base' && needBase);

      if (kind === 'base') {
        const tierLabel = tier === 1 ? '内层 (3槽)' : tier === 2 ? '中层 (7槽)' : '外层 (13槽)';
        lvEl.textContent = `${tier}/${MAX_BASE_TIER} · ${tierLabel}`;
        descEl.textContent = tier === 1
          ? '扩建中层甲板（解锁 +4 槽位区域）'
          : tier === 2
            ? '扩建外层要塞（解锁 +6 槽位区域）'
            : '三层深渊要塞已全部竣工';
      } else if (kind === 'slots') {
        lvEl.textContent = `${state.maxSlots} / ${cap} 舱`;
        descEl.textContent = state.maxSlots < cap
          ? `当前甲板还可开辟 ${cap - state.maxSlots} 个槽位`
          : tier < MAX_BASE_TIER
            ? '当前甲板已满，请先执行「基地扩建」'
            : '全部 13 个三环槽位已开辟';
      } else if (kind === 'power') {
        lvEl.textContent = `${state.maxPower} / ${def.max} ⚡`;
      } else {
        lvEl.textContent = `Lv.${state.tech?.[kind] ?? 0} / ${def.max}`;
      }

      const check = canPurchaseOutpostUpgrade(state, kind);
      if (check.reason === 'maxed') {
        btn.textContent = '已满级';
        btn.disabled = true;
      } else if (check.reason === 'need_base_expansion') {
        btn.textContent = '需先扩建基地';
        btn.disabled = true;
      } else {
        const label = kind === 'base' ? '扩建' : kind === 'slots' ? '开辟' : '升级';
        btn.textContent = `${label} ⚙${numFmt.format(check.cost)}`;
        btn.disabled = !check.ok || !flow.getState().canInteract;
      }
    }
  }

  function buyOutpostUpgrade(kind) {
    if (!flow.getState().canInteract) return;
    const res = applyOutpostUpgrade(state, kind);
    if (!res.ok) return;
    const prevSlots = state.maxSlots;
    const prevTier = state.baseTier || 1;
    state = res.state;
    syncStats(true);

    if ((state.baseTier || 1) !== prevTier) {
      syncBaseTierVisual(true);
      recomputeGeometry();
      audio?.unlock();
      audio?.playEvolve('beacon');
      const ringName = state.baseTier === 2 ? '中层甲板（+4 槽位区）' : '外层要塞（+6 槽位区）';
      logThreat(`🏗 基地扩建完成！解锁${ringName}，现在可开辟新槽位`);
      recordMetaProgress({ baseTier: state.baseTier });
    } else if (state.maxSlots !== prevSlots) {
      buildSlotsAndTray();
      renderSlots();
      const newest = slotViews[state.maxSlots - 1]?.element;
      if (newest && !motion.matches) flash(newest, 'slot-new', 480);
      audio?.unlock();
      audio?.playUpgrade(5);
      logThreat(`⚙ 新槽位已开辟！当前共 ${state.maxSlots} 个防御舱位`);
    } else {
      audio?.unlock();
      audio?.playUpgrade(3);
      logThreat(`⚙ 基地强化完成：${OUTPOST_UPGRADES[kind].name}`);
    }

    renderOutpostModal();
    renderHud();
    persistNow();
  }

  function getMetaBonuses() {
    if (!Meta || !metaState) {
      return { startScrapBonus: 0, basePowerBonus: 0, damageMult: 1, coreHpMult: 1, coreRegenMult: 1, chestRerolls: 0 };
    }
    return Meta.computeTalentBonuses(metaState.talents);
  }

  function ensureExpedition() {
    if (!Expedition || !state) return null;
    if (!state.expedition || !state.expedition.map || !Array.isArray(state.expedition.map.nodes)) {
      state.expedition = Expedition.createExpeditionState();
    }
    return state.expedition;
  }

  function getRelicBonuses() {
    if (!Relics || !state?.expedition?.relics) {
      return {
        sonarArmorShred: 0, outerFireRateBonus: 0, cryoShellFreezeMs: 0, scrapBonus: 0,
        powerBonus: 0, coreHpMult: 1, coreRegenMult: 1, critChanceBonus: 0, critMultBonus: 0,
        skillCooldownMult: 1, rangeMult: 1, detectRadiusMult: 1, overclockCostMult: 1,
        overclockDurationBonusMs: 0, thornsBonus: 0, crystalMult: 1,
      };
    }
    return Relics.computeRelicBonuses(state.expedition.relics);
  }

  function isMobileLandscape() {
    return window.innerWidth > window.innerHeight && window.innerHeight <= 560;
  }

  function isMobileViewport() {
    return isMobileLandscape() || window.innerWidth < 768;
  }

  function isHorizontalMapMode() {
    return isMobileLandscape();
  }

  let rotateNudgeDismissed = false;
  try {
    rotateNudgeDismissed = sessionStorage.getItem('abyss07_rotate_nudge_dismissed') === '1';
  } catch { /* ignore storage restrictions */ }

  function syncRotateNudge() {
    const nudge = $('rotate-nudge');
    if (!nudge) return;
    const isPortraitPhone = window.innerHeight > window.innerWidth && window.innerWidth <= 600;
    nudge.hidden = rotateNudgeDismissed || !isPortraitPhone;
  }

  let relicDossierPausedBattle = false;

  function openRelicDossierModal(focusRelicId = null) {
    const modalEl = $('relic-dossier-modal');
    const listEl = $('relic-dossier-list');
    if (!modalEl || !listEl || !Relics) return;
    const ids = state?.expedition?.relics || [];
    if (ids.length === 0) return;
    const ordered = focusRelicId && ids.includes(focusRelicId)
      ? [focusRelicId, ...ids.filter((id) => id !== focusRelicId)]
      : ids;
    listEl.replaceChildren();
    for (const id of ordered) {
      const r = Relics.getRelic(id);
      if (!r) continue;
      const row = document.createElement('div');
      row.className = `relic-dossier-row ${r.rarity}`;
      row.innerHTML = `<span class="relic-dossier-icon" aria-hidden="true">${r.icon}</span><div class="relic-dossier-copy"><strong>${r.name}</strong><p>${r.desc}</p></div>`;
      listEl.append(row);
    }
    relicDossierPausedBattle = flow.getState().phase === PHASES.PLAYING;
    if (relicDossierPausedBattle) {
      flow.openModal();
      syncFlowUI();
    }
    modalEl.hidden = false;
    $('relic-dossier-heading')?.focus({ preventScroll: true });
    audio?.playUiClick();
  }

  function closeRelicDossierModal() {
    const modalEl = $('relic-dossier-modal');
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    audio?.playUiClick();
    if (relicDossierPausedBattle && flow.getState().phase === PHASES.MODAL) {
      relicDossierPausedBattle = false;
      flow.closeModal();
      syncFlowUI();
    }
  }

  $('relic-dossier-close')?.addEventListener('click', closeRelicDossierModal);
  $('relic-dossier-modal')?.addEventListener('click', (e) => {
    if (e.target === $('relic-dossier-modal')) closeRelicDossierModal();
  });

  function renderRelicStrip(containerEl) {
    if (!containerEl || !Relics) return;
    const ids = state?.expedition?.relics || [];
    containerEl.replaceChildren();
    if (ids.length === 0) {
      if (containerEl.id === 'hud-relics' || (containerEl.id === 'map-relics' && isMobileViewport())) {
        containerEl.hidden = true;
      } else {
        containerEl.hidden = false;
        containerEl.innerHTML = '<span class="relic-chip">尚未装备深海遗物 · 击败精英或探索异常获取</span>';
      }
      return;
    }
    containerEl.hidden = false;
    for (const id of ids) {
      const r = Relics.getRelic(id);
      if (!r) continue;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `relic-chip ${r.rarity}`;
      chip.title = `${r.name}：${r.desc}（点击查看详情）`;
      chip.textContent = `${r.icon} ${r.name}`;
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        openRelicDossierModal(id);
      });
      containerEl.append(chip);
    }
  }

  function syncRelicHud() {
    renderRelicStrip($('hud-relics'));
    renderRelicStrip($('map-relics'));
  }

  function equipRelic(relicId) {
    if (!Relics || !Relics.isValidRelic(relicId)) return false;
    const exp = ensureExpedition();
    if (!exp) return false;
    if (!exp.relics.includes(relicId)) {
      exp.relics = [...exp.relics, relicId];
      if (relicId === 'reactor_core') {
        state.maxPower = Math.min(Engine.MAX_POWER, state.maxPower + 2);
      }
      const r = Relics.getRelic(relicId);
      logThreat(`🔮 获得深海遗物【${r.icon} ${r.name}】· ${r.desc}`);
      syncStats(true);
      syncRelicHud();
      renderHud();
      persistNow();
      return true;
    }
    return false;
  }

  function openRelicModal(kickerText, onPicked) {
    if (!Relics) {
      onPicked?.();
      return false;
    }
    const exp = ensureExpedition();
    const choices = Relics.drawRelicChoices(exp?.relics || [], 3);
    if (choices.length === 0) {
      state.scrap += 120;
      logThreat('🔮 全部深海遗物已收集！转化为 ⚙ +120 残骸');
      onPicked?.();
      return false;
    }
    relicOnPicked = onPicked || null;
    if (flow.getState().phase !== PHASES.MODAL) flow.openModal();
    syncFlowUI();
    $('relic-kicker').textContent = kickerText || '☠️ 精英战利品 · 深海遗物';
    const box = $('relic-choices');
    box.replaceChildren();
    for (const id of choices) {
      const r = Relics.getRelic(id);
      if (!r) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `relic-pick-btn rarity-${r.rarity}`;
      btn.innerHTML = `<span class="relic-pick-icon">${r.icon}</span><strong>${r.name}</strong><small>${r.desc}</small>`;
      btn.addEventListener('click', () => {
        audio?.unlock();
        audio?.playEvolve('beacon');
        equipRelic(id);
        $('relic-modal').hidden = true;
        const cb = relicOnPicked;
        relicOnPicked = null;
        if (cb) cb();
        else openMapModal(false);
      });
      box.append(btn);
    }
    $('relic-modal').hidden = false;
    $('relic-heading').focus({ preventScroll: true });
    audio?.playEvolve('beacon');
    return true;
  }

  function upgradeRandomTowerFree() {
    const candidates = state.loadout.filter((m) => m && m.level < MAX_LEVEL - 1);
    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    picked.level += 1;
    syncStats(true);
    renderSlots();
    return MODULES[picked.type]?.name || picked.type;
  }

  function openRestModal() {
    if (flow.getState().phase !== PHASES.MODAL) flow.openModal();
    syncFlowUI();
    const box = $('rest-choices');
    box.replaceChildren();
    const canUpgradeAny = state.loadout.some((m) => m && m.level < MAX_LEVEL - 1);
    const canAddPower = state.maxPower < Engine.MAX_POWER;
    const options = [
      {
        label: '🛠️ 紧急修核（回复 45% 核心完整度）',
        hint: `当前完整度 ${percent.format(state.hp / stats.maxHp)}`,
        disabled: false,
        run: () => {
          const heal = Math.round(stats.maxHp * 0.45);
          state.hp = Math.min(stats.maxHp, state.hp + heal);
          logThreat(`🛠️ 维修站紧急修核 · 回复 +${heal} 完整度`);
        },
      },
      {
        label: '⚡ 前哨锻造（免费升级随机 1 座防御塔 +1 级）',
        hint: canUpgradeAny ? '不消耗任何残骸，直接强化防线核心火力' : '暂无可免费升级的防御塔（改为获得 +90 残骸）',
        disabled: false,
        run: () => {
          const name = upgradeRandomTowerFree();
          if (name) logThreat(`⚡ 维修站免费锻造：【${name}】升至更高等级！`);
          else {
            state.scrap += 90;
            logThreat('⚡ 维修站补给拆解 · 获得 ⚙ +90 残骸');
          }
        },
      },
      {
        label: '🔋 反应堆扩容（永久 +2⚡ 电力上限）',
        hint: canAddPower ? `当前电力上限 ${state.maxPower}⚡ → ${Math.min(Engine.MAX_POWER, state.maxPower + 2)}⚡` : '电力已达上限（改为获得 +100 残骸）',
        disabled: false,
        run: () => {
          if (state.maxPower < Engine.MAX_POWER) {
            state.maxPower = Math.min(Engine.MAX_POWER, state.maxPower + 2);
            syncStats(true);
            logThreat(`🔋 维修站扩容成功 · 电力上限提升至 ${state.maxPower}⚡`);
          } else {
            state.scrap += 100;
            logThreat('🔋 反应堆过剩能量回收 · 获得 ⚙ +100 残骸');
          }
        },
      },
    ];
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'event-choice-btn';
      btn.disabled = opt.disabled;
      btn.innerHTML = `<strong>${opt.label}</strong><small>${opt.hint}</small>`;
      btn.addEventListener('click', () => {
        audio?.unlock();
        audio?.playUpgrade(4);
        opt.run();
        $('rest-modal').hidden = true;
        const comp = Expedition.completeActiveNode(state.expedition);
        if (comp.ok) state.expedition = comp.state;
        renderHud();
        persistNow();
        openMapModal(false);
      });
      box.append(btn);
    }
    $('rest-modal').hidden = false;
    $('rest-heading').focus({ preventScroll: true });
  }

  function openEventModal() {
    if (!Relics) {
      openMapModal(false);
      return;
    }
    const exp = ensureExpedition();
    const ev = Relics.drawEvent(exp.seenEvents || []);
    if (!exp.seenEvents.includes(ev.id)) exp.seenEvents = [...exp.seenEvents, ev.id];
    if (flow.getState().phase !== PHASES.MODAL) flow.openModal();
    syncFlowUI();

    $('event-icon').textContent = ev.icon;
    $('event-title').textContent = ev.title;
    $('event-story').textContent = ev.story;
    $('event-result').hidden = true;
    const choicesEl = $('event-choices');
    choicesEl.hidden = false;
    choicesEl.replaceChildren();

    for (const ch of ev.choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'event-choice-btn';
      const eff = ch.effect || {};
      let disabled = false;
      if (eff.kind === 'sacrifice_for_relic' && !state.loadout.some(Boolean)) disabled = true;
      if (eff.kind === 'buy_relic' && state.scrap < (eff.cost || 110)) disabled = true;
      btn.disabled = disabled;
      btn.innerHTML = `<strong>${ch.label}</strong><small>${ch.hint}</small>`;
      btn.addEventListener('click', () => {
        audio?.unlock();
        audio?.playUiClick();
        let outcome = '你平稳驶离了这片异常海域。';
        const dmgCore = (ratio) => {
          const loss = Math.max(1, Math.round(stats.maxHp * ratio));
          state.hp = Math.max(1, state.hp - loss);
          return loss;
        };
        if (eff.kind === 'sacrifice_for_relic') {
          const placed = state.loadout.map((m, idx) => (m ? idx : -1)).filter((i) => i >= 0);
          if (placed.length > 0) {
            const dropSlot = placed[Math.floor(Math.random() * placed.length)];
            const lostName = MODULES[state.loadout[dropSlot].type]?.name || '防御塔';
            state.loadout[dropSlot] = null;
            syncStats(true);
            renderSlots();
            const picked = Relics.drawRelicChoices(exp.relics, 1)[0];
            if (picked) {
              equipRelic(picked);
              const r = Relics.getRelic(picked);
              outcome = `祭坛吞噬了【${lostName}】，赐予你深海遗物【${r.icon} ${r.name}】（${r.desc}）！`;
            } else {
              state.scrap += 140;
              outcome = `祭坛吞噬了【${lostName}】，回报了 ⚙ +140 残骸！`;
            }
          }
        } else if (eff.kind === 'hp_for_upgrade') {
          const loss = dmgCore(eff.hpRatio || 0.25);
          const upName = upgradeRandomTowerFree();
          outcome = upName
            ? `核心承受 −${loss} 损伤，强融使【${upName}】免费升至下一级！`
            : `核心承受 −${loss} 损伤，但无可升级防御塔，回收 ⚙ +90 残骸。`;
          if (!upName) state.scrap += 90;
        } else if (eff.kind === 'scrap_for_hp') {
          const loss = dmgCore(eff.hpRatio || 0.18);
          state.scrap += eff.scrap || 100;
          outcome = `强行打捞获得 ⚙ +${eff.scrap || 100} 残骸，核心受损 −${loss}。`;
        } else if (eff.kind === 'heal') {
          const heal = Math.round(stats.maxHp * (eff.hpRatio || 0.25));
          state.hp = Math.min(stats.maxHp, state.hp + heal);
          outcome = `核心修复 +${heal} 完整度，状态回稳。`;
        } else if (eff.kind === 'power_for_hp') {
          const loss = dmgCore(eff.hpRatio || 0.22);
          state.maxPower = Math.min(Engine.MAX_POWER, state.maxPower + (eff.power || 2));
          syncStats(true);
          outcome = `并网成功！电力上限提升至 ${state.maxPower}⚡，核心承受 −${loss} 过载损伤。`;
        } else if (eff.kind === 'gain_crystals') {
          if (Meta && metaState) {
            const g = Meta.grantCrystals(metaState, eff.crystals || 15, Date.now());
            metaState = g.state;
            persistMetaNow();
          }
          outcome = `成功萃取 💎 +${eff.crystals || 15} 深渊结晶！`;
        } else if (eff.kind === 'buy_relic') {
          state.scrap -= eff.cost || 110;
          const picked = Relics.drawRelicChoices(exp.relics, 1)[0];
          if (picked) {
            equipRelic(picked);
            const r = Relics.getRelic(picked);
            outcome = `支付 ⚙ ${eff.cost || 110}，购得遗物【${r.icon} ${r.name}】！`;
          } else {
            state.scrap += eff.cost || 110;
            outcome = '黑市已无新遗物，退还全部残骸。';
          }
        } else if (eff.kind === 'unlock_tower_or_scrap') {
          const locked = Chest.getLockedPool(CHEST_POOL_MODULES, state.unlockedModules);
          if (locked.length > 0) {
            const choices = Chest.drawChestChoices(CHEST_POOL_MODULES, state.unlockedModules, 2);
            $('event-modal').hidden = true;
            const comp = Expedition.completeActiveNode(state.expedition);
            if (comp.ok) state.expedition = comp.state;
            state.pendingChest = { stage: exp.act, choices, rerollsLeft: getMetaBonuses().chestRerolls };
            chestAfterCallback = () => openMapModal(false);
            persistNow();
            openChestModal(state.pendingChest);
            return;
          }
          state.scrap += eff.scrap || 100;
          outcome = `全塔蓝图已集齐，改为拆解获得 ⚙ +${eff.scrap || 100} 残骸！`;
        } else if (eff.kind === 'gain_scrap') {
          state.scrap += eff.scrap || 85;
          outcome = `整箱拆解完成，获得 ⚙ +${eff.scrap || 85} 残骸。`;
        } else if (eff.kind === 'heal_and_scrap') {
          const heal = Math.round(stats.maxHp * (eff.hpRatio || 0.25));
          state.hp = Math.min(stats.maxHp, state.hp + heal);
          state.scrap += eff.scrap || 60;
          outcome = `热能修复 +${heal} 完整度，并采集 ⚙ +${eff.scrap || 60} 残骸。`;
        } else if (eff.kind === 'crystals_for_hp') {
          const loss = dmgCore(eff.hpRatio || 0.20);
          if (Meta && metaState) {
            const g = Meta.grantCrystals(metaState, eff.crystals || 24, Date.now());
            metaState = g.state;
            persistMetaNow();
          }
          outcome = `深入喷口萃取 💎 +${eff.crystals || 24} 深渊结晶，核心高温受损 −${loss}。`;
        } else if (eff.kind === 'free_upgrade_or_scrap') {
          const upName = upgradeRandomTowerFree();
          if (upName) outcome = `解码蓝图生效，【${upName}】免费升至更高等级！`;
          else {
            state.scrap += eff.scrap || 90;
            outcome = `数据转化为 ⚙ +${eff.scrap || 90} 残骸。`;
          }
        } else if (eff.kind === 'relic_for_hp') {
          const loss = dmgCore(eff.hpRatio || 0.15);
          const picked = Relics.drawRelicChoices(exp.relics, 1)[0];
          if (picked) {
            equipRelic(picked);
            const r = Relics.getRelic(picked);
            outcome = `取走遗物【${r.icon} ${r.name}】，核心承受 −${loss} 压差冲击！`;
          } else {
            state.scrap += 110;
            outcome = `密室已无新遗物，带走 ⚙ +110 残骸（核心受损 −${loss}）。`;
          }
        } else if (eff.kind === 'crystals_and_scrap') {
          if (Meta && metaState) {
            const g = Meta.grantCrystals(metaState, eff.crystals || 15, Date.now());
            metaState = g.state;
            persistMetaNow();
          }
          state.scrap += eff.scrap || 50;
          outcome = `扫描铭文获得 💎 +${eff.crystals || 15} 深渊结晶与 ⚙ +${eff.scrap || 50} 残骸。`;
        }

        logThreat(`❓ ${ev.title}：${outcome}`);
        choicesEl.hidden = true;
        $('event-result-text').textContent = outcome;
        $('event-result').hidden = false;
        renderHud();
        persistNow();
      });
      choicesEl.append(btn);
    }

    $('event-modal').hidden = false;
    $('event-title').focus({ preventScroll: true });
  }

  function renderMapModal() {
    const exp = ensureExpedition();
    if (!exp) return;
    const horizontal = isHorizontalMapMode();
    const wrap = $('scroll-wrap');
    if (wrap) wrap.classList.toggle('horizontal-scroll', horizontal);

    const actMeta = Expedition.ACT_META[Math.max(0, Math.min(3, exp.act - 1))] || Expedition.ACT_META[0];
    $('map-act-kicker').textContent = `第 ${exp.act} 海域 · ${actMeta.name} ${actMeta.depth}`;
    $('map-close').hidden = !mapCanDismiss;
    renderRelicStrip($('map-relics'));

    const selectable = new Set(Expedition.getSelectableNodeIds(exp));
    const completed = new Set(exp.completedNodes || []);
    const nodeById = new Map(exp.map.nodes.map((n) => [n.id, n]));

    // Draw glowing deep-sea holographic sonar curves & depth ruler (100% single-view fit, zero scroll!)
    const svg = $('map-svg');
    const W = horizontal ? 840 : 660;
    const H = horizontal ? 360 : 680;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const getNormPos = (node) => {
      if (horizontal) {
        // Spread [0.17..0.83] cleanly across [0.17..0.83] of map height so 3 rows never overlap even in short WeChat webviews
        const normLane = Math.max(0, Math.min(1, (node.x - 0.17) / 0.66));
        return {
          nx: 0.08 + node.row * 0.168,
          ny: 0.19 + normLane * 0.62,
        };
      }
      return {
        nx: node.x,
        ny: 0.075 + node.row * 0.163,
      };
    };

    let lines = '';
    if (horizontal) {
      for (let r = 0; r < 6; r++) {
        const rx = (0.08 + r * 0.168) * W;
        const tag = r === 5 ? 'BOSS' : `L${r + 1}`;
        lines += `<line x1="${rx.toFixed(1)}" y1="26" x2="${rx.toFixed(1)}" y2="${H - 14}" stroke="rgba(63,224,196,0.12)" stroke-width="1" stroke-dasharray="3 6"/>`;
        lines += `<text x="${rx.toFixed(1)}" y="18" text-anchor="middle" fill="rgba(120,224,212,0.78)" font-family="monospace" font-size="11" font-weight="800">${tag}</text>`;
      }
    } else {
      for (let r = 0; r < 6; r++) {
        const ry = (0.075 + r * 0.163) * H;
        const tag = r === 5 ? 'BOSS' : `L${r + 1}`;
        lines += `<line x1="48" y1="${ry.toFixed(1)}" x2="${W - 24}" y2="${ry.toFixed(1)}" stroke="rgba(63,224,196,0.12)" stroke-width="1" stroke-dasharray="3 6"/>`;
        lines += `<text x="14" y="${(ry + 4).toFixed(1)}" fill="rgba(120,224,212,0.72)" font-family="monospace" font-size="11" font-weight="800">${tag}</text>`;
      }
    }

    for (const node of exp.map.nodes) {
      const p1 = getNormPos(node);
      const x1 = p1.nx * W;
      const y1 = p1.ny * H;
      for (const nextId of node.next || []) {
        const dst = nodeById.get(nextId);
        if (!dst) continue;
        const p2 = getNormPos(dst);
        const x2 = p2.nx * W;
        const y2 = p2.ny * H;
        const isHot = (node.id === exp.currentNodeId && selectable.has(dst.id));
        const isDone = completed.has(node.id) && completed.has(dst.id);
        const stroke = isHot ? '#ffd166' : isDone ? '#3fe0c4' : 'rgba(92, 198, 210, 0.30)';
        const width = isHot ? 3.4 : isDone ? 2.8 : 1.8;
        const dash = isHot ? '8 5' : isDone ? 'none' : '5 5';
        if (horizontal) {
          const midX = (x1 + x2) / 2;
          lines += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
        } else {
          const midY = (y1 + y2) / 2;
          lines += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
        }
      }
    }
    svg.innerHTML = lines;

    // Render interactive node buttons with generous spacing
    const nodesEl = $('map-nodes');
    nodesEl.replaceChildren();
    for (const node of exp.map.nodes) {
      const typeDef = Expedition.NODE_TYPES[node.type] || Expedition.NODE_TYPES.combat;
      const isSel = selectable.has(node.id);
      const isVis = completed.has(node.id);
      const isAct = exp.activeNodeId === node.id;
      const { nx, ny } = getNormPos(node);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `map-node-btn type-${node.type}${isSel ? ' selectable' : isVis ? ' visited' : isAct ? ' visited' : ' locked'}`;
      btn.style.left = `${(nx * 100).toFixed(2)}%`;
      btn.style.top = `${(ny * 100).toFixed(2)}%`;
      btn.disabled = !isSel;
      const mutNote = node.mutator ? ` · ${node.mutator.name}(${node.mutator.desc})` : '';
      btn.title = `${typeDef.name}：${typeDef.desc}${mutNote}`;
      btn.innerHTML = `${typeDef.icon}<span class="node-label">${typeDef.name}</span>`;
      if (isSel) {
        btn.addEventListener('click', () => enterExpeditionNode(node.id));
      }
      nodesEl.append(btn);
    }

    if (exp.victory) {
      $('map-hint').textContent = '🏆 恭喜通关四海域深渊远征！可点击「新开一局」挑战更高难度！';
    } else if (mapCanDismiss) {
      $('map-hint').textContent = '当前战斗进行中，关闭航路图可继续作战（支持查看已装备遗物）';
    } else {
      $('map-hint').textContent = '点击金色闪烁的声呐节点，选择你的下一条下潜航线';
    }
  }

  function startMapScroll3D() {
    if (motion.matches || !window.AbyssMapScroll3D) return;
    const canvas = $('map-scroll-3d');
    const wrap = $('scroll-wrap');
    const sheet = wrap?.querySelector('.scroll-sheet');
    if (!canvas || !wrap) return;
    const horizontal = isHorizontalMapMode();
    if (!mapScroll3D) {
      mapScroll3D = window.AbyssMapScroll3D.createMapScrollStage(canvas, {
        onPose: ({ rotXDeg, rotYDeg, sheetPxW, sheetPxH }) => {
          if (!sheet) return;
          sheet.style.setProperty('--scroll-rx', `${rotXDeg.toFixed(2)}deg`);
          sheet.style.setProperty('--scroll-ry', `${rotYDeg.toFixed(2)}deg`);
          if (sheetPxW && sheetPxH) {
            const wPad = isHorizontalMapMode() ? 0.95 : 0.94;
            const hPad = isHorizontalMapMode() ? 0.94 : 0.92;
            sheet.style.setProperty('--scroll-w', `${Math.round(sheetPxW * wPad)}px`);
            sheet.style.setProperty('--scroll-h', `${Math.round(sheetPxH * hPad)}px`);
          }
        },
      });
    }
    if (mapScroll3D) {
      mapScroll3D.setOrientation?.(horizontal);
      mapScroll3D.resize(wrap.clientWidth || 840, wrap.clientHeight || 720);
      mapScroll3D.startUnroll();
    }
  }

  function openMapModal(canDismiss = false) {
    if (!Expedition) return false;
    ensureExpedition();
    mapCanDismiss = Boolean(canDismiss);
    mapOpen = true;
    lastMapHorizontal = isHorizontalMapMode();
    clearDrag();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    renderSlots();
    renderInspector();
    if (flow.getState().phase !== PHASES.MODAL) flow.openModal();
    syncFlowUI();
    renderMapModal();
    $('map-modal').hidden = false;
    startMapScroll3D();
    $('map-heading').focus({ preventScroll: true });
    return true;
  }

  function closeMapModal() {
    if (!mapOpen || !mapCanDismiss) return;
    mapOpen = false;
    mapScroll3D?.stop();
    $('map-modal').hidden = true;
    audio?.playUiClick();
    if (flow.getState().phase === PHASES.MODAL) {
      flow.closeModal();
      if (flow.getState().phase === PHASES.PLAYING) {
        flow.pause();
        flow.resume();
        lastFrameNow = performance.now();
      }
      syncFlowUI();
      renderHud();
    }
  }

  function enterExpeditionNode(nodeId) {
    const exp = ensureExpedition();
    if (!exp) return;
    const res = Expedition.enterNode(exp, nodeId);
    if (!res.ok) return;
    state.expedition = res.state;
    const node = res.node;
    mapOpen = false;
    mapScroll3D?.stop();
    $('map-modal').hidden = true;
    audio?.unlock();
    audio?.playUiClick();
    persistNow();

    if (node.type === 'event') {
      openEventModal();
      return;
    }
    if (node.type === 'rest') {
      openRestModal();
      return;
    }
    if (node.type === 'supply') {
      const comp = Expedition.completeActiveNode(state.expedition);
      if (comp.ok) state.expedition = comp.state;
      const locked = Chest.getLockedPool(CHEST_POOL_MODULES, state.unlockedModules);
      if (locked.length > 0) {
        const choices = Chest.drawChestChoices(CHEST_POOL_MODULES, state.unlockedModules, 2);
        state.pendingChest = { stage: node.act, choices, rerollsLeft: getMetaBonuses().chestRerolls };
        chestAfterCallback = () => openMapModal(false);
        persistNow();
        openChestModal(state.pendingChest);
      } else {
        openRelicModal('🎁 沉船军火库 · 深海遗物', () => openMapModal(false));
      }
      return;
    }

    // Combat / Elite / Boss node
    const range = Expedition.getWaveRangeForNode(node);
    state.wave = range.startWave;
    if (state.wave > state.bestWave) state.bestWave = state.wave;
    nodeWavesRemaining = range.count;
    activeNodeMutator = node.mutator || null;
    currentWaveDef = null;
    nextWaveAt = null;
    enemies.length = 0;
    projectiles.length = 0;
    ensureExpedition();
    syncRelicHud();
    applyZoneVisuals(state.wave, false);
    if (activeNodeMutator) {
      logThreat(`☠️ 精英伏击词条【${activeNodeMutator.name}】：${activeNodeMutator.desc}`);
    }
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    spawnWave(state.wave);
    persistNow();
  }

  function finishExpeditionCombatNode() {
    const exp = ensureExpedition();
    if (!exp || !exp.activeNodeId) return false;
    const comp = Expedition.completeActiveNode(exp);
    if (!comp.ok) return false;
    state.expedition = comp.state;
    const node = comp.completedNode;
    activeNodeMutator = null;
    currentWaveDef = null;
    nextWaveAt = null;
    const diff = getCurrentDifficulty();
    const rb = getRelicBonuses();

    if (node.type === 'elite') {
      if (Meta && metaState) {
        const gained = Math.max(1, Math.round(14 * diff.crystalMult * rb.crystalMult));
        metaState = Meta.grantCrystals(metaState, gained, Date.now()).state;
        logThreat(`☠️ 精英伏击清剿！结算 💎 +${gained} 深渊结晶`);
      }
      recordMetaProgress({ wave: state.wave });
      persistNow();
      openRelicModal('☠️ 精英战利品 · 选择深海遗物', () => openMapModal(false));
      return true;
    }

    if (node.type === 'boss') {
      if (Meta && metaState) {
        const baseCrys = Meta.computeStageClearCrystals(node.act, state.difficulty);
        const gained = Math.max(1, Math.round(baseCrys * rb.crystalMult));
        metaState = Meta.grantCrystals(metaState, gained, Date.now()).state;
        logThreat(`👑 第 ${node.act} 海域主宰击败！结算 💎 +${gained} 深渊结晶！`);
      }
      recordMetaProgress({
        wave: state.wave,
        clearedStage: node.act,
        clearedDifficulty: node.act >= 4 ? state.difficulty : null,
      });
      if (comp.victory) {
        logThreat('🏆 恭喜通关全部 4 大深渊海域远征！');
      }
      const nextStepAfterRelic = () => {
        if (comp.victory) {
          openVictoryModal();
          return;
        }
        const locked = Chest.getLockedPool(CHEST_POOL_MODULES, state.unlockedModules);
        if (locked.length > 0) {
          const choices = Chest.drawChestChoices(CHEST_POOL_MODULES, state.unlockedModules, 2);
          state.pendingChest = { stage: node.act, choices, rerollsLeft: getMetaBonuses().chestRerolls };
          chestAfterCallback = () => openMapModal(false);
          persistNow();
          openChestModal(state.pendingChest);
        } else {
          openMapModal(false);
        }
      };
      persistNow();
      openRelicModal(`👑 第 ${node.act} 海域主宰战利品`, nextStepAfterRelic);
      return true;
    }

    // Standard combat node cleared
    const clearScrap = Math.round(28 + node.act * 12);
    state.scrap += clearScrap;
    logThreat(`⚔️ 节点清剿完成！额外获得 ⚙ +${clearScrap}，返回深海航路图`);
    recordMetaProgress({ wave: state.wave });
    persistNow();
    openMapModal(false);
    return true;
  }

  function openVictoryModal() {
    clearDrag();
    armedBuildType = null;
    syncBuildArmUI();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    if (flow.getState().phase !== PHASES.MODAL) flow.openModal();
    syncFlowUI();

    const diff = getCurrentDifficulty();
    const relicIds = state?.expedition?.relics || [];
    $('vic-diff').textContent = `${diff.name} (${diff.crystalMult}×)`;
    $('vic-kills').textContent = numFmt.format(state.totalKills);
    $('vic-relics-count').textContent = `${relicIds.length} 件`;
    $('vic-crystals').textContent = `${numFmt.format(metaState?.crystals || 0)} 💎`;

    // Find MVP highest-damage tower
    let mvp = null;
    for (const mod of state.loadout) {
      if (!mod || !ATTACKING_MODULE_TYPES.includes(mod.type)) continue;
      if (!mvp || (mod.totalDamage || 0) > (mvp.totalDamage || 0)) mvp = mod;
    }
    const mvpBox = $('victory-mvp');
    if (mvp && mvpBox) {
      const mStats = moduleStats(mvp.type, mvp.level, mvp.branch);
      mvpBox.hidden = false;
      $('vic-mvp-name').textContent = `${mStats.branchName || MODULES[mvp.type].name} (Lv.${mvp.level})`;
      $('vic-mvp-stats').textContent = `总输出 ${numFmt.format(Math.round(mvp.totalDamage || 0))} · 击杀 ${numFmt.format(mvp.kills || 0)}`;
    } else if (mvpBox) {
      mvpBox.hidden = true;
    }

    renderRelicStrip($('victory-relics'));
    $('victory-modal').hidden = false;
    $('victory-heading').focus({ preventScroll: true });
    audio?.playEvolve('beacon');
  }

  function syncBuildArmUI() {
    for (const [type, el] of trayViews.entries()) {
      el.classList.toggle('armed', armedBuildType === type);
    }
    slotViews.forEach((view, slot) => {
      const isEmptyTarget = Boolean(armedBuildType && !state?.loadout?.[slot] && flow.getState().canInteract);
      view.element.classList.toggle('build-target', isEmptyTarget);
    });
  }

  function getCurrentDifficulty() {
    if (!Meta) {
      return { id: 'standard', name: '标准', badge: '1.0× 结晶', enemyHpMult: 1, enemySpeedMult: 1, scrapMult: 1, crystalMult: 1, color: '#3fe0c4' };
    }
    return Meta.getDifficulty(state?.difficulty);
  }

  function persistMetaNow() {
    if (!Meta || !metaState) return;
    const res = Meta.saveMetaState(metaState, globalThis.localStorage, Date.now());
    metaState = res.state;
  }

  function showNextAchievementToast() {
    const toast = $('ach-toast');
    if (!toast) return;
    if (achToastQueue.length === 0) {
      toast.hidden = true;
      achToastTimer = null;
      return;
    }
    const ach = achToastQueue.shift();
    $('ach-toast-icon').textContent = ach.icon;
    $('ach-toast-title').textContent = `成就达成 · ${ach.name}`;
    $('ach-toast-desc').textContent = ach.desc;
    $('ach-toast-reward').textContent = `+${ach.reward} 💎`;
    toast.hidden = false;
    clearTimeout(achToastTimer);
    achToastTimer = setTimeout(() => {
      toast.hidden = true;
      setTimeout(showNextAchievementToast, 220);
    }, 3600);
  }

  function queueAchievementToast(ach) {
    achToastQueue.push(ach);
    if (!achToastTimer) showNextAchievementToast();
  }

  function syncTitleMetaReadouts() {
    if (!Meta || !metaState) return;
    const tc = $('title-crystals');
    if (tc) tc.textContent = numFmt.format(metaState.crystals);
    const unlockedCount = Achievements ? Achievements.getUnlockedCount(metaState.achievements) : 0;
    const totalCount = Achievements ? Achievements.ACHIEVEMENT_ORDER.length : 12;
    const achBtn = $('title-ach-btn');
    if (achBtn) achBtn.textContent = `🏅 成就 (${unlockedCount}/${totalCount})`;
    const tabAch = $('meta-tab-achievements');
    if (tabAch) tabAch.textContent = `🏅 成就勋章 (${unlockedCount}/${totalCount})`;
  }

  function recordMetaProgress(context = {}) {
    if (!Meta || !metaState) return [];
    const diffId = getCurrentDifficulty().id;
    const career = {
      ...metaState.career,
      bestWaveByDifficulty: { ...metaState.career.bestWaveByDifficulty },
      bossesDefeated: [...metaState.career.bossesDefeated],
      difficultiesCleared: [...metaState.career.difficultiesCleared],
    };

    const waveVal = Math.max(state?.bestWave || 1, state?.wave || 1, context.wave || 1);
    if (waveVal > career.bestWave) career.bestWave = waveVal;
    if (waveVal > (career.bestWaveByDifficulty[diffId] || 1)) {
      career.bestWaveByDifficulty[diffId] = waveVal;
    }
    if (Number.isInteger(context.killDelta) && context.killDelta > 0) {
      career.totalKills += context.killDelta;
    }
    if (context.defeatedBossId && !career.bossesDefeated.includes(context.defeatedBossId)) {
      career.bossesDefeated.push(context.defeatedBossId);
    }
    if (Number.isInteger(context.clearedStage) && context.clearedStage > 0) {
      career.stagesCleared += 1;
    }
    if (context.clearedDifficulty && !career.difficultiesCleared.includes(context.clearedDifficulty)) {
      career.difficultiesCleared.push(context.clearedDifficulty);
    }
    const tierVal = Math.max(state?.baseTier || 1, context.baseTier || 1);
    if (tierVal > career.maxTierReached) career.maxTierReached = Math.min(3, tierVal);
    if (context.hasEvolvedLv6) career.hasEvolvedLv6 = true;

    metaState = { ...metaState, career };

    let newlyUnlocked = [];
    if (Achievements) {
      const evalRes = Achievements.evaluateAchievements(metaState, {
        ...context,
        runKills: state?.totalKills || 0,
        wave: waveVal,
        baseTier: tierVal,
      }, Date.now());
      metaState = evalRes.nextMetaState;
      newlyUnlocked = evalRes.newlyUnlocked;
      for (const ach of newlyUnlocked) {
        logThreat(`🏅 成就达成「${ach.name}」· 奖励 💎 +${ach.reward}`);
        queueAchievementToast(ach);
        audio?.playEvolve('beacon');
      }
    }

    persistMetaNow();
    syncTitleMetaReadouts();
    if (metaOpen) renderMetaModal(metaTab);
    return newlyUnlocked;
  }

  function renderDifficultyPill() {
    const pill = $('difficulty-pill');
    if (!pill) return;
    const diff = getCurrentDifficulty();
    if (diff.id === 'standard') {
      pill.hidden = true;
      return;
    }
    pill.hidden = false;
    pill.textContent = `${diff.name} ${diff.crystalMult}×`;
    pill.style.setProperty('--diff-color', diff.color);
  }

  function renderDifficultyPicker() {
    const picker = $('difficulty-picker');
    if (!picker || !Meta) return;
    const locked = hasExistingSave && (state.wave > 1 || state.totalKills > 0 || state.loadout.some(Boolean));
    const hint = $('difficulty-lock-hint');
    if (hint) hint.hidden = !locked;

    picker.replaceChildren();
    for (const diffId of Meta.DIFFICULTY_ORDER) {
      const diff = Meta.DIFFICULTIES[diffId];
      const active = (state.difficulty || 'standard') === diffId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-card';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(active));
      btn.style.setProperty('--diff-color', diff.color);
      btn.disabled = locked && !active;
      btn.innerHTML = `
        <div class="diff-card-top">
          <strong>${diff.name}</strong>
          <span class="diff-badge">${diff.badge}</span>
        </div>
        <span class="diff-desc">${diff.desc}</span>`;
      btn.addEventListener('click', () => {
        if (locked) return;
        state.difficulty = diffId;
        audio?.unlock();
        audio?.playUiClick();
        renderDifficultyPicker();
        renderDifficultyPill();
      });
      picker.append(btn);
    }
  }

  function formatTalentCurrentBonus(talentId, level) {
    if (level <= 0) return '当前未激活';
    if (talentId === 'startScrap') return `当前：+${level * 45} 初始残骸`;
    if (talentId === 'basePower') return `当前：+${level} 初始电力上限`;
    if (talentId === 'allDamage') return `当前：+${level * 6}% 全塔伤害`;
    if (talentId === 'coreArmor') return `当前：+${level * 12}% 核心生命与自修`;
    if (talentId === 'chestReroll') return `当前：+${level} 次宝箱免费重抽`;
    return '';
  }

  function buyMetaTalent(talentId) {
    if (!Meta || !metaState) return;
    const res = Meta.upgradeTalent(metaState, talentId, Date.now());
    if (!res.ok) return;
    metaState = res.state;
    persistMetaNow();
    audio?.unlock();
    audio?.playUpgrade(res.level + 1);

    // Apply live upgrades: fresh runs immediately get startScrap / basePower, active runs immediately get damage / coreArmor
    const isFreshBeforeStart = !hasExistingSave && !currentWaveDef && state.wave === 1 && state.totalKills === 0 && !state.loadout.some(Boolean);
    const bonuses = getMetaBonuses();
    if (isFreshBeforeStart) {
      state.scrap = Engine.STARTING_SCRAP + bonuses.startScrapBonus;
      state.maxPower = Math.min(Engine.MAX_POWER, Engine.BASE_POWER + bonuses.basePowerBonus);
    } else if (talentId === 'basePower') {
      state.maxPower = Math.min(Engine.MAX_POWER, state.maxPower + 1);
    }
    syncStats(true);
    if (isFreshBeforeStart) state.hp = stats.maxHp;
    renderTitleScreen();
    renderMetaModal(metaTab);
    renderHud();
    if (!isFreshBeforeStart) persistNow();
  }

  function renderMetaModal(tab = metaTab) {
    if (!Meta || !metaState) return;
    metaTab = tab;
    $('meta-tab-talents').setAttribute('aria-selected', String(tab === 'talents'));
    $('meta-tab-achievements').setAttribute('aria-selected', String(tab === 'achievements'));
    $('meta-crystals').textContent = `💎 ${numFmt.format(metaState.crystals)}`;
    $('meta-career-summary').textContent = `最高第 ${metaState.career.bestWave} 波 · 生涯 ${numFmt.format(metaState.career.totalKills)} 击杀`;
    syncTitleMetaReadouts();

    const body = $('meta-body');
    body.replaceChildren();

    if (tab === 'talents') {
      for (const id of Meta.TALENT_ORDER) {
        const def = Meta.TALENTS[id];
        const lvl = metaState.talents[id] || 0;
        const maxed = lvl >= def.maxLevel;
        const check = Meta.canUpgradeTalent(metaState, id);
        const pipsHtml = Array.from({ length: def.maxLevel }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');

        const card = document.createElement('div');
        card.className = `talent-card${maxed ? ' maxed' : ''}`;
        card.innerHTML = `
          <div class="talent-left">
            <span class="talent-icon" aria-hidden="true">${def.icon}</span>
            <div class="talent-info">
              <div class="talent-title-row">
                <strong>${def.name}</strong>
                <span class="talent-lvl">Lv.${lvl} / ${def.maxLevel}</span>
                <span class="talent-pips" aria-hidden="true">${pipsHtml}</span>
              </div>
              <p class="talent-desc">${def.desc} · <span class="talent-bonus">${formatTalentCurrentBonus(id, lvl)}</span></p>
            </div>
          </div>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = maxed ? 'mini-btn talent-buy-btn' : 'primary talent-buy-btn';
        btn.disabled = !check.ok;
        btn.textContent = maxed ? '已满级' : `💎 ${check.cost ?? Meta.getTalentCost(id, lvl)}`;
        btn.addEventListener('click', () => buyMetaTalent(id));
        card.append(btn);
        body.append(card);
      }
      return;
    }

    if (!Achievements) return;
    const grid = document.createElement('div');
    grid.className = 'ach-grid';
    for (const id of Achievements.ACHIEVEMENT_ORDER) {
      const ach = Achievements.ACHIEVEMENTS[id];
      const ts = metaState.achievements[id];
      const unlocked = Number.isFinite(ts) && ts > 0;
      const card = document.createElement('div');
      card.className = `ach-card${unlocked ? ' unlocked' : ''}`;
      card.innerHTML = `
        <span class="ach-icon" aria-hidden="true">${ach.icon}</span>
        <div class="ach-copy">
          <div class="ach-copy-top">
            <strong>${ach.name}</strong>
            <span class="ach-reward">+${ach.reward} 💎</span>
          </div>
          <p>${ach.desc}</p>
          <span class="ach-status">${unlocked ? '✓ 已达成（奖励已发放）' : '未解锁'}</span>
        </div>`;
      grid.append(card);
    }
    body.append(grid);
  }

  function openMetaModal(tab = 'talents') {
    const ph = flow.getState().phase;
    if (ph === PHASES.PAUSED || ph === PHASES.RESUMING || (ph === PHASES.MODAL && !metaOpen)) return;
    audio?.unlock();
    audio?.playUiClick();
    if (metaOpen) {
      renderMetaModal(tab);
      return;
    }
    metaOpen = true;
    clearDrag();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();
    $('meta-modal').hidden = false;
    renderMetaModal(tab);
    $('meta-heading').focus({ preventScroll: true });
  }

  function closeMetaModal() {
    if (!metaOpen) return;
    metaOpen = false;
    $('meta-modal').hidden = true;
    audio?.playUiClick();
    if (flow.getState().phase === PHASES.MODAL) {
      flow.closeModal();
      if (flow.getState().phase === PHASES.PLAYING) {
        flow.pause();
        flow.resume();
        lastFrameNow = performance.now();
      }
      syncFlowUI();
      renderTitleScreen();
      renderHud();
    }
  }

  function renderTitleScreen() {
    renderDifficultyPicker();
    renderDifficultyPill();
    syncTitleMetaReadouts();
    const diff = getCurrentDifficulty();

    if (hasExistingSave && (state.wave > 1 || state.totalKills > 0 || state.loadout.some(Boolean))) {
      $('title-desc').textContent = `检测到【${diff.name}】难度前哨存档：当前坚守第 ${state.wave} 波，已部署 ${state.loadout.filter(Boolean).length} 座装置。`;
      $('ts-label-1').textContent = '当前波次';
      $('ts-val-1').textContent = `第 ${state.wave} 波`;
      $('ts-label-2').textContent = '最高波次';
      $('ts-val-2').textContent = `第 ${state.bestWave} 波`;
      $('ts-label-3').textContent = '现有残骸';
      $('ts-val-3').textContent = `⚙ ${numFmt.format(state.scrap)}`;
      $('start-game-btn').textContent = pendingOffline ? '查看离线战报并继续' : '继续守卫';
      $('title-reset-btn').hidden = false;
    } else {
      $('title-desc').textContent = '深海六千米，前哨灯火未熄。布阵、守核、潜入更深处。';
      $('ts-label-1').textContent = '初始电力';
      $('ts-val-1').textContent = `⚡ ${state.maxPower}`;
      $('ts-label-2').textContent = '全塔共振';
      $('ts-val-2').textContent = `+${Math.round((getMetaBonuses().damageMult - 1) * 100)}%`;
      $('ts-label-3').textContent = '初始残骸';
      $('ts-val-3').textContent = `⚙ ${numFmt.format(state.scrap)}`;
      $('start-game-btn').textContent = '启动游戏';
      $('title-reset-btn').hidden = true;
    }
  }

  const RING_LAYOUT = [
    { count: 3, radius: 96, offset: -Math.PI / 2 },
    { count: 4, radius: 172, offset: -Math.PI / 4 },
    { count: 6, radius: 252, offset: -Math.PI / 2 },
  ];

  function renderBaseDeckSvg() {
    const svg = $('base-deck-svg');
    if (!svg || svg.childNodes.length > 0) return;

    const ringCoords = (ring) => Array.from({ length: ring.count }, (_, i) => {
      const a = ring.offset - (fullTurn * i) / ring.count;
      return { x: Math.cos(a) * ring.radius, y: Math.sin(a) * ring.radius, a };
    });
    const r1 = ringCoords(RING_LAYOUT[0]);
    const r2 = ringCoords(RING_LAYOUT[1]);
    const r3 = ringCoords(RING_LAYOUT[2]);

    const hexPad = (x, y, stroke) => {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        return `${(x + Math.cos(a) * 32).toFixed(1)},${(y + Math.sin(a) * 32).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="#071a26c8" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    };

    const t1Struts = r1.map((p) =>
      `<line x1="0" y1="0" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#1b5868" stroke-width="10" stroke-linecap="round"/>` +
      `<line x1="0" y1="0" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#3fe0c499" stroke-width="2" stroke-linecap="round"/>`
    ).join('');

    const t2Bridges = r2.map((p) => {
      const ix = Math.cos(p.a) * 96;
      const iy = Math.sin(p.a) * 96;
      return `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#103647" stroke-width="14" stroke-linecap="round"/>` +
        `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#3fe0c4aa" stroke-width="2.2" stroke-dasharray="6 4"/>` +
        hexPad(p.x, p.y, '#3fe0c466');
    }).join('');

    const t3Bridges = r3.map((p) => {
      const ix = Math.cos(p.a) * 172;
      const iy = Math.sin(p.a) * 172;
      return `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#1c2c3d" stroke-width="15" stroke-linecap="round"/>` +
        `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#ffd166aa" stroke-width="2.2" stroke-dasharray="7 4"/>` +
        hexPad(p.x, p.y, '#ffd16666');
    }).join('');

    svg.innerHTML = `
      <g class="deck-layer deck-tier-3">
        <circle cx="0" cy="0" r="252" fill="none" stroke="#0d1e2de0" stroke-width="28"/>
        <circle cx="0" cy="0" r="266" fill="none" stroke="#ffd16688" stroke-width="2"/>
        <circle cx="0" cy="0" r="238" fill="none" stroke="#3fe0c455" stroke-width="1.5" stroke-dasharray="14 8"/>
        ${t3Bridges}
      </g>
      <g class="deck-layer deck-tier-2">
        <circle cx="0" cy="0" r="172" fill="none" stroke="#0a2434e0" stroke-width="24"/>
        <circle cx="0" cy="0" r="184" fill="none" stroke="#3fe0c488" stroke-width="2"/>
        <circle cx="0" cy="0" r="160" fill="none" stroke="#3fe0c444" stroke-width="1.5" stroke-dasharray="10 6"/>
        ${t2Bridges}
      </g>
      <g class="deck-layer deck-tier-1">
        <circle cx="0" cy="0" r="96" fill="none" stroke="#0b2838cc" stroke-width="16"/>
        <circle cx="0" cy="0" r="104" fill="none" stroke="#3fe0c466" stroke-width="1.5"/>
        ${t1Struts}
      </g>`;
  }

  function getBaseVisualScale() {
    const tier = state?.baseTier || 1;
    const isDesktop = window.innerWidth >= 1000 && window.innerHeight >= 561;
    const landscapePhone = isMobileLandscape();
    const maxRadius = tier === 3 ? 252 : tier === 2 ? 172 : 96;
    const arenaW = arena?.clientWidth || window.innerWidth;
    const arenaH = arena?.clientHeight || (window.innerHeight * 0.5);
    const minDim = Math.max(200, Math.min(arenaW, arenaH));
    // Always fit the active ring + slot diameter cleanly inside the arena with generous radar approach margin
    const pad = landscapePhone ? 156 : 94;
    const fitScale = Math.min(1, Math.max(0.34, (minDim - 18) / (maxRadius * 2 + pad)));
    if (isDesktop) return Math.min(fitScale, tier === 3 ? 0.78 : tier === 2 ? 0.90 : 1);
    if (landscapePhone) return Math.min(fitScale, tier === 1 ? 0.76 : 1);
    return fitScale;
  }

  function recomputeGeometry() {
    renderBaseDeckSvg();
    const scale = getBaseVisualScale();
    const baseEl = $('base-structure');
    if (baseEl) baseEl.style.setProperty('--base-scale', scale.toFixed(3));
    const domPositions = [];
    directions = [];
    positions = [];

    let remaining = state.maxSlots;
    for (const ring of RING_LAYOUT) {
      for (let i = 0; i < ring.count && remaining > 0; i++) {
        const angle = ring.offset - (fullTurn * i) / ring.count;
        const dx = Math.cos(angle) * ring.radius;
        const dy = Math.sin(angle) * ring.radius;
        directions.push(angle);
        domPositions.push({ x: dx, y: dy });
        positions.push({ x: dx * scale, y: dy * scale });
        remaining--;
      }
    }

    beams = positions.map(({ x, y }) => ({ sx: x, sy: y, tx: 0, ty: 0, active: false }));
    stageState.beams = beams;
    return domPositions;
  }

  function buildSlotsAndTray() {
    game.style.setProperty('--slot-radius', `${DISTANCE_TO_SLOT}px`);
    game.style.setProperty('--core-radius', `${CORE_RADIUS}px`);
    const domPositions = recomputeGeometry();

    $('slots').replaceChildren();
    slotViews = [];
    domPositions.forEach(({ x, y }, slot) => {
      const element = document.createElement('div');
      element.className = 'slot';
      element.dataset.slot = slot;
      element.style.setProperty('--dx', `${x}px`);
      element.style.setProperty('--dy', `${y}px`);
      element.innerHTML = `
        <div class="slot-face">
          <svg class="slot-chassis" viewBox="0 0 84 80" aria-hidden="true"></svg>
          <svg class="hexagon" viewBox="0 0 76 72" aria-hidden="true"><path d="M38 2 74 19v34L38 70 2 53V19Z"/></svg>
          <span class="slot-label"></span>
        </div>
        <span class="slot-level" hidden></span>
        <div class="slot-pips" hidden aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>`;
      const face = element.querySelector('.slot-face');
      const chassis = element.querySelector('.slot-chassis');
      const label = element.querySelector('.slot-label');
      const levelBadge = element.querySelector('.slot-level');
      const pips = element.querySelector('.slot-pips');
      face.addEventListener('pointerdown', (event) => {
        if (!flow.getState().canInteract) return;
        const installed = state.loadout[slot];
        if (!installed) {
          if (armedBuildType) {
            event.preventDefault();
            placeModuleFromTray(armedBuildType, slot);
          }
          return;
        }
        if (armedBuildType) {
          armedBuildType = null;
          syncBuildArmUI();
        }
        beginDrag(event, installed.type, slot);
      });
      $('slots').append(element);
      slotViews.push({ element, chassis, label, levelBadge, pips, type: null, branch: null, level: 0, sprite: null, aim: 0 });
    });

    buildTray();
  }

  function buildTray() {
    const trayEl = $('tray');
    trayEl.replaceChildren();
    trayViews.clear();
    const unlocked = Array.isArray(state.unlockedModules) && state.unlockedModules.length > 0
      ? state.unlockedModules
      : BASE_UNLOCKED_MODULES;
    trayEl.classList.toggle('multi-tray', unlocked.length > 3);

    for (const type of unlocked) {
      const def = MODULES[type];
      if (!def) continue;
      const element = document.createElement('div');
      element.className = 'plate panel tray-module';
      if (SPRITE_MODULE_TYPES.has(type)) {
        element.innerHTML = `${iconSvg(type)}<div class="module-copy"><strong>${def.name}</strong><small>${def.detail}</small></div>
          <span class="module-cost">⚙${def.buildScrap} ⚡${def.powerCost}</span>`;
        addModuleSprite(element, type, 'tray-sprite');
      } else {
        element.innerHTML = `${moduleBaseSvg(type, 'tray-svg-icon')}<div class="module-copy"><strong>${def.name}</strong><small>${def.detail}</small></div>
          <span class="module-cost">⚙${def.buildScrap} ⚡${def.powerCost}</span>`;
      }
      element.addEventListener('pointerdown', (event) => beginDrag(event, type, null));
      trayEl.append(element);
      trayViews.set(type, element);
    }
  }

  function openChestModal(chestData) {
    if (!chestData || !Array.isArray(chestData.choices) || chestData.choices.length === 0) return false;
    clearDrag();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();

    chestSelectedId = null;
    $('chest-kicker').textContent = `第 ${chestData.stage} 关通关补给`;
    $('chest-heading').textContent = '选择新防御塔';
    const choicesEl = $('chest-choices');
    choicesEl.replaceChildren();

    for (const modId of chestData.choices) {
      const def = MODULES[modId];
      if (!def) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chest-choice-card';
      btn.dataset.modId = modId;
      btn.style.setProperty('--mod-color', def.color || '#3fe0c4');
      btn.innerHTML = `
        ${moduleBaseSvg(modId, 'chest-choice-icon')}
        <div class="chest-choice-meta">
          <strong>${def.name}</strong>
          <small>${def.detail}</small>
          <span class="chest-choice-cost">⚙${def.buildScrap} · ⚡${def.powerCost}</span>
        </div>`;
      btn.addEventListener('click', () => selectChestChoice(modId));
      choicesEl.append(btn);
    }

    $('chest-dossier').innerHTML = '<p class="chest-empty-hint">点击上方塔种查看详情</p>';
    const confirmBtn = $('chest-confirm-btn');
    confirmBtn.disabled = true;
    confirmBtn.textContent = '请选择一座新塔';
    const rerollBtn = $('chest-reroll-btn');
    if (rerollBtn) {
      const rerollsLeft = chestData.rerollsLeft || 0;
      const lockedPool = Chest.getLockedPool(CHEST_POOL_MODULES, state.unlockedModules);
      const canReroll = rerollsLeft > 0 && lockedPool.length > chestData.choices.length;
      rerollBtn.hidden = !canReroll;
      rerollBtn.disabled = !canReroll;
      rerollBtn.textContent = `🎲 重抽补给 (${rerollsLeft})`;
    }
    $('chest-modal').hidden = false;
    $('chest-heading').focus({ preventScroll: true });
    audio?.playEvolve('beacon');
    return true;
  }

  function rerollChestChoices() {
    const chest = state.pendingChest;
    if (!chest || (chest.rerollsLeft || 0) <= 0) return;
    const lockedPool = Chest.getLockedPool(CHEST_POOL_MODULES, state.unlockedModules);
    if (lockedPool.length <= chest.choices.length) return;
    const excluded = new Set(chest.choices);
    const freshPool = lockedPool.filter((id) => !excluded.has(id));
    let nextChoices = Chest.drawChestChoices(freshPool, [], 2);
    if (nextChoices.length < Math.min(2, lockedPool.length)) {
      const fill = Chest.drawChestChoices(lockedPool, nextChoices, Math.min(2, lockedPool.length) - nextChoices.length);
      nextChoices = [...nextChoices, ...fill];
    }
    state.pendingChest = {
      stage: chest.stage,
      choices: nextChoices,
      rerollsLeft: Math.max(0, (chest.rerollsLeft || 0) - 1),
    };
    audio?.unlock();
    audio?.playUiClick();
    persistNow();
    openChestModal(state.pendingChest);
  }

  function selectChestChoice(modId) {
    const def = MODULES[modId];
    if (!def) return;
    chestSelectedId = modId;
    audio?.unlock();
    audio?.playUiClick();
    for (const card of $('chest-choices').children) {
      card.classList.toggle('picked', card.dataset.modId === modId);
    }
    const branches = getModuleBranches(modId);
    const branchHtml = branches.map((br) => `
      <div class="chest-branch-preview" style="--branch-color:${br.color}">
        <div class="chest-branch-preview-head">
          ${branchArtSvg(br.id, 'branch-card-icon')}
          <div>
            <strong>${br.name}</strong>
            <div class="branch-card-tag">${br.tag}</div>
          </div>
        </div>
        <p>${br.summary}</p>
      </div>`).join('');

    $('chest-dossier').innerHTML = `
      <div class="chest-dossier-head">
        <strong>${def.name} · ${def.detail}</strong>
        <span>⚙${def.buildScrap} · ⚡${def.powerCost}</span>
      </div>
      <p class="chest-dossier-desc">${def.description || def.detail}</p>
      <p class="chest-dossier-branches-title">Lv.6 终极分支（场上唯一）</p>
      <div class="chest-dossier-branches">${branchHtml}</div>`;

    const confirmBtn = $('chest-confirm-btn');
    confirmBtn.disabled = false;
    confirmBtn.textContent = `选择「${def.name}」`;
  }

  function openIntelModal(stage) {
    if (!Intel) return false;
    const data = Intel.getStageIntel(stage);
    if (!data) return false;
    if (!seenIntelStages.includes(data.stage)) seenIntelStages.push(data.stage);
    clearDrag();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();

    $('intel-depth').textContent = data.depth;
    $('intel-heading').textContent = data.title;
    $('intel-summary').textContent = data.summary;
    const threatsEl = $('intel-threats');
    threatsEl.replaceChildren();
    for (const t of data.threats) {
      const row = document.createElement('div');
      row.className = 'intel-threat-row';
      row.innerHTML = `
        <div class="intel-threat-top">
          <strong>${t.name}</strong>
          <span class="intel-threat-tag">${t.tag}</span>
        </div>
        <p class="intel-threat-counter">应对：${t.counter}</p>`;
      threatsEl.append(row);
    }
    $('intel-boss-img').src = `art/sprite/${data.boss.sprite}`;
    $('intel-boss-name').textContent = `关底 BOSS · ${data.boss.name}`;
    $('intel-boss-warn').textContent = data.boss.warning;
    $('intel-start-btn').textContent = `开始第 ${data.stage} 关`;
    $('intel-modal').hidden = false;
    $('intel-heading').focus({ preventScroll: true });
    audio?.playWaveStart(false);
    return true;
  }

  function confirmChestPick() {
    if (!state.pendingChest || !chestSelectedId) return;
    const res = Chest.applyChestChoice(state.unlockedModules, state.pendingChest.choices, chestSelectedId);
    if (!res.ok) return;
    const pickedName = MODULES[res.pickedId]?.name || res.pickedId;
    state.unlockedModules = res.unlockedModules;
    state.pendingChest = null;
    chestSelectedId = null;

    $('chest-modal').hidden = true;
    buildTray();
    audio?.unlock();
    audio?.playEvolve('plasma');
    logThreat(`🎁 解锁新防御塔「${pickedName}」`);
    applyZoneVisuals(state.wave, true);
    persistNow();

    if (chestAfterCallback) {
      const cb = chestAfterCallback;
      chestAfterCallback = null;
      cb();
      return;
    }

    if (Intel?.shouldShowStageIntel(state.wave, seenIntelStages)) {
      flow.closeModal({ startPlaying: true });
      openIntelModal(Chest.getStageNumber(state.wave));
      return;
    }

    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    nextWaveAt = simTimeMs + 1400;
    renderHud();
  }

  function syncStats(keepHpRatio = false) {
    const prevMax = stats?.maxHp || CORE_HP;
    const prevRatio = prevMax > 0 ? state.hp / prevMax : 1;
    const baseStats = computeLoadoutStats(state.loadout, state.maxPower, CORE_HP, state.tech);
    const bonuses = getMetaBonuses();
    const rb = getRelicBonuses();
    stats = {
      ...baseStats,
      maxHp: Math.max(1, Math.round(baseStats.maxHp * bonuses.coreHpMult * rb.coreHpMult)),
      regen: Number((baseStats.regen * bonuses.coreRegenMult * rb.coreRegenMult).toFixed(2)),
      totalDps: Number((baseStats.totalDps * bonuses.damageMult).toFixed(1)),
      scrapBonus: (baseStats.scrapBonus || 0) + rb.scrapBonus,
      critChance: Math.min(0.85, (baseStats.critChance || 0) + rb.critChanceBonus),
      critMultiplier: (baseStats.critMultiplier || 2) + rb.critMultBonus,
      thornsDamage: (baseStats.thornsDamage || 0) + rb.thornsBonus,
    };
    if (keepHpRatio) {
      state.hp = Math.min(stats.maxHp, Math.max(1, Math.round(stats.maxHp * prevRatio)));
    } else {
      state.hp = Math.min(stats.maxHp, state.hp);
    }
    if (stats.shieldMax <= 0) {
      shieldHp = 0;
    } else {
      shieldHp = Math.min(shieldHp, stats.shieldMax);
    }
  }

  function renderHud() {
    const fs = flow.getState();
    $('scrap').textContent = numFmt.format(state.scrap);
    $('power').textContent = `${stats.powerLeft} / ${state.maxPower}`;
    const ratio = Math.max(0, state.hp / stats.maxHp);
    $('integrity').textContent = percent.format(ratio);
    $('integrity-pill').classList.toggle('low', ratio < 0.5);

    const bossPrefix = currentWaveDef?.isBoss ? 'BOSS · ' : currentWaveDef?.isMiniBoss ? '精英 · ' : '';
    const stageNum = Chest.getStageNumber(state.wave);
    const stageWave = Chest.getWaveInStage(state.wave);
    $('wave').textContent = `${bossPrefix}第${stageNum}关 · ${stageWave}/10波`;
    if (fs.phase === PHASES.TITLE) {
      $('wave-left').textContent = '待启动';
    } else if (fs.phase === PHASES.PAUSED) {
      $('wave-left').textContent = '已暂停';
    } else if (fs.phase === PHASES.RESUMING) {
      $('wave-left').textContent = `${fs.resumeSeconds}s 恢复`;
    } else {
      $('wave-left').textContent = enemies.length > 0 ? `${enemies.length} 敌` : '休整中';
    }

    $('speed-btn').textContent = `${state.speed}×`;
    $('speed-btn').setAttribute('aria-pressed', String(state.speed > 1));

    $('stat-best').textContent = numFmt.format(state.bestWave);
    $('stat-kills').textContent = numFmt.format(state.totalKills);
    $('stat-dps').textContent = damageFormat.format(stats.totalDps);
    $('stat-regen').textContent = `${damageFormat.format(stats.regen)}/s`;
    $('stat-shield-row').hidden = stats.shieldMax <= 0;
    if (stats.shieldMax > 0) {
      $('stat-shield').textContent = `${Math.round(shieldHp)} / ${stats.shieldMax}`;
    }

    for (const [type, element] of trayViews.entries()) {
      const def = MODULES[type];
      const affordable = fs.canInteract && state.scrap >= def.buildScrap && stats.powerLeft >= def.powerCost;
      element.classList.toggle('unaffordable', !affordable);
    }

    // 3-Skill Tactical Bar status
    const skillBindings = [
      { id: 'sonar', btn: $('sonar'), label: $('charge-state'), activeText: '生效' },
      { id: 'orbital', btn: $('skill-orbital'), label: $('orbital-state'), activeText: '打击' },
      { id: 'overdrive', btn: $('skill-overdrive'), label: $('overdrive-state'), activeText: '超载' },
    ];
    for (const s of skillBindings) {
      const st = skills.getStatus(s.id, simTimeMs);
      if (!fs.canInteract) {
        s.btn.setAttribute('aria-disabled', 'true');
        s.label.textContent = fs.phase === PHASES.PAUSED ? '已锁定' : '待命';
      } else if (st.active) {
        s.btn.setAttribute('aria-disabled', 'true');
        s.label.textContent = `${s.activeText} ${Math.ceil(st.activeLeftMs / 1000)}s`;
      } else if (!st.ready) {
        s.btn.setAttribute('aria-disabled', 'true');
        s.label.textContent = `冷却 ${Math.ceil(st.cooldownLeftMs / 1000)}s`;
      } else {
        s.btn.removeAttribute('aria-disabled');
        s.label.textContent = '已充能';
      }
    }

    game.classList.toggle('overdrive-active', fs.canSimulate && skills.isOverdriveActive(simTimeMs));

    const earlyBtn = $('early-call-btn');
    if (earlyBtn) {
      const canEarly = fs.canInteract && enemies.length === 0 && nextWaveAt !== null && simTimeMs < nextWaveAt;
      earlyBtn.hidden = !canEarly;
      if (canEarly) {
        const remMs = Math.max(0, nextWaveAt - simTimeMs);
        const bonus = computeEarlyCallBonus(state.wave, remMs, nextWaveTotalWaitMs);
        earlyBtn.textContent = bonus > 0 ? `⚡ 提前迎敌 +⚙${bonus}` : '⚡ 提前迎敌';
      }
    }

    // Boss HUD live readout
    const activeBoss = enemies.find((e) => e.isBossUnit && e.hp > 0);
    const bossHud = $('boss-hud');
    if (activeBoss) {
      bossHud.hidden = false;
      $('boss-name').textContent = `⚠ ${activeBoss.bossTitle || '深渊利维坦'}`;
      const shieldPart = activeBoss.shield > 0 ? ` +🛡${Math.ceil(activeBoss.shield)}` : '';
      $('boss-hp-text').textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}${shieldPart}`;
      $('boss-hp-fill').style.width = `${Math.max(0, Math.min(100, (activeBoss.hp / activeBoss.maxHp) * 100))}%`;
      $('boss-shield-fill').style.width = activeBoss.maxShield > 0
        ? `${Math.max(0, Math.min(100, (activeBoss.shield / activeBoss.maxShield) * 100))}%`
        : '0%';
    } else {
      bossHud.hidden = true;
    }

    if (outpostOpen) renderOutpostModal();
  }

  function renderSlots() {
    slotViews.forEach((view, slot) => {
      const { element, chassis, label, levelBadge, pips } = view;
      const installed = state.loadout[slot];
      const type = installed?.type ?? null;
      const branch = installed?.branch ?? null;
      const level = installed?.level ?? 0;
      const mStats = installed ? moduleStats(installed.type, installed.level, installed.branch) : null;
      const displayName = mStats?.branchName || (type ? MODULES[type].name : '');
      const isBranched = Boolean(installed && installed.level === MAX_LEVEL && installed.branch);
      const isBranchReady = Boolean(installed && needsBranchChoice(installed));
      const allBranchesUsed = Boolean(isBranchReady && hasAllBranchesTaken(installed.type, state.loadout, slot));

      if (view.type !== type || view.branch !== branch || !label.hasChildNodes()) {
        view.type = type;
        view.branch = branch;
        view.aim = 0;
        element.classList.toggle('loaded', Boolean(type));
        if (!type) {
          label.textContent = '空舱';
          view.sprite = null;
        } else if (isBranched) {
          label.innerHTML = `${branchArtSvg(branch, 'slot-branch-art')}<span class="slot-name">${displayName}</span>`;
          view.sprite = label.querySelector('.slot-branch-art');
        } else if (SPRITE_MODULE_TYPES.has(type)) {
          label.innerHTML = `${iconSvg(type)}<span class="slot-name">${displayName}</span>`;
          view.sprite = addModuleSprite(label, type, 'slot-sprite');
        } else {
          label.innerHTML = `${moduleBaseSvg(type, 'slot-svg-base')}<span class="slot-name">${displayName}</span>`;
          view.sprite = label.querySelector('.slot-svg-base');
        }
      }

      if (view.level !== level || view.chassisBranch !== branch) {
        view.level = level;
        view.chassisBranch = branch;
        chassis.innerHTML = renderChassisSvg(level, isBranched ? branch : null, mStats?.color);
      }

      const isJammed = Boolean(installed && simTimeMs < (installed.jammedUntil || -Infinity));
      const isOverclocked = Boolean(installed && simTimeMs < (installed.overclockUntil || -Infinity));
      element.classList.toggle('selected', selectedSlot === slot && Boolean(installed));
      element.classList.toggle('branched', isBranched);
      element.classList.toggle('overclocked', isOverclocked);
      element.classList.toggle('branch-ready', isBranchReady && !allBranchesUsed);
      element.classList.toggle('jammed', isJammed);
      if (installed) {
        element.dataset.tier = String(level);
      } else {
        delete element.dataset.tier;
      }

      if (isBranched && mStats?.color) {
        element.dataset.branch = installed.branch;
        element.style.setProperty('--branch-color', mStats.color);
      } else {
        delete element.dataset.branch;
        element.style.removeProperty('--branch-color');
      }

      levelBadge.hidden = !installed;
      if (installed) {
        levelBadge.textContent = isJammed
          ? '⚡干扰'
          : isBranched ? 'MAX' : allBranchesUsed ? 'Lv.5 顶' : isBranchReady ? 'Lv.5⚡' : `Lv.${installed.level}`;
      }

      pips.hidden = !installed;
      if (installed) {
        const litCount = isBranched ? 5 : Math.min(5, level);
        Array.from(pips.children).forEach((pip, idx) => {
          pip.classList.toggle('lit', idx < litCount);
        });
      }
    });
  }

  const ENEMY_CODEX_INFO = {
    small: { tag: '常规集群', desc: '成群游弋的发光水母，单只脆弱但数量庞大。', counter: '任意范围或高射速炮塔（脉冲/等离子/酸液）均可轻松清剿。', waveHint: '第 1 波起出现' },
    medium: { tag: '中型甲壳', desc: '体表覆盖钙质甲壳的深海巨蟹，血量扎实。', counter: '升级脉冲炮塔或部署聚焦激光/重炮稳定点杀。', waveHint: '第 3 波起出现' },
    eel: { tag: '高速突袭', desc: '极速穿梭的深海电鳗，极易突破外围防线。', counter: '部署声呐减速阵或极寒棱镜，配合高射速塔截杀。', waveHint: '第 4 波起出现' },
    splitter: { tag: '死亡分裂 ×2', desc: '被击毁时会瞬间分裂出 2 只高速小水母继续冲锋。', counter: '使用重炮/鱼雷/酸液等溅射范围伤害一并清扫。', waveHint: '第 6 波起出现' },
    phantom: { tag: '声呐隐身', desc: '体表折射深海微光进入隐身态，常规炮塔无法锁定！', counter: '部署「声呐阵」扩大反隐扫描圈，或按 [1] 释放声呐脉冲强制显形。', waveHint: '第 7 波起出现' },
    aegis: { tag: '前置护盾', desc: '携带高额能量护盾，吸收前方大部分常规打击。', counter: '使用「EMP 电磁塔」或「破盾」索敌优先级快速击碎护盾。', waveHint: '第 8 波起出现' },
    frostbite: { tag: '免疫冰冻', desc: '适应极寒高压的深海潜伏者，完全免疫声呐冰冻效果。', counter: '无法控死，需依靠高爆发单体火力（激光/重炮/鱼雷）硬杀。', waveHint: '第 11 波起出现' },
    jammer: { tag: 'EMP 干扰', desc: '靠近前哨后周期性释放脉冲，瘫痪我方 1 座防御塔！', counter: '将主力输出切换为「反干扰」索敌优先级，优先集火点名击杀。', waveHint: '第 12 波起出现' },
    insulator: { tag: '能量免疫', desc: '体表覆盖高阻绝缘胶膜，完全免疫激光与 EMP 电弧伤害！', counter: '必须依靠实弹炮塔、深海鱼雷、酸液或无人机等物理/化学火力击破。', waveHint: '第 14 波起出现' },
    bulwark: { tag: '重甲 45% · 免冻', desc: '高压深海锻造的巨型甲壳，减免 45% 常规伤害且免冻。', counter: '部署「酸液喷射塔」腐蚀削甲，配合重炮或聚焦激光融化重甲。', waveHint: '第 21 波起出现' },
    giant: { tag: '精英巨兽', desc: '体型庞大的深渊精英，拥有高额生命与毁灭性撞击力。', counter: '切换「高血」索敌优先级集中全图火力，必要时启动超频注能。', waveHint: '第 5 波起出现' },
  };

  function isEnemyVisible(enemy) {
    if (!enemy || !enemy.stealth) return true;
    if (skills.isSonarActive(simTimeMs)) return true;
    const ex = Math.cos(enemy.angle) * enemy.radius;
    const ey = Math.sin(enemy.angle) * enemy.radius;
    for (let i = 0; i < state.maxSlots; i++) {
      const mod = state.loadout[i];
      if (!mod || mod.type !== 'sonar') continue;
      if (simTimeMs < (mod.jammedUntil || -Infinity)) continue;
      const pos = positions[i];
      if (!pos) continue;
      const ringBonus = getRingBonusForSlot(i);
      const detectRadius = (ringBonus.auraRadius + (mod.level >= 6 ? 150 : 110)) * getRelicBonuses().detectRadiusMult;
      if (Math.hypot(ex - pos.x, ey - pos.y) <= detectRadius) return true;
    }
    return false;
  }

  function openNextDiscoveryModal() {
    if (discoveryOpen || discoveryQueue.length === 0) return false;
    const item = discoveryQueue.shift();
    if (!item) return false;
    discoveryOpen = true;
    clearDrag();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();

    $('disc-img').src = `art/sprite/${item.sprite}`;
    $('disc-name').textContent = item.name;
    $('disc-tag').textContent = item.tag;
    $('disc-desc').textContent = item.desc;
    $('disc-hp').textContent = numFmt.format(item.hp);
    $('disc-speed').textContent = String(item.speed);
    $('disc-dmg').textContent = numFmt.format(item.damage);
    $('disc-counter').textContent = item.counter;
    $('discovery-modal').hidden = false;
    $('disc-name').focus({ preventScroll: true });
    audio?.playWaveStart(Boolean(item.isBoss));
    return true;
  }

  function closeDiscoveryModal() {
    if (!discoveryOpen) return;
    discoveryOpen = false;
    $('discovery-modal').hidden = true;
    audio?.playUiClick();
    if (flow.getState().phase === PHASES.MODAL) {
      flow.closeModal({ startPlaying: true });
      syncFlowUI();
    }
    if (discoveryQueue.length > 0) {
      openNextDiscoveryModal();
    }
  }

  function queueNewEncounters(spawnGroups) {
    if (!Meta || !metaState || !Array.isArray(spawnGroups)) return;
    let changed = false;
    for (const g of spawnGroups) {
      const key = g.isBossUnit && g.bossId ? `boss:${g.bossId}` : g.kind;
      const res = Meta.markEnemyEncountered(metaState, key, Date.now());
      if (res.ok && res.isNew) {
        metaState = res.state;
        changed = true;
        if (g.isBossUnit && g.bossId && BOSS_PROFILES[g.bossId]) {
          const boss = BOSS_PROFILES[g.bossId];
          const intelWarn = Intel?.getStageIntel(boss.stage)?.boss?.warning || '释放阶段性深海技能，请集中全防线火力！';
          discoveryQueue.push({
            isBoss: true,
            sprite: boss.sprite,
            name: `关底 BOSS · ${boss.title}`,
            tag: `第 ${boss.stage} 关主宰`,
            desc: intelWarn,
            hp: g.hp,
            speed: g.speed,
            damage: g.damage,
            counter: '优先击破 Boss 护盾，善用 Lv.6 超频注能与轨道轰炸应对 60%/30% 血量阶段技能！',
          });
        } else if (ENEMIES[g.kind]) {
          const def = ENEMIES[g.kind];
          const info = ENEMY_CODEX_INFO[g.kind] || { tag: '深海生物', desc: def.name, counter: '集中火力快速击杀。' };
          discoveryQueue.push({
            isBoss: false,
            sprite: enemySprites[g.kind]?.file || 'jelly.png',
            name: def.name,
            tag: info.tag,
            desc: info.desc,
            hp: def.baseHp,
            speed: def.speed,
            damage: def.damage,
            counter: info.counter,
          });
        }
      }
    }
    if (changed) {
      persistMetaNow();
      openNextDiscoveryModal();
    }
  }

  function renderCodex(tab = codexTab) {
    codexTab = tab;
    $('codex-tab-towers').setAttribute('aria-selected', String(tab === 'towers'));
    $('codex-tab-enemies').setAttribute('aria-selected', String(tab === 'enemies'));
    const body = $('codex-body');
    body.replaceChildren();

    if (tab === 'towers') {
      const unlockedSet = new Set(state.unlockedModules || BASE_UNLOCKED_MODULES);
      for (const [id, def] of Object.entries(MODULES)) {
        const unlocked = unlockedSet.has(id);
        const card = document.createElement('div');
        card.className = `codex-entry${unlocked ? '' : ' locked'}`;
        const iconHtml = SPRITE_MODULE_TYPES.has(id)
          ? `<img class="codex-sprite" src="art/sprite/${id}.png" alt="">`
          : moduleBaseSvg(id, 'codex-sprite');
        const branches = getModuleBranches(id).map((br) => `
          <div class="codex-branch-mini" style="--branch-color:${br.color}">
            ${branchArtSvg(br.id, 'branch-card-icon')}
            <div><strong>${br.name}</strong><small>${br.tag}</small></div>
          </div>`).join('');
        card.innerHTML = `
          <div class="codex-entry-head">
            ${iconHtml}
            <div class="codex-entry-meta">
              <div class="codex-entry-title">
                <strong>${def.name}</strong>
                <span class="codex-tag">${def.detail}</span>
                <span class="codex-tag gold">⚙${def.buildScrap} ⚡${def.powerCost}</span>
                <span class="codex-tag${unlocked ? '' : ' warn'}">${unlocked ? '已解锁' : '待宝箱解锁'}</span>
              </div>
              <p class="codex-desc">${def.description || def.detail}</p>
            </div>
          </div>
          <div class="codex-branches">${branches}</div>`;
        body.append(card);
      }
      return;
    }

    // Enemies + 4 Stage Bosses (Kingdom Rush silhouette unlock!)
    const encounteredSet = new Set(metaState?.career?.encounteredEnemies || []);
    const enemyOrder = ['small', 'medium', 'eel', 'splitter', 'phantom', 'aegis', 'frostbite', 'jammer', 'insulator', 'bulwark', 'giant'];
    for (const kind of enemyOrder) {
      const def = ENEMIES[kind];
      if (!def) continue;
      const sp = enemySprites[kind];
      const info = ENEMY_CODEX_INFO[kind] || { tag: '深海生物', desc: '', counter: '', waveHint: '' };
      const known = encounteredSet.has(kind);
      const card = document.createElement('div');
      card.className = `codex-entry${known ? '' : ' undiscovered'}`;
      if (!known) {
        card.innerHTML = `
          <div class="codex-entry-head">
            <img class="codex-sprite" src="art/sprite/${sp?.file || 'jelly.png'}" alt="">
            <div class="codex-entry-meta">
              <div class="codex-entry-title">
                <strong>??? · 未知深海生物</strong>
                <span class="codex-tag">${info.waveHint || '尚未遭遇'}</span>
              </div>
              <p class="codex-desc">在实战中首次遭遇该目标后自动解锁完整生态档案与克制情报。</p>
            </div>
          </div>`;
      } else {
        card.innerHTML = `
          <div class="codex-entry-head">
            <img class="codex-sprite" src="art/sprite/${sp?.file || 'jelly.png'}" alt="">
            <div class="codex-entry-meta">
              <div class="codex-entry-title">
                <strong>${def.name}</strong>
                <span class="codex-tag">HP ${def.baseHp} · 速度 ${def.speed}</span>
                <span class="codex-tag warn">${info.tag}</span>
              </div>
              <p class="codex-desc">${info.desc} 应对：${info.counter}</p>
            </div>
          </div>`;
      }
      body.append(card);
    }

    for (const boss of Object.values(BOSS_PROFILES)) {
      const known = encounteredSet.has(`boss:${boss.id}`);
      const card = document.createElement('div');
      card.className = `codex-entry${known ? '' : ' undiscovered'}`;
      if (!known) {
        card.innerHTML = `
          <div class="codex-entry-head">
            <img class="codex-sprite" src="art/sprite/${boss.sprite}" alt="">
            <div class="codex-entry-meta">
              <div class="codex-entry-title">
                <strong>第 ${boss.stage} 关 BOSS · ???</strong>
                <span class="codex-tag gold">第 ${boss.stage * 10} 波遭遇</span>
              </div>
              <p class="codex-desc">抵达第 ${boss.stage * 10} 波遭遇该海域主宰后解锁档案。</p>
            </div>
          </div>`;
      } else {
        const tags = [];
        if (boss.immuneFreeze) tags.push('<span class="codex-tag warn">免疫冰冻</span>');
        if (boss.armorResist > 0) tags.push(`<span class="codex-tag warn">${Math.round(boss.armorResist * 100)}% 减伤</span>`);
        if (boss.jamCount > 0) tags.push(`<span class="codex-tag warn">干扰 ${boss.jamCount} 塔</span>`);
        card.innerHTML = `
          <div class="codex-entry-head">
            <img class="codex-sprite" src="art/sprite/${boss.sprite}" alt="">
            <div class="codex-entry-meta">
              <div class="codex-entry-title">
                <strong>第 ${boss.stage} 关 BOSS · ${boss.title}</strong>
                <span class="codex-tag gold">护盾 ${Math.round(boss.shieldRatio * 100)}%</span>
                ${tags.join('')}
              </div>
              <p class="codex-desc">${Intel?.getStageIntel(boss.stage)?.boss?.warning || ''}</p>
            </div>
          </div>`;
      }
      body.append(card);
    }
  }

  function renderInspector() {
    const panel = $('inspector');
    const fs = flow.getState();
    const installed = selectedSlot !== null ? state.loadout[selectedSlot] : null;
    if (!installed || !fs.canInteract) {
      panel.hidden = true;
      if (!installed) selectedSlot = null;
      return;
    }

    panel.hidden = false;
    const def = MODULES[installed.type];
    const mStats = moduleStats(installed.type, installed.level, installed.branch);
    const isMax = installed.level >= MAX_LEVEL;
    const isBranchStep = needsBranchChoice(installed);

    $('ins-name').textContent = mStats.branchName || def.name;
    $('ins-level').textContent = isMax ? `Lv.${MAX_LEVEL} MAX` : `Lv.${installed.level} / ${MAX_LEVEL}`;

    const badge = $('ins-branch-badge');
    if (isMax && mStats.branchName) {
      badge.hidden = false;
      badge.textContent = mStats.tag || '终极分支';
      badge.style.setProperty('--branch-color', mStats.color || '#ffd166');
    } else {
      badge.hidden = true;
    }

    if (installed.type === 'turret' || installed.type === 'torpedo' || installed.type === 'laser' ||
        installed.type === 'emp' || installed.type === 'drone' || installed.type === 'gravity' ||
        installed.type === 'acid') {
      const rate = (1000 / mStats.fireIntervalMs).toFixed(2);
      const extras = [];
      if (mStats.salvoCount > 1) extras.push(`齐射 ×${mStats.salvoCount}`);
      if (mStats.beamTargets > 1) extras.push(`折射 ×${mStats.beamTargets}`);
      if (mStats.rampMaxBonus > 0) extras.push(`升温 +${Math.round(mStats.rampMaxBonus * 100)}%`);
      if (mStats.shieldDamageMult > 1) extras.push(`破盾 ×${mStats.shieldDamageMult}`);
      if (mStats.stunDurationMs > 0) extras.push(`麻痹 ${(mStats.stunDurationMs / 1000).toFixed(2)}s`);
      if (mStats.aoeRadius > 0) extras.push(`溅射 ${mStats.aoeRadius}px`);
      if (mStats.chainTargets > 0) extras.push(`弹射 ${mStats.chainTargets}敌`);
      if (mStats.pullStrength > 0) extras.push('聚怪');
      if (mStats.knockback > 0) extras.push(`击退 ${mStats.knockback}`);
      if (mStats.acidDps > 0) extras.push(`毒伤 ${mStats.acidDps}/s · 削甲 ${Math.round(mStats.armorShred * 100)}%`);
      if (mStats.coreHealPerShot > 0) extras.push(`修核 +${mStats.coreHealPerShot}`);
      $('ins-stats').textContent = `单发 ${mStats.damagePerShot} · 射速 ${rate}/s · DPS ${mStats.dps}${extras.length ? ' · ' + extras.join(' · ') : ''}`;
    } else if (installed.type === 'sonar') {
      const extra = mStats.freezeIntervalMs > 0
        ? ` · 冰冻 ${mStats.freezeDurationMs / 1000}s/${mStats.freezeIntervalMs / 1000}s`
        : mStats.critBonus > 0
          ? ` · 暴击 +${Math.round(mStats.critBonus * 100)}% · 射程 +${mStats.rangeBonus}`
          : '';
      $('ins-stats').textContent = `减速 ${Math.round(mStats.slow * 100)}% · 易伤 +${Math.round(mStats.vulnerability * 100)}%${extra}`;
    } else if (installed.type === 'amplifier') {
      const critStr = mStats.critBonus > 0 ? ` · 暴击 +${Math.round(mStats.critBonus * 100)}%` : '';
      $('ins-stats').textContent = `全塔伤害 +${Math.round(mStats.auraDamageBonus * 100)}% · 射速 +${Math.round(mStats.auraFireRateBonus * 100)}%${critStr}`;
    } else if (installed.type === 'harvester') {
      const waveStr = mStats.waveBonusScrap > 0 ? ` · 波次分红 +⚙${mStats.waveBonusScrap}` : '';
      $('ins-stats').textContent = `自动产骸 +${mStats.scrapPerSec}/s · 击杀残骸 +${Math.round(mStats.scrapBonus * 100)}%${waveStr}`;
    } else {
      const extra = mStats.thornsDamage > 0
        ? ` · 反伤 ${mStats.thornsDamage} · 减伤 ${Math.round(mStats.damageReduction * 100)}%`
        : mStats.shieldMax > 0
          ? ` · 护盾 ${mStats.shieldMax} · 残骸 +${Math.round(mStats.scrapBonus * 100)}%`
          : mStats.damageReduction > 0
            ? ` · 减伤 ${Math.round(mStats.damageReduction * 100)}%`
            : '';
      $('ins-stats').textContent = `核心上限 +${mStats.maxHp} · 自修 +${mStats.regen}/s${extra}`;
    }

    const isAttacker = ATTACKING_MODULE_TYPES.includes(installed.type);
    const combatStatsEl = $('ins-combat-stats');
    const priorityRow = $('ins-priority-row');
    if (isAttacker) {
      const ringBonus = getRingBonusForSlot(selectedSlot);
      const ocLeft = Math.max(0, (installed.overclockUntil || -Infinity) - simTimeMs);
      const ringNote = ringBonus.rangeMult > 1 ? ` · ${ringBonus.name} (+${Math.round((ringBonus.rangeMult - 1) * 100)}%射程)` : ` · ${ringBonus.name}`;
      combatStatsEl.hidden = false;
      combatStatsEl.textContent = `输出 ${numFmt.format(Math.round(installed.totalDamage || 0))} · 击杀 ${numFmt.format(installed.kills || 0)}${ringNote}${ocLeft > 0 ? ` · 🔥超频 ${(ocLeft / 1000).toFixed(1)}s` : ''}`;
      priorityRow.hidden = false;
      const btnsEl = $('ins-priority-btns');
      if (!priorityRowBuilt) {
        priorityRowBuilt = true;
        btnsEl.replaceChildren();
        for (const p of TARGET_PRIORITIES) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'priority-pill';
          b.dataset.priority = p;
          b.textContent = TARGET_PRIORITY_LABELS[p] || p;
          b.addEventListener('click', () => {
            if (!flow.getState().canInteract || selectedSlot === null) return;
            const cur = state.loadout[selectedSlot];
            if (!cur) return;
            cur.priority = p;
            audio?.unlock();
            audio?.playUiClick();
            renderInspector();
            persistNow();
          });
          btnsEl.append(b);
        }
      }
      const activeP = installed.priority || 'nearest';
      for (const b of btnsEl.children) {
        b.setAttribute('aria-pressed', String(b.dataset.priority === activeP));
      }
    } else {
      combatStatsEl.hidden = true;
      priorityRow.hidden = true;
    }

    const branchAvailability = isBranchStep
      ? getBranchAvailability(installed.type, state.loadout, selectedSlot)
      : [];
    const allTaken = isBranchStep && hasAllBranchesTaken(installed.type, state.loadout, selectedSlot);

    if (isMax && mStats.summary) {
      $('ins-perk').textContent = `${mStats.summary}（已锁定分支，仅可拆除重造）`;
    } else if (allTaken) {
      $('ins-perk').textContent = '双分支均已达全场唯一上限（本塔最高 Lv.5，拆除已有满级塔可释放名额）';
    } else if (isBranchStep) {
      $('ins-perk').textContent = '已达分支进化节点！每种 Lv.6 分支全场仅限 1 座：';
    } else {
      $('ins-perk').textContent = `Lv.${MAX_LEVEL} 解锁双分支终极进化（每种分支全场唯一）`;
    }

    const ocBtn = $('ins-overclock');
    if (ocBtn) {
      const showOc = isMax && isAttacker;
      ocBtn.hidden = !showOc;
      if (showOc) {
        const ocLeft = Math.max(0, (installed.overclockUntil || -Infinity) - simTimeMs);
        const ocCost = Math.max(1, Math.round(getOverclockCost(state.wave) * getRelicBonuses().overclockCostMult));
        if (ocLeft > 0) {
          ocBtn.disabled = true;
          ocBtn.textContent = `🔥 超频中 ${(ocLeft / 1000).toFixed(1)}s`;
        } else {
          ocBtn.disabled = state.scrap < ocCost;
          ocBtn.textContent = `🔥 超频 ⚙${numFmt.format(ocCost)}`;
        }
      }
    }

    const branchBox = $('ins-branches');
    const upBtn = $('ins-upgrade');
    const upCost = moduleUpgradeCost(installed.type, installed.level);

    if (isBranchStep) {
      branchBox.hidden = false;
      upBtn.hidden = true;
      const list = $('ins-branch-list');
      const takenSig = branchAvailability.map((b) => (b.taken ? '1' : '0')).join('');
      const nextKey = `${selectedSlot}:${installed.type}:${installed.level}:${takenSig}`;
      if (branchListKey !== nextKey) {
        branchListKey = nextKey;
        list.replaceChildren();
        for (const br of branchAvailability) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `branch-card${br.taken ? ' branch-taken' : ''}`;
          btn.dataset.taken = br.taken ? '1' : '0';
          btn.style.setProperty('--branch-color', br.color);
          const footerHtml = br.taken
            ? '<span class="branch-taken-pill">已存在 · 场上唯一</span>'
            : `<span class="branch-card-cost">进化 · ⚙ ${numFmt.format(upCost)}</span>`;
          btn.innerHTML = `
            <div class="branch-card-head">
              ${branchArtSvg(br.id, 'branch-card-icon')}
              <span class="branch-card-name">${br.name}</span>
            </div>
            <span class="branch-card-tag">${br.tag}</span>
            <p class="branch-card-desc">${br.summary}</p>
            ${footerHtml}`;
          btn.addEventListener('click', () => evolveSelected(br.id));
          list.append(btn);
        }
      }
      const cantAfford = state.scrap < upCost;
      for (const btn of list.children) {
        btn.disabled = btn.dataset.taken === '1' || cantAfford;
      }
    } else {
      branchListKey = null;
      branchBox.hidden = true;
      upBtn.hidden = false;
      if (upCost === null) {
        upBtn.textContent = '已满级 (Lv.6)';
        upBtn.disabled = true;
      } else {
        upBtn.textContent = `升级至 Lv.${installed.level + 1} (⚙ ${numFmt.format(upCost)})`;
        upBtn.disabled = state.scrap < upCost;
      }
    }

    const refund = moduleRefundScrap(installed.type, installed.level);
    $('ins-sell').textContent = `拆除 (+⚙ ${numFmt.format(refund)})`;
  }

  function selectSlot(slot) {
    if (!flow.getState().canInteract) return;
    selectedSlot = selectedSlot === slot ? null : slot;
    audio?.unlock();
    audio?.playUiClick();
    renderSlots();
    renderInspector();
  }

  function upgradeSelected() {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed || needsBranchChoice(installed)) return;
    const result = applyUpgrade(installed, state.scrap, null);
    if (!result.ok) return;
    state.scrap = result.scrap;
    state.loadout[selectedSlot] = result.module;
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    if (!motion.matches && slotViews[selectedSlot]) {
      flash(slotViews[selectedSlot].element, 'upgrading', 360);
    }
    audio?.unlock();
    audio?.playUpgrade(result.module.level);
    logThreat(`${MODULES[installed.type].name} 升至 Lv.${result.module.level}`);
    persistNow();
  }

  function evolveSelected(branchId) {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed) return;
    const result = applyUpgrade(installed, state.scrap, branchId, state.loadout);
    if (!result.ok) {
      if (result.reason === 'branch_taken' || result.reason === 'all_branches_taken') {
        logThreat('该 Lv.6 终极分支在场上已存在（每种满级分支全场唯一）');
      }
      return;
    }
    state.scrap = result.scrap;
    state.loadout[selectedSlot] = result.module;
    const mStats = moduleStats(result.module.type, result.module.level, result.module.branch);
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    if (!motion.matches && slotViews[selectedSlot]) {
      flash(slotViews[selectedSlot].element, 'evolving', 580);
      const pos = positions[selectedSlot];
      if (pos) {
        shockwaves.push({
          x: pos.x, y: pos.y, maxRadius: 68, color: mStats.color || '#ffd166',
          createdAt: simTimeMs, expiresAt: simTimeMs + 420,
        });
      }
    }
    audio?.unlock();
    audio?.playEvolve(branchId);
    logThreat(`⚡ 终极进化：【${mStats.branchName}】（不可回退）`);
    recordMetaProgress({ hasEvolvedLv6: true });
    persistNow();
  }

  function overclockSelected() {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed || installed.level < MAX_LEVEL || !ATTACKING_MODULE_TYPES.includes(installed.type)) return;
    if (simTimeMs < (installed.overclockUntil || -Infinity)) return;
    const rb = getRelicBonuses();
    const cost = Math.max(1, Math.round(getOverclockCost(state.wave) * rb.overclockCostMult));
    if (state.scrap < cost) return;
    state.scrap -= cost;
    const ocDur = OVERCLOCK_DURATION_MS + rb.overclockDurationBonusMs;
    installed.overclockUntil = simTimeMs + ocDur;
    const pos = positions[selectedSlot];
    if (pos && !motion.matches) {
      shockwaves.push({
        x: pos.x, y: pos.y, maxRadius: 72, color: '#ffd166',
        createdAt: simTimeMs, expiresAt: simTimeMs + 380,
      });
    }
    audio?.unlock();
    audio?.playEvolve('beacon');
    const mStats = moduleStats(installed.type, installed.level, installed.branch);
    logThreat(`🔥【${mStats.branchName || MODULES[installed.type].name}】启动 15 秒超频过载（射速 +75% · 暴击 +25%）！`);
    renderSlots();
    renderInspector();
    renderHud();
    persistNow();
  }

  function sellSelected() {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed) return;
    const mStats = moduleStats(installed.type, installed.level, installed.branch);
    const refund = moduleRefundScrap(installed.type, installed.level);
    state.scrap += refund;
    state.loadout[selectedSlot] = null;
    audio?.unlock();
    audio?.playSell();
    logThreat(`拆除 ${mStats.branchName || MODULES[installed.type].name}，回收 ⚙ ${refund}`);
    selectedSlot = null;
    syncStats(false);
    renderSlots();
    renderInspector();
    renderHud();
    persistNow();
  }

  function beginDrag(event, type, slot) {
    if (!flow.getState().canInteract || drag || event.button !== 0) return;
    event.preventDefault();
    const source = event.currentTarget;
    source.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      type,
      slot,
      source,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    preview.innerHTML = `${iconSvg(type)}${MODULES[type].name}`;
    addModuleSprite(preview, type, 'drag-sprite');
    if (slot === null) {
      preview.hidden = false;
      trackDrag(event);
    }
  }

  function getSlotAtPoint(event) {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot');
    return element ? Number(element.dataset.slot) : null;
  }

  function trackDrag(event) {
    if (event.pointerId !== drag?.id) return;
    if (!flow.getState().canInteract) {
      clearDrag();
      return;
    }
    event.preventDefault();
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 8) {
      drag.moved = true;
      preview.hidden = false;
    }
    if (!drag.moved && drag.slot !== null) return;
    preview.style.left = `${event.clientX}px`;
    preview.style.top = `${event.clientY}px`;
    hoverSlot?.classList.remove('hovering');
    hoverSlot = slotViews[getSlotAtPoint(event)]?.element;
    hoverSlot?.classList.add('hovering');
  }

  function clearDrag() {
    if (!drag) return;
    const { source, id } = drag;
    drag = null;
    preview.hidden = true;
    hoverSlot?.classList.remove('hovering');
    hoverSlot = null;
    if (source.hasPointerCapture(id)) source.releasePointerCapture(id);
  }

  function placeModuleFromTray(type, slot) {
    const check = canPlaceModule(state.loadout, {
      type,
      slot,
      scrap: state.scrap,
      maxSlots: state.maxSlots,
      maxPower: state.maxPower,
      originSlot: null,
      unlockedModules: state.unlockedModules,
    });
    if (!check.ok) {
      flash(slotViews[slot].element, 'rejected');
      if (check.reason === 'no_scrap') logThreat(`残骸不足：建造 ${MODULES[type].name} 需 ⚙ ${MODULES[type].buildScrap}`);
      else if (check.reason === 'no_power') logThreat(`电力不足：建造 ${MODULES[type].name} 需 ⚡ ${MODULES[type].powerCost}`);
      return false;
    }
    state.scrap -= MODULES[type].buildScrap;
    state.loadout[slot] = { type, slot, level: 1, branch: null };
    selectedSlot = slot;
    armedBuildType = null;
    logThreat(`部署 ${MODULES[type].name} 至 ${slot + 1} 号舱`);
    audio?.unlock();
    audio?.playPlace();
    syncStats(true);
    renderSlots();
    syncBuildArmUI();
    renderInspector();
    renderHud();
    persistNow();
    return true;
  }

  function drop(event) {
    if (event.pointerId !== drag?.id) return;
    event.preventDefault();
    const { type, slot: origin, moved } = drag;
    clearDrag();

    if (!flow.getState().canInteract) return;

    if (origin !== null && !moved) {
      selectSlot(origin);
      return;
    }

    // Tap-to-build dual mode (ideal for mobile touch!): tapping a tray tower arms it for tap-on-slot placement
    if (origin === null && !moved) {
      armedBuildType = armedBuildType === type ? null : type;
      audio?.unlock();
      audio?.playUiClick();
      syncBuildArmUI();
      if (armedBuildType) logThreat(`已选定「${MODULES[type].name}」，点击任意高亮空舱即可部署`);
      return;
    }

    const slot = getSlotAtPoint(event);
    if (slot === null) return;

    if (origin === null) {
      placeModuleFromTray(type, slot);
      return;
    }

    const check = canPlaceModule(state.loadout, {
      type,
      slot,
      scrap: state.scrap,
      maxSlots: state.maxSlots,
      maxPower: state.maxPower,
      originSlot: origin,
      unlockedModules: state.unlockedModules,
    });
    if (!check.ok) {
      flash(slotViews[slot].element, 'rejected');
      return;
    }

    const moving = state.loadout[origin];
    state.loadout[origin] = null;
    state.loadout[slot] = { ...moving, slot };
    if (selectedSlot === origin) selectedSlot = slot;

    audio?.unlock();
    audio?.playPlace();
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    persistNow();
  }

  function spawnWave(waveNumber) {
    currentWaveDef = generateWave(waveNumber);
    const zone = Zones.getZoneForWave(waveNumber);
    const diff = getCurrentDifficulty();
    applyZoneVisuals(waveNumber, false);
    renderDifficultyPill();
    const totalCount = currentWaveDef.spawn.reduce((sum, g) => sum + g.count, 0);
    let idx = 0;
    const baseAngle = Number.isFinite(currentWaveDef.sectorAngle)
      ? currentWaveDef.sectorAngle
      : (directions[(waveNumber - 1) % state.maxSlots] ?? 0);

    for (const group of currentWaveDef.spawn) {
      for (let i = 0; i < group.count; i++) {
        const spread = totalCount > 1 ? (idx / (totalCount - 1) - 0.5) : 0;
        const angle = baseAngle + spread * fullTurn * 0.42 + (Math.random() - 0.5) * 0.16;
        const baseRadius = group.kind === 'giant'
          ? DISTANCE_TO_SLOT + CORE_RADIUS + 95
          : DISTANCE_TO_SLOT + 130 + idx * 14;
        const mutHp = activeNodeMutator?.hpMult || 1;
        const mutSpd = activeNodeMutator?.speedMult || 1;
        const hp = Math.max(1, Math.round(group.hp * zone.enemyHpMult * diff.enemyHpMult * mutHp));
        const speed = Math.round(group.speed * zone.enemySpeedMult * diff.enemySpeedMult * mutSpd * 10) / 10;
        const scrap = Math.max(1, Math.round(group.scrap * zone.scrapMult * diff.scrapMult));
        const maxShield = group.shield ? Math.round(group.shield * zone.enemyHpMult * diff.enemyHpMult * mutHp) : 0;
        enemies.push({
          kind: group.kind,
          angle,
          radius: baseRadius,
          hp,
          maxHp: hp,
          shield: maxShield,
          maxShield,
          speed,
          damage: group.damage,
          scrap,
          isBossUnit: Boolean(group.isBossUnit),
          bossId: group.bossId || null,
          bossTitle: group.bossTitle || null,
          bossSprite: group.bossSprite || null,
          bossAbilities: group.bossAbilities || [],
          stealth: Boolean(group.stealth),
          immuneEnergy: Boolean(group.immuneEnergy),
          immuneFreeze: Boolean(group.immuneFreeze),
          armorResist: group.armorResist || 0,
          jamTargets: group.jamTargets || 0,
          jamDurationMs: group.jamDurationMs || 0,
          jamIntervalMs: group.jamIntervalMs || 0,
          jamTimerMs: group.jamIntervalMs ? 2200 : 0,
          jamCount: group.jamCount || 0,
          phase1Triggered: false,
          phase2Triggered: false,
          frozenUntil: -Infinity,
        });
        idx++;
      }
    }

    nextWaveAt = null;
    if (!motion.matches) flash(waveBanner, 'wave-start', 300);
    audio?.playWaveStart(Boolean(currentWaveDef.isBoss));
    if (currentWaveDef.isBoss) {
      const bossGroup = currentWaveDef.spawn.find((g) => g.isBossUnit);
      logThreat(`⚠ 深渊 BOSS【${bossGroup?.bossTitle || '深渊利维坦'}】降临 · 第 ${waveNumber} 波！`);
    } else {
      logThreat(`第 ${waveNumber} 波来袭 · ${totalCount} 个目标`);
    }
    syncBgmMood();
    renderHud();
    queueNewEncounters(currentWaveDef.spawn);
  }

  function showEnemyHit(enemy, damage, at, styleClass = '') {
    if (motion.matches || damage <= 0) return;
    const isKill = enemy.hp <= 0;
    const x = Math.cos(enemy.angle) * enemy.radius;
    const y = Math.sin(enemy.angle) * enemy.radius;
    if (threeActive) {
      try {
        threeStage.spawnBurst(x, y, enemy.kind, isKill);
      } catch {
        // Particle burst errors must never interrupt combat simulation
      }
    }

    const number = addEffect(`damage-number${styleClass ? ` ${styleClass}` : ''}`, 420);
    number.style.left = `${width / 2 + x}px`;
    number.style.top = `${height / 2 + y - 10}px`;
    number.textContent = styleClass === 'crit'
      ? `⚡−${damageFormat.format(damage)}`
      : `−${damageFormat.format(damage)}`;
    enemyHits.set(enemy, { at, number, damage });
  }

  function showScrapGain(x, y, amount) {
    if (motion.matches || amount <= 0) return;
    const tag = addEffect('scrap-float', 520);
    tag.style.left = `${width / 2 + x}px`;
    tag.style.top = `${height / 2 + y - 20}px`;
    tag.textContent = `+⚙${amount}`;
  }

  function jamRandomTowers(count, durationMs, sx, sy) {
    if (count <= 0 || durationMs <= 0) return 0;
    const candidates = state.loadout.filter((m) => Boolean(m));
    if (candidates.length === 0) return 0;
    // Shuffle candidates
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }
    const picked = candidates.slice(0, Math.min(count, candidates.length));
    for (const mod of picked) {
      mod.jammedUntil = Math.max(mod.jammedUntil || -Infinity, simTimeMs + durationMs);
      const pos = positions[mod.slot];
      if (pos) {
        shotEffects.push({
          x1: sx, y1: sy, x2: pos.x, y2: pos.y,
          color: '#e07aff', width: 2.8, jagged: true,
          createdAt: simTimeMs, expiresAt: simTimeMs + 340,
        });
      }
    }
    audio?.playThorns();
    renderSlots();
    return picked.length;
  }

  function applyDamageToEnemy(enemy, dmg, styleClass = '', shieldMult = 1, sourceMod = null) {
    if (!enemy || enemy.hp <= 0 || dmg <= 0) return;
    if (enemy.immuneEnergy && sourceMod && ENERGY_MODULE_TYPES.includes(sourceMod.type)) {
      if (!motion.matches) {
        const ix = Math.cos(enemy.angle) * enemy.radius;
        const iy = Math.sin(enemy.angle) * enemy.radius;
        const tag = addEffect('damage-number', 360);
        tag.style.left = `${width / 2 + ix}px`;
        tag.style.top = `${height / 2 + iy - 14}px`;
        tag.style.color = '#d58cff';
        tag.textContent = '能量免疫';
      }
      return;
    }
    const shred = enemy.armorShred && simTimeMs < (enemy.acidUntil || -Infinity) ? enemy.armorShred : 0;
    const effectiveResist = Math.max(0, (enemy.armorResist || 0) - shred);
    const resistMult = 1 - effectiveResist;
    const shredBonus = shred > (enemy.armorResist || 0) ? (1 + (shred - (enemy.armorResist || 0))) : 1;
    let remaining = dmg * getMetaBonuses().damageMult * resistMult * shredBonus;
    let absorbed = 0;
    const prevShield = enemy.shield;
    if (enemy.shield > 0) {
      const shieldDmg = remaining * Math.max(1, shieldMult);
      absorbed = Math.min(enemy.shield, shieldDmg);
      enemy.shield -= absorbed;
      const usedBase = absorbed / Math.max(1, shieldMult);
      remaining = Math.max(0, remaining - usedBase);
      if (prevShield > 0 && enemy.shield <= 0 && !motion.matches) {
        const sx = Math.cos(enemy.angle) * enemy.radius;
        const sy = Math.sin(enemy.angle) * enemy.radius;
        shockwaves.push({
          x: sx, y: sy,
          maxRadius: enemy.isBossUnit ? 86 : 42,
          color: '#6ce8ff',
          createdAt: simTimeMs,
          expiresAt: simTimeMs + 320,
        });
        if (enemy.isBossUnit) {
          flash(shakeWrap, 'shaking', 180);
          audio?.playFreeze();
          logThreat(`💥 BOSS「${enemy.bossTitle}」能量护盾击碎！`);
        }
      }
    }
    const hpShown = Math.min(enemy.hp, remaining);
    enemy.hp -= remaining;
    const dealt = absorbed + hpShown;
    if (sourceMod && dealt > 0) {
      sourceMod.totalDamage = (sourceMod.totalDamage || 0) + dealt;
    }
    if (styleClass === 'crit' && !motion.matches && dealt > 0) {
      const cx = Math.cos(enemy.angle) * enemy.radius;
      const cy = Math.sin(enemy.angle) * enemy.radius;
      shockwaves.push({
        x: cx, y: cy, maxRadius: 24, color: '#ffd166',
        createdAt: simTimeMs, expiresAt: simTimeMs + 190,
      });
    }
    showEnemyHit(enemy, dealt, simTimeMs, styleClass);

    // Boss phase abilities at 60% HP and 30% HP
    if (enemy.isBossUnit && enemy.hp > 0) {
      const ratio = enemy.hp / enemy.maxHp;
      const ex = Math.cos(enemy.angle) * enemy.radius;
      const ey = Math.sin(enemy.angle) * enemy.radius;
      const abilities = enemy.bossAbilities || [];

      if (!enemy.phase1Triggered && ratio <= 0.6) {
        enemy.phase1Triggered = true;
        if (abilities.includes('jam_towers')) {
          const jammed = jamRandomTowers(enemy.jamCount || 3, enemy.jamDurationMs || 3200, ex, ey);
          shockwaves.push({ x: ex, y: ey, maxRadius: 110, color: '#d48cff', createdAt: simTimeMs, expiresAt: simTimeMs + 420 });
          logThreat(`⚡ BOSS「${enemy.bossTitle}」释放 EMP，干扰 ${jammed} 座防御塔瘫痪！`);
        }
        if (abilities.includes('summon') || abilities.includes('summon_eels')) {
          const isEelPack = abilities.includes('summon_eels');
          shockwaves.push({ x: ex, y: ey, maxRadius: 95, color: '#b47cff', createdAt: simTimeMs, expiresAt: simTimeMs + 420 });
          for (let k = 0; k < 4; k++) {
            const a = enemy.angle + (k - 1.5) * 0.24;
            const kind = isEelPack || k % 2 === 0 ? 'eel' : 'small';
            const hp = Math.max(14, Math.round(enemy.maxHp * 0.06));
            enemies.push({
              kind, angle: a, radius: enemy.radius + 12,
              hp, maxHp: hp, shield: 0, maxShield: 0,
              speed: kind === 'eel' ? 42 : 30, damage: 10, scrap: 8,
              isBossUnit: false, bossTitle: null, bossSprite: null, bossAbilities: [],
              immuneFreeze: false, armorResist: 0,
              jamTargets: 0, jamDurationMs: 0, jamIntervalMs: 0, jamTimerMs: 0, jamCount: 0,
              phase1Triggered: true, phase2Triggered: true, frozenUntil: -Infinity,
            });
          }
          audio?.playWaveStart(true);
          logThreat(`⚠ BOSS「${enemy.bossTitle}」召唤深海护卫！`);
        }
        if (abilities.includes('armor_shell')) {
          enemy.armorResist = Math.min(0.65, (enemy.armorResist || 0) + 0.15);
          shockwaves.push({ x: ex, y: ey, maxRadius: 105, color: '#ffd166', createdAt: simTimeMs, expiresAt: simTimeMs + 420 });
          audio?.playWaveStart(true);
          logThreat(`🛡 BOSS「${enemy.bossTitle}」开启高压重甲外壳！`);
        }
      }
      if (!enemy.phase2Triggered && ratio <= 0.3) {
        enemy.phase2Triggered = true;
        if (abilities.includes('jam_towers')) {
          const jammed = jamRandomTowers(enemy.jamCount || 3, enemy.jamDurationMs || 3200, ex, ey);
          if (jammed > 0) logThreat(`⚡ BOSS「${enemy.bossTitle}」二次干扰 ${jammed} 座塔！`);
        }
        const regenShield = Math.max(40, Math.round((enemy.maxShield || enemy.maxHp * 0.3) * 0.85));
        enemy.shield = Math.min(Math.max(enemy.maxShield, regenShield), enemy.shield + regenShield);
        enemy.maxShield = Math.max(enemy.maxShield, enemy.shield);
        enemy.speed = Math.round(enemy.speed * 1.25 * 10) / 10;
        shockwaves.push({
          x: ex, y: ey, maxRadius: 115, color: '#ff5a3c',
          createdAt: simTimeMs, expiresAt: simTimeMs + 460,
        });
        audio?.playWaveStart(true);
        logThreat(`⚠ BOSS「${enemy.bossTitle}」护盾再生并狂暴加速！`);
      }
    }

    if (enemy.hp <= 0) {
      state.totalKills += 1;
      if (sourceMod) sourceMod.kills = (sourceMod.kills || 0) + 1;
      const gain = Math.max(1, Math.round(enemy.scrap * (1 + stats.scrapBonus)));
      state.scrap += gain;
      audio?.playKill(enemy.kind === 'giant' ? 'giant' : enemy.kind === 'small' || enemy.kind === 'eel' ? 'small' : 'medium');
      showScrapGain(Math.cos(enemy.angle) * enemy.radius, Math.sin(enemy.angle) * enemy.radius, gain);
      if (metaState) {
        metaState.career.totalKills += 1;
        const isBossKill = Boolean(enemy.isBossUnit && enemy.bossId);
        const crossedKillMilestone = metaState.career.totalKills === 100 || metaState.career.totalKills === 1000 ||
          state.totalKills === 100 || state.totalKills === 1000;
        if (isBossKill || crossedKillMilestone) {
          recordMetaProgress({ defeatedBossId: isBossKill ? enemy.bossId : null });
        }
        if (isBossKill) syncBgmMood();
      }

      // Splitter spawns 2 fast small jellies on death
      if (enemy.kind === 'splitter') {
        const sx = Math.cos(enemy.angle) * enemy.radius;
        const sy = Math.sin(enemy.angle) * enemy.radius;
        shockwaves.push({
          x: sx, y: sy, maxRadius: 42, color: '#f266c8',
          createdAt: simTimeMs, expiresAt: simTimeMs + 280,
        });
        const childHp = Math.max(10, Math.round(enemy.maxHp * 0.28));
        for (const offset of [-0.16, 0.16]) {
          enemies.push({
            kind: 'small',
            angle: enemy.angle + offset,
            radius: Math.max(CORE_RADIUS + 26, enemy.radius + 6),
            hp: childHp, maxHp: childHp, shield: 0, maxShield: 0,
            speed: 32, damage: Math.max(6, Math.round(enemy.damage * 0.55)),
            scrap: Math.max(4, Math.round(enemy.scrap * 0.25)),
            isBossUnit: false, bossTitle: null,
            phase1Triggered: true, phase2Triggered: true, frozenUntil: -Infinity,
          });
        }
      }
    }
  }

  function triggerBreach() {
    clearDrag();
    selectedSlot = null;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();

    let earnedCrystals = 0;
    const breachKey = `${state.bestWave}:${Math.floor(state.totalKills / 10)}`;
    if (Meta && metaState && breachKey !== lastBreachCrystalKey) {
      const reward = Meta.computeBreachCrystals(state.wave, state.totalKills, state.difficulty);
      if (reward > 0) {
        const res = Meta.grantCrystals(metaState, reward, Date.now());
        metaState = res.state;
        earnedCrystals = res.gained;
        lastBreachCrystalKey = breachKey;
        logThreat(`💎 核心击穿结算：回收 +${earnedCrystals} 深渊结晶`);
      }
    }
    recordMetaProgress({ wave: state.wave });

    $('breach-wave').textContent = numFmt.format(state.wave);
    $('breach-best').textContent = numFmt.format(state.bestWave);
    $('breach-kills').textContent = numFmt.format(state.totalKills);
    const bc = $('breach-crystals');
    if (bc) bc.textContent = `+${numFmt.format(earnedCrystals)} 💎`;
    $('breach-modal').hidden = false;
    $('breach-title').focus({ preventScroll: true });
    persistNow();
  }

  function simulateStep(ms) {
    const dt = ms / 1000;
    simTimeMs += ms;

    // Expire visual effects
    for (let i = shotEffects.length - 1; i >= 0; i--) {
      if (simTimeMs >= shotEffects[i].expiresAt) shotEffects.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      if (simTimeMs >= shockwaves[i].expiresAt) shockwaves.splice(i, 1);
    }
    for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
      if (simTimeMs >= muzzleFlashes[i].expiresAt) muzzleFlashes.splice(i, 1);
    }
    for (let i = vortices.length - 1; i >= 0; i--) {
      if (simTimeMs >= vortices[i].expiresAt) vortices.splice(i, 1);
    }
    for (let i = acidPools.length - 1; i >= 0; i--) {
      if (simTimeMs >= acidPools[i].expiresAt) acidPools.splice(i, 1);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      if (simTimeMs >= bubbles[i].expiresAt) bubbles.splice(i, 1);
    }

    // Passive core regeneration & Harvester economy income
    if (state.hp < stats.maxHp && state.hp > 0) {
      state.hp = Math.min(stats.maxHp, state.hp + stats.regen * dt);
    }
    if (stats.scrapPerSec > 0) {
      harvesterScrapAcc += stats.scrapPerSec * dt;
      if (harvesterScrapAcc >= 1) {
        const gained = Math.floor(harvesterScrapAcc);
        harvesterScrapAcc -= gained;
        state.scrap += gained;
      }
    }

    // Acid DOT ticks on afflicted enemies
    for (const enemy of enemies) {
      if (enemy.hp > 0 && enemy.acidDps > 0 && simTimeMs < (enemy.acidUntil || -Infinity)) {
        applyDamageToEnemy(enemy, enemy.acidDps * dt);
      }
    }

    // Nano-Repair Bay periodic temporary shield
    if (stats.shieldMax > 0 && stats.shieldIntervalMs > 0) {
      shieldTimerMs += ms;
      if (shieldTimerMs >= stats.shieldIntervalMs) {
        shieldTimerMs -= stats.shieldIntervalMs;
        if (shieldHp < stats.shieldMax) {
          shieldHp = stats.shieldMax;
          shockwaves.push({
            x: 0, y: 0, maxRadius: CORE_RADIUS + 18, color: '#4ef29b',
            createdAt: simTimeMs, expiresAt: simTimeMs + 380,
          });
        }
      }
    }

    // Cryo Resonance periodic global freeze pulse (respects immuneFreeze)
    if (stats.freezeIntervalMs > 0 && enemies.length > 0) {
      cryoTimerMs += ms;
      if (cryoTimerMs >= stats.freezeIntervalMs) {
        cryoTimerMs -= stats.freezeIntervalMs;
        const freezeEnd = simTimeMs + stats.freezeDurationMs;
        for (const enemy of enemies) {
          if (enemy.hp > 0 && !enemy.immuneFreeze) {
            enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, freezeEnd);
          }
        }
        shockwaves.push({
          x: 0, y: 0, maxRadius: DISTANCE_TO_SLOT + 180, color: '#6ce8ff',
          createdAt: simTimeMs, expiresAt: simTimeMs + 520,
        });
        audio?.playFreeze();
        logThreat(`❄ 极寒共鸣释放 · 冻结敌群 ${(stats.freezeDurationMs / 1000).toFixed(1)}s`);
      }
    }

    // All attacking towers fire by true attack interval (turret, torpedo, laser, emp, drone, gravity, acid)
    const vulnMult = 1 + stats.vulnerability;
    const techDmgMult = (stats.firepowerMult || 1) * (1 + (stats.auraDamageBonus || 0));
    const rateMult = (skills.isOverdriveActive(simTimeMs) ? 2 : 1) * (1 + (stats.auraFireRateBonus || 0));
    const attackingSet = new Set(ATTACKING_MODULE_TYPES);

    for (const mod of state.loadout) {
      if (!mod || !attackingSet.has(mod.type)) continue;
      if (simTimeMs < (mod.jammedUntil || -Infinity)) {
        mod.target = null;
        continue;
      }
      const mStats = moduleStats(mod.type, mod.level, mod.branch);
      const ringBonus = getRingBonusForSlot(mod.slot);
      const rb = getRelicBonuses();
      const isOverclocked = simTimeMs < (mod.overclockUntil || -Infinity);
      const effectiveRange = ((mStats.range || 195) + stats.rangeBonus) * ringBonus.rangeMult * rb.rangeMult;
      const { x, y } = positions[mod.slot];

      const inRange = [];
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || !isEnemyVisible(enemy)) continue;
        const dist = Math.hypot(enemy.radius * Math.cos(enemy.angle) - x, enemy.radius * Math.sin(enemy.angle) - y);
        if (dist <= effectiveRange) inRange.push(enemy);
      }
      const ordered = sortTargets(inRange, mod.priority || 'nearest');
      const target = ordered[0] || null;
      mod.target = target;

      // Track laser focus ramp time
      if (mod.type === 'laser') {
        if (target && mod.lockedTarget === target) {
          mod.lockTimeMs = Math.min(3000, (mod.lockTimeMs || 0) + ms);
        } else {
          mod.lockedTarget = target;
          mod.lockTimeMs = 0;
        }
      }

      const outerBonus = ringBonus.ring === 2 ? (1 + rb.outerFireRateBonus) : 1;
      const modRateMult = rateMult * outerBonus * (isOverclocked ? OVERCLOCK_RATE_MULT : 1);
      mod.fireCooldownMs = Math.max(0, (mod.fireCooldownMs || 0) - ms * modRateMult);
      if (!target || mod.fireCooldownMs > 0) continue;
      mod.fireCooldownMs = mStats.fireIntervalMs;

      audio?.playShoot(mod.branch === 'heavy' || mod.type === 'torpedo' ? 'heavy' : mod.branch === 'plasma' || mod.type === 'emp' ? 'plasma' : null);

      const effCritChance = stats.critChance + (isOverclocked ? OVERCLOCK_CRIT_BONUS : 0);
      const isCrit = effCritChance > 0 && Math.random() < effCritChance;
      const critMult = isCrit ? stats.critMultiplier : 1;
      const rampMult = mod.type === 'laser' && mStats.rampMaxBonus > 0
        ? 1 + mStats.rampMaxBonus * ((mod.lockTimeMs || 0) / 3000)
        : 1;
      const penMult = (mStats.armorPenBonus > 0 && (target.kind === 'medium' || target.kind === 'giant' || target.kind === 'aegis'))
        ? (1 + mStats.armorPenBonus)
        : 1;
      const shotDamage = mStats.damagePerShot * techDmgMult * ringBonus.damageMult * vulnMult * penMult * critMult * rampMult;
      const shieldMult = mStats.shieldDamageMult || 1;
      const tx = Math.cos(target.angle) * target.radius;
      const ty = Math.sin(target.angle) * target.radius;
      const fireAngle = Math.atan2(ty - y, tx - x);
      const isHeavyFire = mod.branch === 'heavy' || mod.type === 'torpedo';
      mod.recoilUntil = simTimeMs + 115;
      mod.recoilAngle = fireAngle;
      mod.recoilStrength = isHeavyFire ? 5.5 : 3.2;
      if (!motion.matches) {
        muzzleFlashes.push({
          x: x + Math.cos(fireAngle) * 18,
          y: y + Math.sin(fireAngle) * 18,
          angle: fireAngle,
          color: mStats.color || '#3fe0c4',
          size: isHeavyFire ? 13 : 8.5,
          createdAt: simTimeMs,
          expiresAt: simTimeMs + 95,
        });
      }

      // Projectile-based towers: Heavy Cannon & Torpedo Launcher
      if ((mod.type === 'turret' && mStats.aoeRadius > 0) || mod.type === 'torpedo') {
        const salvo = mStats.salvoCount || 1;
        for (let s = 0; s < salvo; s++) {
          const tUnit = ordered[s % ordered.length];
          const ttx = Math.cos(tUnit.angle) * tUnit.radius;
          const tty = Math.sin(tUnit.angle) * tUnit.radius;
          projectiles.push({
            kind: mod.type === 'torpedo' ? 'torpedo' : 'shell',
            sx: x, sy: y, x, y, tx: ttx, ty: tty, target: tUnit,
            speed: mStats.projectileSpeed || 380,
            damage: shotDamage,
            aoeRadius: mStats.aoeRadius,
            aoeDamageRatio: mStats.aoeDamageRatio,
            color: mStats.color || '#ff7b3b',
            isCrit,
            sourceMod: mod,
          });
        }
        continue;
      }

      // Multi-beam Laser (Prism / Meltdown)
      if (mod.type === 'laser') {
        const beamCount = Math.min(ordered.length, mStats.beamTargets || 1);
        const rampBoost = (mod.lockTimeMs || 0) / 3000;
        for (let b = 0; b < beamCount; b++) {
          const tUnit = ordered[b];
          const ttx = Math.cos(tUnit.angle) * tUnit.radius;
          const tty = Math.sin(tUnit.angle) * tUnit.radius;
          shotEffects.push({
            kind: 'laser',
            x1: x, y1: y, x2: ttx, y2: tty,
            color: mStats.color || '#ff5ca8',
            width: (mod.branch === 'meltdown' ? 4.2 : 3.0) + rampBoost * 3.4,
            createdAt: simTimeMs, expiresAt: simTimeMs + 220,
          });
          applyDamageToEnemy(tUnit, shotDamage, isCrit ? 'crit' : '', 1, mod);
        }
        continue;
      }

      // Gravity Singularity Tower (pull / repulsor AOE + spinning black-hole vortex)
      if (mod.type === 'gravity') {
        vortices.push({
          x: tx, y: ty, radius: mStats.aoeRadius || 72, color: mStats.color || '#a36bff',
          createdAt: simTimeMs, expiresAt: simTimeMs + 720,
        });
        shockwaves.push({
          x: tx, y: ty, maxRadius: mStats.aoeRadius || 72, color: mStats.color || '#a36bff',
          createdAt: simTimeMs, expiresAt: simTimeMs + 340,
        });
        for (const enemy of enemies) {
          if (enemy.hp <= 0) continue;
          const ex = Math.cos(enemy.angle) * enemy.radius;
          const ey = Math.sin(enemy.angle) * enemy.radius;
          const d = Math.hypot(ex - tx, ey - ty);
          if (d <= (mStats.aoeRadius || 72)) {
            applyDamageToEnemy(enemy, enemy === target ? shotDamage : shotDamage * (mStats.aoeDamageRatio || 0.7), isCrit ? 'crit' : '', 1, mod);
            if (mStats.pullRadius > 0 && d > 6) {
              // Pull enemy toward singularity impact center
              const pull = Math.min(d - 4, mStats.pullStrength || 24);
              const nx = ex + ((tx - ex) / d) * pull;
              const ny = ey + ((ty - ey) / d) * pull;
              enemy.angle = Math.atan2(ny, nx);
              enemy.radius = Math.max(CORE_RADIUS + 18, Math.hypot(nx, ny));
            }
            if (mStats.knockback > 0) {
              enemy.radius += mStats.knockback * (enemy.isBossUnit ? 0.35 : 1);
            }
          }
        }
        continue;
      }

      // Acid Corrosive Tower (splash DOT + armor shred + bubbling acid pool)
      if (mod.type === 'acid') {
        shotEffects.push({
          kind: 'acid',
          x1: x, y1: y, x2: tx, y2: ty,
          color: mStats.color || '#95f042', width: 3.0,
          createdAt: simTimeMs, expiresAt: simTimeMs + 180,
        });
        acidPools.push({
          x: tx, y: ty, radius: Math.max(24, (mStats.aoeRadius || 36) * 0.72), color: mStats.color || '#95f042',
          createdAt: simTimeMs, expiresAt: simTimeMs + 2100,
        });
        shockwaves.push({
          x: tx, y: ty, maxRadius: mStats.aoeRadius || 36, color: mStats.color || '#95f042',
          createdAt: simTimeMs, expiresAt: simTimeMs + 280,
        });
        for (const enemy of enemies) {
          if (enemy.hp <= 0) continue;
          const ex = Math.cos(enemy.angle) * enemy.radius;
          const ey = Math.sin(enemy.angle) * enemy.radius;
          const d = Math.hypot(ex - tx, ey - ty);
          if (enemy === target || d <= (mStats.aoeRadius || 36)) {
            applyDamageToEnemy(enemy, enemy === target ? shotDamage : shotDamage * (mStats.aoeDamageRatio || 0.6), isCrit ? 'crit' : '', 1, mod);
            enemy.acidDps = Math.max(enemy.acidDps || 0, mStats.acidDps || 0);
            enemy.armorShred = Math.max(enemy.armorShred || 0, mStats.armorShred || 0);
            enemy.acidUntil = Math.max(enemy.acidUntil || 0, simTimeMs + (mStats.acidDurationMs || 4000));
          }
        }
        continue;
      }

      // EMP / Drone / Direct Turret (bolt + optional AOE stun + optional chain + optional core heal)
      shotEffects.push({
        kind: mod.type === 'emp' ? 'emp' : mod.type === 'drone' ? 'drone' : 'bolt',
        x1: x, y1: y, x2: tx, y2: ty,
        color: mStats.color || '#2ee6c9',
        width: mod.branch === 'plasma' || mod.type === 'emp' ? 2.8 : 2.2,
        jagged: mod.type === 'emp',
        createdAt: simTimeMs,
        expiresAt: simTimeMs + (mod.type === 'emp' ? 210 : mod.branch === 'plasma' ? 130 : 165),
      });
      if (mod.type === 'drone' && mStats.coreHealPerShot > 0 && state.hp > 0) {
        state.hp = Math.min(stats.maxHp, state.hp + mStats.coreHealPerShot);
      }
      if (mod.type === 'emp' && mStats.aoeRadius > 0) {
        shockwaves.push({
          x: tx, y: ty, maxRadius: mStats.aoeRadius, color: mStats.color || '#6e9eff',
          createdAt: simTimeMs, expiresAt: simTimeMs + 280,
        });
        for (const enemy of enemies) {
          if (enemy.hp <= 0) continue;
          const ex = Math.cos(enemy.angle) * enemy.radius;
          const ey = Math.sin(enemy.angle) * enemy.radius;
          const d = Math.hypot(ex - tx, ey - ty);
          if (enemy === target || d <= mStats.aoeRadius) {
            applyDamageToEnemy(enemy, enemy === target ? shotDamage : shotDamage * (mStats.aoeDamageRatio || 0.6), isCrit ? 'crit' : '', shieldMult, mod);
            if (mStats.stunDurationMs > 0) {
              enemy.stunUntil = Math.max(enemy.stunUntil || 0, simTimeMs + mStats.stunDurationMs * (enemy.isBossUnit ? 0.35 : 1));
            }
          }
        }
      } else {
        applyDamageToEnemy(target, shotDamage, isCrit ? 'crit' : '', shieldMult, mod);
        if (mStats.stunDurationMs > 0) {
          target.stunUntil = Math.max(target.stunUntil || 0, simTimeMs + mStats.stunDurationMs * (target.isBossUnit ? 0.35 : 1));
        }
      }

      if (mStats.chainTargets > 0) {
        const hitSet = new Set([target]);
        let prevX = tx;
        let prevY = ty;
        for (let c = 0; c < mStats.chainTargets; c++) {
          let bestNext = null;
          let bestDist = mStats.chainRange;
          for (const other of enemies) {
            if (other.hp <= 0 || hitSet.has(other)) continue;
            const ox = Math.cos(other.angle) * other.radius;
            const oy = Math.sin(other.angle) * other.radius;
            const d = Math.hypot(ox - prevX, oy - prevY);
            if (d <= bestDist) {
              bestDist = d;
              bestNext = other;
            }
          }
          if (!bestNext) break;
          hitSet.add(bestNext);
          const nx = Math.cos(bestNext.angle) * bestNext.radius;
          const ny = Math.sin(bestNext.angle) * bestNext.radius;
          shotEffects.push({
            x1: prevX, y1: prevY, x2: nx, y2: ny,
            color: mod.type === 'emp' ? '#b8a3ff' : '#80f7ff',
            width: 2,
            jagged: true,
            createdAt: simTimeMs,
            expiresAt: simTimeMs + 170,
          });
          applyDamageToEnemy(bestNext, shotDamage * mStats.chainDamageRatio, '', shieldMult, mod);
          if (mStats.stunDurationMs > 0) {
            bestNext.stunUntil = Math.max(bestNext.stunUntil || 0, simTimeMs + mStats.stunDurationMs * (bestNext.isBossUnit ? 0.35 : 1));
          }
          prevX = nx;
          prevY = ny;
        }
      }
    }

    // Advance heavy cannon projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const proj = projectiles[i];
      if (proj.target && proj.target.hp > 0) {
        proj.tx = Math.cos(proj.target.angle) * proj.target.radius;
        proj.ty = Math.sin(proj.target.angle) * proj.target.radius;
      }
      const dx = proj.tx - proj.x;
      const dy = proj.ty - proj.y;
      const dist = Math.hypot(dx, dy);
      const step = proj.speed * dt;
      if (dist <= step + 8) {
        // Impact & AOE splash!
        projectiles.splice(i, 1);
        audio?.playExplosion();
        shockwaves.push({
          x: proj.tx, y: proj.ty, maxRadius: proj.aoeRadius, color: proj.color,
          createdAt: simTimeMs, expiresAt: simTimeMs + 280,
        });
        if (!motion.matches) flash(shakeWrap, 'shaking', 140);
        for (const enemy of enemies) {
          if (enemy.hp <= 0) continue;
          const ex = Math.cos(enemy.angle) * enemy.radius;
          const ey = Math.sin(enemy.angle) * enemy.radius;
          const d = Math.hypot(ex - proj.tx, ey - proj.ty);
          if (enemy === proj.target) {
            applyDamageToEnemy(enemy, proj.damage, proj.isCrit ? 'crit' : 'heavy', 1, proj.sourceMod);
            const freezeMs = getRelicBonuses().cryoShellFreezeMs;
            if (freezeMs > 0 && !enemy.immuneFreeze) {
              enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, simTimeMs + freezeMs);
            }
          } else if (d <= proj.aoeRadius) {
            applyDamageToEnemy(enemy, proj.damage * proj.aoeDamageRatio, 'heavy', 1, proj.sourceMod);
            const freezeMs = getRelicBonuses().cryoShellFreezeMs;
            if (freezeMs > 0 && !enemy.immuneFreeze) {
              enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, simTimeMs + freezeMs);
            }
          }
        }
      } else {
        proj.x += (dx / dist) * step;
        proj.y += (dy / dist) * step;
        if (!motion.matches && Math.random() < (proj.kind === 'torpedo' ? 0.65 : 0.45)) {
          bubbles.push({
            x: proj.x + (Math.random() - 0.5) * 4,
            y: proj.y + (Math.random() - 0.5) * 4,
            r: proj.kind === 'torpedo' ? 2.6 + Math.random() * 2 : 1.8 + Math.random() * 1.6,
            color: proj.kind === 'torpedo' ? '#d4f7ff' : proj.color,
            createdAt: simTimeMs,
            expiresAt: simTimeMs + (proj.kind === 'torpedo' ? 420 : 240),
          });
        }
      }
    }

    // Enemy movement & core impact
    const activeSlow = skills.isSonarActive(simTimeMs)
      ? Math.max(stats.passiveSlow, SONAR_PULSE.slow)
      : stats.passiveSlow;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (enemy.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }
      const isFrozen = !enemy.immuneFreeze && (simTimeMs < (enemy.frozenUntil || -Infinity) || simTimeMs < (enemy.stunUntil || -Infinity));
      const speedFactor = isFrozen ? 0 : (1 - activeSlow);
      enemy.radius -= enemy.speed * speedFactor * dt;

      // Jammer enemy periodic tower EMP jamming
      if (enemy.jamTargets > 0 && enemy.jamIntervalMs > 0 && !isFrozen && enemy.radius <= DISTANCE_TO_SLOT + 165) {
        enemy.jamTimerMs = (enemy.jamTimerMs || 0) - ms;
        if (enemy.jamTimerMs <= 0) {
          enemy.jamTimerMs = enemy.jamIntervalMs;
          const ex = Math.cos(enemy.angle) * enemy.radius;
          const ey = Math.sin(enemy.angle) * enemy.radius;
          jamRandomTowers(enemy.jamTargets, enemy.jamDurationMs || 2600, ex, ey);
        }
      }

      if (enemy.radius <= CORE_RADIUS) {
        enemies.splice(i, 1);
        let taken = Math.max(1, Math.round(enemy.damage * (1 - stats.damageReduction)));
        if (shieldHp > 0) {
          const absorbed = Math.min(shieldHp, taken);
          shieldHp -= absorbed;
          taken -= absorbed;
        }
        if (taken > 0) {
          state.hp = Math.max(0, state.hp - taken);
        }
        lastHitAt = simTimeMs;
        audio?.playCoreHit();
        if (!motion.matches) {
          if (threeActive) threeStage.triggerCoreHit();
          flash(game, 'core-pulse', 400);
          flash(shakeWrap, 'shaking', 160);
        }

        // Thorns Bastion retaliation shockwave
        if (stats.thornsDamage > 0) {
          audio?.playThorns();
          shockwaves.push({
            x: 0, y: 0, maxRadius: DISTANCE_TO_SLOT * 1.15, color: '#b47cff',
            createdAt: simTimeMs, expiresAt: simTimeMs + 300,
          });
          for (const other of enemies) {
            if (other.hp <= 0 || other.radius > DISTANCE_TO_SLOT * 1.15) continue;
            other.radius += stats.thornsKnockback;
            applyDamageToEnemy(other, stats.thornsDamage, 'thorns');
          }
        }

        logThreat(taken > 0
          ? `核心受击 −${taken} · 完整度 ${percent.format(state.hp / stats.maxHp)}`
          : `护盾格挡冲击 · 剩余护盾 ${Math.round(shieldHp)}`);
        if (state.hp <= 0) {
          triggerBreach();
          return;
        }
      }
    }

    // Wave clear -> bonus, stage-clear supply chest (every 10 waves), or next wave
    if (enemies.length === 0 && !currentWaveDef && nextWaveAt !== null && simTimeMs >= nextWaveAt) {
      spawnWave(state.wave);
    } else if (enemies.length === 0 && currentWaveDef) {
      if (nextWaveAt === null) {
        const prevWave = state.wave;
        const zone = Zones.getZoneForWave(prevWave);
        const diff = getCurrentDifficulty();
        const bonus = Math.round(currentWaveDef.clearBonus * zone.scrapMult * diff.scrapMult * (1 + stats.scrapBonus)) + (stats.waveBonusScrap || 0);
        state.scrap += bonus;
        logThreat(`第 ${prevWave} 波清剿完成 · 奖励 ⚙ ${bonus}`);
        state.wave += 1;
        if (state.wave > state.bestWave) state.bestWave = state.wave;

        if (nodeWavesRemaining > 0) {
          nodeWavesRemaining -= 1;
          if (nodeWavesRemaining <= 0 && state.expedition?.activeNodeId) {
            finishExpeditionCombatNode();
            return;
          }
          nextWaveTotalWaitMs = 4500;
          nextWaveAt = simTimeMs + nextWaveTotalWaitMs;
          persistNow();
          return;
        }

        if (Chest.isStageClearWave(prevWave)) {
          const clearedStage = Chest.getStageNumber(prevWave);
          if (Meta && metaState) {
            const stageCrystals = Meta.computeStageClearCrystals(clearedStage, state.difficulty);
            const grantRes = Meta.grantCrystals(metaState, stageCrystals, Date.now());
            metaState = grantRes.state;
            logThreat(`💎 第 ${clearedStage} 关通关结算：获得 +${grantRes.gained} 深渊结晶！`);
          }
          recordMetaProgress({
            wave: state.wave,
            clearedStage,
            clearedDifficulty: clearedStage >= 4 ? state.difficulty : null,
          });
          const choices = Chest.drawChestChoices(CHEST_POOL_MODULES, state.unlockedModules, 2);
          if (choices.length > 0) {
            state.pendingChest = {
              stage: clearedStage,
              choices,
              rerollsLeft: getMetaBonuses().chestRerolls,
            };
            currentWaveDef = null;
            nextWaveAt = null;
            persistNow();
            openChestModal(state.pendingChest);
            return;
          }
        } else if (state.wave >= 30) {
          recordMetaProgress({ wave: state.wave });
        }

        if (Zones.isZoneTransition(prevWave, state.wave)) {
          applyZoneVisuals(state.wave, true);
        }
        nextWaveTotalWaitMs = 4500;
        nextWaveAt = simTimeMs + nextWaveTotalWaitMs;
        persistNow();
      } else if (simTimeMs >= nextWaveAt) {
        spawnWave(state.wave);
      }
    }
  }

  function useSonar() {
    if (!flow.getState().canInteract) return;
    const res = skills.trigger('sonar', simTimeMs);
    if (!res.ok) return;
    audio?.unlock();
    audio?.playSonar();
    const sonarShred = getRelicBonuses().sonarArmorShred;
    if (sonarShred > 0) {
      for (const enemy of enemies) {
        if (enemy.hp > 0) {
          enemy.armorShred = Math.max(enemy.armorShred || 0, sonarShred);
          enemy.acidUntil = Math.max(enemy.acidUntil || 0, simTimeMs + 5000);
        }
      }
    }
    if (!motion.matches) {
      if (threeActive) threeStage.triggerSonarPulse();
      else addEffect('sonar-ring', 3000);
    }
    logThreat('声呐脉冲释放 · 敌群大幅减速 4s');
    renderHud();
  }

  function useOrbitalStrike() {
    if (!flow.getState().canInteract) return;
    const res = skills.trigger('orbital', simTimeMs);
    if (!res.ok) return;
    audio?.unlock();
    audio?.playExplosion();
    if (!motion.matches) flash(shakeWrap, 'shaking', 220);
    shockwaves.push({
      x: 0, y: 0, maxRadius: Math.max(width, height) * 0.55, color: '#ff8a52',
      createdAt: simTimeMs, expiresAt: simTimeMs + 420,
    });
    const snapshot = enemies.slice();
    let hitCount = 0;
    for (const enemy of snapshot) {
      if (enemy.hp <= 0) continue;
      hitCount += 1;
      const ex = Math.cos(enemy.angle) * enemy.radius;
      const ey = Math.sin(enemy.angle) * enemy.radius;
      shotEffects.push({
        x1: ex, y1: -height / 2, x2: ex, y2: ey,
        color: '#ffd166', width: 4.5,
        createdAt: simTimeMs, expiresAt: simTimeMs + 220,
      });
      const dmg = Zones.computeOrbitalDamage({
        maxHp: enemy.maxHp,
        isBoss: enemy.isBossUnit,
        wave: state.wave,
      });
      applyDamageToEnemy(enemy, dmg, 'crit');
    }
    logThreat(`☄ 轨道离子轰炸命中 ${hitCount} 个目标！`);
    renderHud();
  }

  function useOverdrive() {
    if (!flow.getState().canInteract) return;
    const res = skills.trigger('overdrive', simTimeMs);
    if (!res.ok) return;
    audio?.unlock();
    audio?.playEvolve('beacon');
    shockwaves.push({
      x: 0, y: 0, maxRadius: DISTANCE_TO_SLOT + 55, color: '#ffd166',
      createdAt: simTimeMs, expiresAt: simTimeMs + 400,
    });
    logThreat('⚡ 超载协议激活 · 全体炮塔射速翻倍 6s！');
    renderHud();
  }

  function persistNow() {
    if (!initialized || resettingSave) return;
    const res = Storage.saveState(state);
    lastSaveNow = performance.now();
    const hint = $('save-hint');
    if (hint) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      hint.textContent = res.ok ? `已自动存档 · ${hh}:${mm}:${ss}` : '存档写入受限（内存运行）';
    }
  }

  function fitCanvases() {
    width = arena.clientWidth;
    height = arena.clientHeight;
    fxLayer.style.setProperty('--ring-end', 1 + Math.hypot(width, height) / (2 * CORE_RADIUS));
    const dpr = window.devicePixelRatio || 1;
    for (const ctx of [scene, combat]) {
      ctx.canvas.width = Math.round(width * dpr);
      ctx.canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    threeStage?.resize(width, height);
  }

  function syncStage() {
    if (!stageAttempted && width && height && !motion.matches && window.PlayloopThreeStage) {
      stageAttempted = true;
      threeStage = window.PlayloopThreeStage.createStage(stageCanvas, {
        coreRadius: CORE_RADIUS, slotRadius: DISTANCE_TO_SLOT, slotCount: MAX_SLOTS,
      });
      threeStage?.resize(width, height);
    }
    threeActive = Boolean(threeStage && !stageContextLost && !motion.matches);
    stageCanvas.hidden = !threeActive;
    game.classList.toggle('three-active', threeActive);
  }

  function paintWater(now) {
    scene.clearRect(0, 0, width, height);
    scene.fillStyle = '#cfe9f2';
    for (const p of particles) {
      const life = motion.matches ? 0 : (now / 2500 + p.x) % 1;
      const y = p.y * height - life * 60;
      scene.globalAlpha = motion.matches ? p.alpha : p.alpha * Math.sin(life * Math.PI);
      scene.beginPath();
      scene.arc(p.x * width, y, p.radius, 0, fullTurn);
      scene.fill();
    }
    scene.globalAlpha = 1;
  }

  function paintStage(now) {
    if (!threeActive) {
      paintWater(now);
      return;
    }
    stageState.dt = (now - (stageState.now || now)) / 1000;
    stageState.now = now;
    stageState.phase = 'battle';
    stageState.hpRatio = state.hp / stats.maxHp;
    stageState.dangerLevel = Number(stageState.hpRatio < 0.5 ||
      enemies.some((enemy) => enemy.radius < DISTANCE_TO_SLOT * 1.1));
    stageState.reducedMotion = motion.matches;
    threeStage.update(stageState);
  }

  function enemyHitScale(age) {
    if (age < 40) return 0.86 + 0.14 * (1 - age / 40) ** 3;
    const t = (age - 120) / 80;
    return 0.86 + 0.14 * (1 + 2.70158 * t ** 3 + 1.70158 * t ** 2);
  }

  function drawEnemy(enemy) {
    const { kind, angle, radius } = enemy;
    const isFrozen = simTimeMs < (enemy.frozenUntil || -Infinity);
    const visible = isEnemyVisible(enemy);
    combat.save();
    combat.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
    if (enemy.stealth && !visible) {
      combat.globalAlpha = 0.24;
    } else if (enemy.stealth && visible) {
      // Glowing cyan sonar lock-on reticle on revealed stealth enemy
      combat.save();
      combat.strokeStyle = '#62e8ff';
      combat.lineWidth = 1.4;
      combat.setLineDash([4, 3]);
      combat.beginPath();
      combat.arc(0, 0, 22, 0, fullTurn);
      combat.stroke();
      combat.restore();
    }

    if (enemy.hp < enemy.maxHp || enemy.shield > 0) {
      const barW = kind === 'giant' ? 46 : (kind === 'medium' || kind === 'aegis' || kind === 'splitter') ? 30 : 20;
      const barY = kind === 'giant' ? -44 : (kind === 'medium' || kind === 'aegis' || kind === 'splitter') ? -24 : -18;
      combat.fillStyle = '#06121acc';
      combat.fillRect(-barW / 2, barY, barW, 4);
      combat.fillStyle = isFrozen ? '#6ce8ff' : kind === 'giant' ? '#ff5a3c' : kind === 'splitter' ? '#f266c8' : '#3fe0c4';
      combat.fillRect(-barW / 2, barY, barW * Math.max(0, enemy.hp / enemy.maxHp), 4);
      if (enemy.shield > 0 && enemy.maxShield > 0) {
        combat.fillStyle = '#5ceeff';
        combat.fillRect(-barW / 2, barY - 4, barW * Math.max(0, enemy.shield / enemy.maxShield), 3);
      }
    }

    if (isFrozen) {
      combat.strokeStyle = '#6ce8ffaa';
      combat.lineWidth = 2;
      combat.beginPath();
      combat.arc(0, 0, kind === 'giant' ? 30 : kind === 'medium' ? 20 : 14, 0, fullTurn);
      combat.stroke();
    }

    combat.rotate(angle - Math.PI / 2);
    const hitAge = motion.matches ? Infinity : simTimeMs - (enemyHits.get(enemy)?.at ?? -Infinity);
    if (hitAge < 120) {
      const scale = enemyHitScale(hitAge);
      combat.scale(scale, scale);
    }

    // Active front shield arc for Aegis & shielded Boss
    if (enemy.shield > 0) {
      combat.save();
      combat.strokeStyle = '#6ce8ffdd';
      combat.lineWidth = kind === 'giant' ? 3.5 : 2.5;
      combat.beginPath();
      combat.arc(0, 0, kind === 'giant' ? 38 : 19, Math.PI * 0.15, Math.PI * 0.85);
      combat.stroke();
      combat.restore();
    }

    // Distinct Boss sprite when available
    if (enemy.bossSprite && bossSprites[enemy.bossSprite]?.complete && bossSprites[enemy.bossSprite].naturalWidth > 0) {
      const bossImg = bossSprites[enemy.bossSprite];
      if (!motion.matches && !isFrozen) combat.rotate(Math.sin(simTimeMs / 240) * 0.05);
      if (hitAge < 90) combat.filter = 'brightness(2.2) contrast(1.1)';
      else if (isFrozen) combat.filter = 'hue-rotate(25deg) brightness(1.35)';
      combat.drawImage(bossImg, -52, -52, 104, 104);
      combat.filter = 'none';
      combat.restore();
      return;
    }

    const spriteEntry = enemySprites[kind];
    if (spriteEntry?.image?.complete && spriteEntry.image.naturalWidth > 0) {
      const { image: sprite, width: spriteWidth, height: spriteHeight } = spriteEntry;
      if (!motion.matches && kind === 'small' && !isFrozen) {
        const scale = 1 + 0.05 * Math.sin(simTimeMs / 180 + angle);
        combat.scale(scale, scale);
      }
      if (!motion.matches && kind === 'giant' && !isFrozen) combat.rotate(Math.sin(simTimeMs / 240) * 0.06);
      if (hitAge < 90) combat.filter = 'brightness(2.5) contrast(1.1)';
      else if (isFrozen) combat.filter = 'hue-rotate(25deg) brightness(1.35)';
      combat.drawImage(sprite, -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
      combat.filter = 'none';
      combat.restore();
      return;
    }

    // Bespoke procedural deep-sea enemy visuals for V3 new enemies
    if (kind === 'eel') {
      const wiggle = motion.matches || isFrozen ? 0 : Math.sin(simTimeMs / 90 + angle * 4) * 3.5;
      combat.strokeStyle = hitAge < 90 ? '#ffffff' : '#52f0ff';
      combat.fillStyle = '#0d4e66';
      combat.lineWidth = 2;
      combat.beginPath();
      combat.moveTo(0, 12);
      combat.quadraticCurveTo(5 + wiggle, 2, 0, -13);
      combat.quadraticCurveTo(-5 + wiggle, 2, 0, 12);
      combat.fill();
      combat.stroke();
      combat.fillStyle = '#c8ffff';
      combat.beginPath();
      combat.arc(0, 6, 2.5, 0, fullTurn);
      combat.fill();
      combat.restore();
      return;
    }

    if (kind === 'splitter') {
      const pulse = motion.matches || isFrozen ? 1 : 1 + 0.08 * Math.sin(simTimeMs / 170 + angle);
      combat.scale(pulse, pulse);
      combat.strokeStyle = hitAge < 90 ? '#ffffff' : '#ff7ae5';
      combat.fillStyle = '#47154a';
      combat.lineWidth = 2;
      combat.beginPath();
      combat.arc(0, 0, 14, 0, fullTurn);
      combat.fill();
      combat.stroke();
      combat.fillStyle = '#ff9ef0';
      combat.beginPath();
      combat.arc(-4.5, 0, 4, 0, fullTurn);
      combat.arc(4.5, 0, 4, 0, fullTurn);
      combat.fill();
      combat.restore();
      return;
    }

    if (kind === 'aegis') {
      combat.strokeStyle = hitAge < 90 ? '#ffffff' : '#5ceeff';
      combat.fillStyle = '#14384a';
      combat.lineWidth = 2.2;
      combat.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 14;
        if (i === 0) combat.moveTo(px, py);
        else combat.lineTo(px, py);
      }
      combat.closePath();
      combat.fill();
      combat.stroke();
      combat.fillStyle = '#7ef6ff';
      combat.beginPath();
      combat.arc(0, 0, 4.5, 0, fullTurn);
      combat.fill();
      combat.restore();
      return;
    }

    combat.strokeStyle = hitAge < 90 ? '#fff' : isFrozen ? '#6ce8ff' : '#2ee6c9';
    combat.fillStyle = '#144453';
    combat.beginPath();
    combat.arc(0, 0, kind === 'giant' ? 18 : kind === 'medium' ? 12 : 8, 0, fullTurn);
    combat.fill();
    combat.stroke();
    combat.restore();
  }

  function paintCombat() {
    combat.clearRect(0, 0, width, height);
    core.classList.toggle('hit', !motion.matches && simTimeMs - lastHitAt < 90);
    combat.save();
    combat.translate(width / 2, height / 2);

    // Selected tower live range ring preview
    if (selectedSlot !== null && flow.getState().canInteract) {
      const sel = state.loadout[selectedSlot];
      const selPos = positions[selectedSlot];
      if (sel && selPos && ATTACKING_MODULE_TYPES.includes(sel.type)) {
        const selStats = moduleStats(sel.type, sel.level, sel.branch);
        const r = (selStats.range || 195) + stats.rangeBonus;
        const ringColor = selStats.color || '#3fe0c4';
        combat.save();
        combat.fillStyle = `${ringColor}16`;
        combat.strokeStyle = `${ringColor}99`;
        combat.lineWidth = 1.6;
        combat.setLineDash([7, 5]);
        combat.beginPath();
        combat.arc(selPos.x, selPos.y, r, 0, fullTurn);
        combat.fill();
        combat.stroke();
        combat.restore();
      }
    }

    // Core temporary shield ring (Nano-Repair Bay)
    if (shieldHp > 0) {
      combat.save();
      combat.strokeStyle = '#4ef29bcc';
      combat.lineWidth = 3;
      combat.beginPath();
      combat.arc(0, 0, CORE_RADIUS + 6, 0, fullTurn);
      combat.stroke();
      combat.restore();
    }

    // Update turret aim & Three.js beam pointers
    for (let slot = 0; slot < state.maxSlots; slot++) {
      const beam = beams[slot];
      const view = slotViews[slot];
      const mod = state.loadout[slot];
      const target = mod?.target;
      beam.active = Boolean(target && enemies.includes(target) && mod?.type === 'turret' && mod?.branch !== 'heavy');
      let aim = view?.aim || 0;
      if (target && enemies.includes(target)) {
        beam.tx = Math.cos(target.angle) * target.radius;
        beam.ty = Math.sin(target.angle) * target.radius;
        aim = Math.atan2(beam.ty - beam.sy, beam.tx - beam.sx) + Math.PI / 2;
      }
      if (view?.sprite && ATTACKING_MODULE_TYPES.includes(view.type)) {
        const change = aim - view.aim;
        const nextAim = view.aim + Math.atan2(Math.sin(change), Math.cos(change));
        if (Math.abs(nextAim - view.aim) > 0.001) {
          view.sprite.style.setProperty('--aim', `${nextAim}rad`);
          view.aim = nextAim;
        }
        if (!motion.matches && mod && simTimeMs < (mod.recoilUntil || -Infinity)) {
          const t = Math.max(0, (mod.recoilUntil - simTimeMs) / 115);
          const kick = (mod.recoilStrength || 3.2) * t * t;
          const rx = -Math.cos(mod.recoilAngle || 0) * kick;
          const ry = -Math.sin(mod.recoilAngle || 0) * kick;
          view.sprite.style.setProperty('--recoil-x', `${rx.toFixed(2)}px`);
          view.sprite.style.setProperty('--recoil-y', `${ry.toFixed(2)}px`);
        } else if (view.sprite.style.getPropertyValue('--recoil-x') !== '0px') {
          view.sprite.style.setProperty('--recoil-x', '0px');
          view.sprite.style.setProperty('--recoil-y', '0px');
        }
      }
    }

    // Draw directional muzzle flashes & sparks
    for (const mf of muzzleFlashes) {
      const life = Math.max(0, (mf.expiresAt - simTimeMs) / (mf.expiresAt - mf.createdAt));
      if (life <= 0) continue;
      combat.save();
      combat.translate(mf.x, mf.y);
      combat.rotate(mf.angle);
      combat.globalAlpha = life * 0.92;
      const len = mf.size * (0.7 + life * 0.8);
      const wid = mf.size * 0.42 * life;
      // Colored directional energy cone
      combat.fillStyle = mf.color;
      combat.beginPath();
      combat.moveTo(0, -wid);
      combat.lineTo(len, 0);
      combat.lineTo(0, wid);
      combat.closePath();
      combat.fill();
      // White-hot inner core
      combat.fillStyle = '#ffffff';
      combat.beginPath();
      combat.arc(2, 0, Math.max(1.5, wid * 0.72), 0, fullTurn);
      combat.fill();
      // Twin spark streaks
      combat.strokeStyle = mf.color;
      combat.lineWidth = 1.4;
      combat.beginPath();
      combat.moveTo(len * 0.35, -wid * 0.8);
      combat.lineTo(len * 1.15, -wid * 1.6);
      combat.moveTo(len * 0.35, wid * 0.8);
      combat.lineTo(len * 1.15, wid * 1.6);
      combat.stroke();
      combat.restore();
    }

    // Incoming Wave Radar Sector Warning Arc
    if (flow.getState().canSimulate && (nextWaveAt !== null || enemies.length > 0)) {
      const warnAngle = nextWaveAt !== null
        ? generateWave(state.wave).sectorAngle
        : currentWaveDef?.sectorAngle;
      if (Number.isFinite(warnAngle) && (nextWaveAt !== null)) {
        const pulse = 0.45 + 0.35 * Math.sin(simTimeMs / 180);
        const arcR = Math.min(width, height) * 0.44;
        combat.save();
        combat.strokeStyle = `rgba(255, 92, 76, ${pulse.toFixed(2)})`;
        combat.lineWidth = 5;
        combat.beginPath();
        combat.arc(0, 0, arcR, warnAngle - 0.52, warnAngle + 0.52);
        combat.stroke();
        combat.strokeStyle = `rgba(255, 209, 102, ${(pulse * 0.85).toFixed(2)})`;
        combat.lineWidth = 1.8;
        combat.setLineDash([8, 6]);
        combat.beginPath();
        combat.arc(0, 0, arcR - 10, warnAngle - 0.45, warnAngle + 0.45);
        combat.stroke();
        // Warning chevron at sector center
        const cx = Math.cos(warnAngle) * (arcR - 22);
        const cy = Math.sin(warnAngle) * (arcR - 22);
        combat.fillStyle = '#ff6b4a';
        combat.font = '700 11px monospace';
        combat.textAlign = 'center';
        combat.fillText('⚠ 来袭扇区', cx, cy);
        combat.restore();
      }
    }

    // Amplifier & Sonar Buff Energy Links to nearby towers
    if (!motion.matches) {
      for (let i = 0; i < state.maxSlots; i++) {
        const src = state.loadout[i];
        if (!src || (src.type !== 'amplifier' && src.type !== 'sonar')) continue;
        if (simTimeMs < (src.jammedUntil || -Infinity)) continue;
        const p1 = positions[i];
        if (!p1) continue;
        const ringBonus = getRingBonusForSlot(i);
        const linkRadius = ringBonus.auraRadius + (src.level >= 6 ? 60 : 25);
        const linkColor = src.type === 'amplifier' ? 'rgba(255, 198, 72, 0.35)' : 'rgba(90, 232, 255, 0.28)';
        for (let j = 0; j < state.maxSlots; j++) {
          if (i === j) continue;
          const dst = state.loadout[j];
          if (!dst || !ATTACKING_MODULE_TYPES.includes(dst.type)) continue;
          const p2 = positions[j];
          if (!p2 || Math.hypot(p2.x - p1.x, p2.y - p1.y) > linkRadius) continue;
          combat.save();
          combat.strokeStyle = linkColor;
          combat.lineWidth = 1.6;
          combat.setLineDash([5, 5]);
          combat.lineDashOffset = -(simTimeMs / 35);
          combat.beginPath();
          combat.moveTo(p1.x, p1.y);
          combat.lineTo(p2.x, p2.y);
          combat.stroke();
          combat.restore();
        }
      }
    }

    // Bubbling Corrosive Acid Pools
    for (const pool of acidPools) {
      const life = Math.max(0, (pool.expiresAt - simTimeMs) / (pool.expiresAt - pool.createdAt));
      combat.save();
      combat.globalAlpha = Math.min(1, life * 1.4) * 0.42;
      const grad = combat.createRadialGradient(pool.x, pool.y, 4, pool.x, pool.y, pool.radius);
      grad.addColorStop(0, '#c8ff52');
      grad.addColorStop(0.65, pool.color);
      grad.addColorStop(1, 'rgba(60, 140, 20, 0)');
      combat.fillStyle = grad;
      combat.beginPath();
      combat.arc(pool.x, pool.y, pool.radius, 0, fullTurn);
      combat.fill();
      // Rising green acid bubbles
      combat.globalAlpha = life * 0.8;
      combat.strokeStyle = '#e5ff99';
      combat.lineWidth = 1.2;
      for (let b = 0; b < 3; b++) {
        const ba = (simTimeMs / 420 + b * 2.1) % fullTurn;
        const br = pool.radius * (0.2 + ((simTimeMs / 600 + b * 0.33) % 0.65));
        combat.beginPath();
        combat.arc(pool.x + Math.cos(ba) * br, pool.y + Math.sin(ba) * br, 2.5, 0, fullTurn);
        combat.stroke();
      }
      combat.restore();
    }

    // Spinning Gravity Black-Hole Vortices
    for (const v of vortices) {
      const life = Math.max(0, (v.expiresAt - simTimeMs) / (v.expiresAt - v.createdAt));
      const spin = simTimeMs / 120;
      combat.save();
      combat.translate(v.x, v.y);
      combat.globalAlpha = life * 0.85;
      // Dark singularity core
      combat.fillStyle = '#0c051a';
      combat.beginPath();
      combat.arc(0, 0, Math.max(6, v.radius * 0.22 * life), 0, fullTurn);
      combat.fill();
      // Spiraling accretion arcs
      combat.strokeStyle = v.color;
      combat.lineWidth = 2.4;
      for (let arm = 0; arm < 3; arm++) {
        const a0 = spin + (arm * fullTurn) / 3;
        combat.beginPath();
        combat.arc(0, 0, v.radius * (0.32 + 0.52 * life), a0, a0 + 1.15);
        combat.stroke();
      }
      combat.restore();
    }

    // Orbiting Physical Mini-Drones around Drone Carrier slots
    if (!motion.matches) {
      for (let i = 0; i < state.maxSlots; i++) {
        const mod = state.loadout[i];
        if (!mod || mod.type !== 'drone' || simTimeMs < (mod.jammedUntil || -Infinity)) continue;
        const pos = positions[i];
        if (!pos) continue;
        const count = mod.level >= 6 ? 3 : 2;
        const droneColor = mod.branch === 'medic' ? '#4ef29b' : '#5ef2ff';
        for (let d = 0; d < count; d++) {
          const orbitAngle = simTimeMs / 340 + (d * fullTurn) / count + i;
          let dx = pos.x + Math.cos(orbitAngle) * 28;
          let dy = pos.y + Math.sin(orbitAngle) * 28;
          if (mod.target && enemies.includes(mod.target) && d === 0) {
            const tx = Math.cos(mod.target.angle) * mod.target.radius;
            const ty = Math.sin(mod.target.angle) * mod.target.radius;
            dx = pos.x + (tx - pos.x) * 0.42 + Math.cos(orbitAngle) * 14;
            dy = pos.y + (ty - pos.y) * 0.42 + Math.sin(orbitAngle) * 14;
          }
          combat.save();
          combat.translate(dx, dy);
          combat.rotate(orbitAngle + Math.PI / 2);
          combat.fillStyle = droneColor;
          combat.shadowColor = droneColor;
          combat.shadowBlur = 8;
          combat.beginPath();
          combat.moveTo(6, 0);
          combat.lineTo(-4, -4);
          combat.lineTo(-2, 0);
          combat.lineTo(-4, 4);
          combat.closePath();
          combat.fill();
          combat.restore();
        }
      }
    }

    // Draw bespoke tower attacks (Laser / Multi-Joint EMP Lightning / Acid / Bolts)
    for (const fx of shotEffects) {
      const life = Math.max(0, (fx.expiresAt - simTimeMs) / (fx.expiresAt - fx.createdAt));
      combat.save();
      combat.globalAlpha = life;
      if (fx.kind === 'laser') {
        // Outer glow + bright white-hot inner core + weld sparks at target
        combat.strokeStyle = fx.color;
        combat.shadowColor = fx.color;
        combat.shadowBlur = 14;
        combat.lineWidth = fx.width * 1.9;
        combat.beginPath();
        combat.moveTo(fx.x1, fx.y1);
        combat.lineTo(fx.x2, fx.y2);
        combat.stroke();
        combat.shadowBlur = 0;
        combat.strokeStyle = '#ffffff';
        combat.lineWidth = Math.max(1.4, fx.width * 0.55);
        combat.beginPath();
        combat.moveTo(fx.x1, fx.y1);
        combat.lineTo(fx.x2, fx.y2);
        combat.stroke();
        combat.fillStyle = '#fff6d6';
        combat.beginPath();
        combat.arc(fx.x2, fx.y2, 4 + fx.width * 0.5, 0, fullTurn);
        combat.fill();
      } else if (fx.kind === 'emp' || fx.jagged) {
        // Multi-segment forked high-voltage lightning
        combat.strokeStyle = fx.color;
        combat.shadowColor = fx.color;
        combat.shadowBlur = 10;
        combat.lineWidth = fx.width;
        const segs = 4;
        combat.beginPath();
        combat.moveTo(fx.x1, fx.y1);
        let midX = fx.x1;
        let midY = fx.y1;
        for (let s = 1; s < segs; s++) {
          const t = s / segs;
          const jx = fx.x1 + (fx.x2 - fx.x1) * t + (Math.random() - 0.5) * 18;
          const jy = fx.y1 + (fx.y2 - fx.y1) * t + (Math.random() - 0.5) * 18;
          combat.lineTo(jx, jy);
          if (s === 2) { midX = jx; midY = jy; }
        }
        combat.lineTo(fx.x2, fx.y2);
        combat.stroke();
        // Secondary electric fork
        combat.lineWidth = 1.2;
        combat.strokeStyle = '#ffffff';
        combat.beginPath();
        combat.moveTo(midX, midY);
        combat.lineTo(midX + (Math.random() - 0.5) * 26, midY + (Math.random() - 0.5) * 26);
        combat.stroke();
      } else {
        combat.strokeStyle = fx.color;
        combat.shadowColor = fx.color;
        combat.shadowBlur = 6;
        combat.lineWidth = fx.width;
        combat.beginPath();
        combat.moveTo(fx.x1, fx.y1);
        combat.lineTo(fx.x2, fx.y2);
        combat.stroke();
      }
      combat.restore();
    }

    // Draw underwater bubble & shell trails
    for (const b of bubbles) {
      const life = Math.max(0, (b.expiresAt - simTimeMs) / (b.expiresAt - b.createdAt));
      combat.save();
      combat.globalAlpha = life * 0.72;
      combat.strokeStyle = b.color;
      combat.lineWidth = 1.2;
      combat.beginPath();
      combat.arc(b.x, b.y, b.r * (0.6 + 0.5 * (1 - life)), 0, fullTurn);
      combat.stroke();
      combat.restore();
    }

    // Draw Torpedoes & Heavy Cannon Shells
    for (const proj of projectiles) {
      const angle = Math.atan2(proj.ty - proj.y, proj.tx - proj.x);
      combat.save();
      combat.translate(proj.x, proj.y);
      combat.rotate(angle);
      combat.shadowColor = proj.color;
      combat.shadowBlur = 12;
      if (proj.kind === 'torpedo') {
        combat.fillStyle = '#e8fbff';
        combat.strokeStyle = proj.color;
        combat.lineWidth = 1.6;
        combat.beginPath();
        combat.moveTo(9, 0);
        combat.lineTo(-5, -4);
        combat.lineTo(-8, 0);
        combat.lineTo(-5, 4);
        combat.closePath();
        combat.fill();
        combat.stroke();
      } else {
        combat.fillStyle = proj.color;
        combat.beginPath();
        combat.arc(0, 0, 6, 0, fullTurn);
        combat.fill();
        combat.fillStyle = '#fff4d2';
        combat.beginPath();
        combat.arc(1.5, 0, 2.8, 0, fullTurn);
        combat.fill();
      }
      combat.restore();
    }

    // Draw expanding shockwaves (AOE / Cryo / Thorns / Shield)
    for (const wave of shockwaves) {
      const progress = Math.min(1, Math.max(0, (simTimeMs - wave.createdAt) / (wave.expiresAt - wave.createdAt)));
      combat.save();
      combat.globalAlpha = (1 - progress) * 0.78;
      combat.strokeStyle = wave.color;
      combat.lineWidth = 3 * (1 - progress * 0.5);
      combat.beginPath();
      combat.arc(wave.x, wave.y, Math.max(6, wave.maxRadius * progress), 0, fullTurn);
      combat.stroke();
      combat.restore();
    }

    for (const enemy of enemies) drawEnemy(enemy);
    combat.restore();
  }

  function frame(now) {
    try {
      if (!lastFrameNow) lastFrameNow = now;
      const rawDt = Math.min(100, now - lastFrameNow);
      lastFrameNow = now;

      const fs = flow.getState();

      // Advance 3-second resume countdown using real wall-clock dt
      if (fs.phase === PHASES.RESUMING) {
        const tickRes = flow.tick(rawDt);
        syncFlowUI();
        if (tickRes.resumed) {
          audio?.playCountdown(0);
          logThreat('防线恢复运转！');
        }
      }

      // Run combat simulation ONLY in playing phase
      if (flow.getState().canSimulate) {
        let remaining = rawDt * state.speed;
        while (remaining > 0 && flow.getState().canSimulate) {
          const step = Math.min(fixedStepMs, remaining);
          simulateStep(step);
          remaining -= step;
        }
      }

      if (now - lastSaveNow >= 5000 && flow.getState().canSimulate) {
        persistNow();
      }

      renderHud();
      if (state.loadout.some((m) => m && (m.jammedUntil || m.overclockUntil))) renderSlots();
      if (selectedSlot !== null && flow.getState().canInteract) renderInspector();
      paintCombat();
      paintStage(now);
    } catch (err) {
      console.error('ABYSS-07 frame error:', err);
    } finally {
      requestAnimationFrame(frame);
    }
  }

  // Event bindings
  document.addEventListener('pointermove', trackDrag, { passive: false });
  document.addEventListener('pointerup', drop);
  document.addEventListener('pointercancel', (event) => {
    if (event.pointerId === drag?.id) clearDrag();
  });

  $('start-game-btn').addEventListener('click', () => {
    if (!initialized) return;
    audio?.unlock();
    audio?.playUiClick();
    bgm?.start();
    syncBgmMood();
    if (pendingOffline) {
      flow.openModal();
      syncFlowUI();
      $('offline-modal').hidden = false;
      $('offline-title').focus({ preventScroll: true });
      return;
    }
    if (flow.startGame()) {
      syncFlowUI();
      ensureExpedition();
      syncRelicHud();
      if (state.pendingChest && openChestModal(state.pendingChest)) {
        return;
      }
      if (Expedition && state.expedition && !state.expedition.activeNodeId) {
        openMapModal(false);
        return;
      }
      if (Expedition && state.expedition?.activeNodeId && nodeWavesRemaining <= 0) {
        const activeNode = Expedition.getNodeById(state.expedition.map, state.expedition.activeNodeId);
        if (activeNode) {
          const range = Expedition.getWaveRangeForNode(activeNode);
          nodeWavesRemaining = Math.max(1, range.count);
          activeNodeMutator = activeNode.mutator || null;
        }
      }
      if (!currentWaveDef && Intel?.shouldShowStageIntel(state.wave, seenIntelStages)) {
        openIntelModal(Chest.getStageNumber(state.wave));
        return;
      }
      if (!currentWaveDef) spawnWave(state.wave);
      renderSlots();
      renderHud();
    }
  });

  $('title-reset-btn').addEventListener('click', () => {
    if (!initialized) return;
    if (!confirm('确认清空本局存档并从第 1 波全新开始？（深渊结晶、永久天赋与成就勋章将完整保留）')) return;
    resettingSave = true;
    Storage.clearState();
    location.reload();
  });

  $('speed-btn').addEventListener('click', () => {
    if (!flow.getState().canInteract) return;
    audio?.unlock();
    audio?.playUiClick();
    const idx = SPEED_OPTIONS.indexOf(state.speed);
    state.speed = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    renderHud();
    persistNow();
  });

  $('mute-btn').addEventListener('click', () => {
    if (!audio) return;
    const muted = audio.toggleMute();
    renderMuteButton();
    if (!muted) {
      audio.unlock();
      audio.playUiClick();
    }
  });

  $('bgm-btn')?.addEventListener('click', () => {
    if (!bgm) return;
    const enabled = bgm.toggleEnabled();
    renderBgmButton();
    if (enabled) {
      bgm.start();
      syncBgmMood();
    }
    audio?.unlock();
    audio?.playUiClick();
  });

  $('bgm-vol')?.addEventListener('input', (event) => {
    if (!bgm) return;
    const val = Number(event.target.value) / 100;
    bgm.setVolume(val);
    if (val > 0 && !bgm.isEnabled()) {
      bgm.setEnabled(true);
      renderBgmButton();
      bgm.start();
      syncBgmMood();
    }
  });

  $('early-call-btn')?.addEventListener('click', () => {
    if (!flow.getState().canInteract || enemies.length > 0 || nextWaveAt === null) return;
    const remMs = Math.max(0, nextWaveAt - simTimeMs);
    const bonus = computeEarlyCallBonus(state.wave, remMs, nextWaveTotalWaitMs);
    if (bonus > 0) {
      state.scrap += bonus;
      logThreat(`⚡ 提前迎敌！获得战术先手奖励 ⚙ +${bonus}`);
    }
    audio?.unlock();
    audio?.playUiClick();
    spawnWave(state.wave);
    persistNow();
  });

  $('ins-overclock')?.addEventListener('click', overclockSelected);
  $('disc-confirm-btn')?.addEventListener('click', closeDiscoveryModal);
  $('map-btn')?.addEventListener('click', () => {
    if (mapOpen) closeMapModal();
    else openMapModal(true);
  });
  $('map-close')?.addEventListener('click', closeMapModal);
  $('scroll-wrap')?.addEventListener('pointermove', (event) => {
    if (!mapOpen || !mapScroll3D) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mapScroll3D.setPointer(nx, ny);
  });
  $('event-continue-btn')?.addEventListener('click', () => {
    $('event-modal').hidden = true;
    audio?.playUiClick();
    if (Expedition && state.expedition?.activeNodeId) {
      const comp = Expedition.completeActiveNode(state.expedition);
      if (comp.ok) state.expedition = comp.state;
    }
    persistNow();
    openMapModal(false);
  });

  $('pause-btn').addEventListener('click', () => {
    if (!flow.pause()) return;
    audio?.unlock();
    audio?.playPause();
    clearDrag();
    selectedSlot = null;
    renderSlots();
    renderInspector();
    syncFlowUI();
    renderHud();
    $('resume-game-btn').focus({ preventScroll: true });
  });

  $('resume-game-btn').addEventListener('click', () => {
    if (!flow.resume()) return;
    audio?.unlock();
    lastFrameNow = performance.now();
    syncFlowUI();
    renderHud();
  });

  $('sonar').addEventListener('click', useSonar);
  $('skill-orbital').addEventListener('click', useOrbitalStrike);
  $('skill-overdrive').addEventListener('click', useOverdrive);
  $('chest-confirm-btn').addEventListener('click', confirmChestPick);
  $('chest-reroll-btn')?.addEventListener('click', rerollChestChoices);
  $('intel-start-btn').addEventListener('click', () => {
    $('intel-modal').hidden = true;
    audio?.unlock();
    audio?.playUiClick();
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    if (!currentWaveDef) spawnWave(state.wave);
    renderSlots();
    renderHud();
  });

  $('outpost-btn').addEventListener('click', () => {
    if (!flow.getState().canInteract) return;
    audio?.unlock();
    audio?.playUiClick();
    outpostOpen = !outpostOpen;
    $('outpost-drawer').hidden = !outpostOpen;
    $('outpost-btn').setAttribute('aria-pressed', String(outpostOpen));
    if (outpostOpen) renderOutpostModal();
  });

  $('outpost-close').addEventListener('click', () => {
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    $('outpost-btn').setAttribute('aria-pressed', 'false');
    audio?.playUiClick();
  });

  function closeCodex() {
    if (!codexOpen) return;
    codexOpen = false;
    $('codex-modal').hidden = true;
    audio?.playUiClick();
    if (flow.getState().phase === PHASES.MODAL) {
      flow.closeModal();
      // If returning into active combat, trigger the 3-second resume countdown
      if (flow.getState().phase === PHASES.PLAYING) {
        flow.pause();
        flow.resume();
        lastFrameNow = performance.now();
      }
      syncFlowUI();
      renderHud();
    }
  }

  $('codex-btn').addEventListener('click', () => {
    const ph = flow.getState().phase;
    if (ph === PHASES.PAUSED || ph === PHASES.RESUMING || (ph === PHASES.MODAL && !codexOpen)) return;
    audio?.unlock();
    audio?.playUiClick();
    if (codexOpen) {
      closeCodex();
      return;
    }
    codexOpen = true;
    clearDrag();
    selectedSlot = null;
    outpostOpen = false;
    $('outpost-drawer').hidden = true;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();
    $('codex-modal').hidden = false;
    renderCodex(codexTab);
    $('codex-heading').focus({ preventScroll: true });
  });
  $('codex-close').addEventListener('click', closeCodex);
  $('codex-tab-towers').addEventListener('click', () => { audio?.playUiClick(); renderCodex('towers'); });
  $('codex-tab-enemies').addEventListener('click', () => { audio?.playUiClick(); renderCodex('enemies'); });

  $('meta-btn')?.addEventListener('click', () => {
    if (metaOpen) closeMetaModal();
    else openMetaModal(metaTab);
  });
  $('title-talents-btn')?.addEventListener('click', () => openMetaModal('talents'));
  $('title-ach-btn')?.addEventListener('click', () => openMetaModal('achievements'));
  $('meta-close')?.addEventListener('click', closeMetaModal);
  $('meta-tab-talents')?.addEventListener('click', () => { audio?.playUiClick(); renderMetaModal('talents'); });
  $('meta-tab-achievements')?.addEventListener('click', () => { audio?.playUiClick(); renderMetaModal('achievements'); });

  function syncMobileMenuState() {
    const bgmBtn = $('mm-bgm-btn');
    if (bgmBtn) bgmBtn.textContent = `🎵 深海 BGM：${bgm?.isEnabled() ? '开' : '关'}`;
    const sfxBtn = $('mm-sfx-btn');
    if (sfxBtn) sfxBtn.textContent = `🔊 战斗音效：${audio?.isMuted() ? '关' : '开'}`;
    const volEl = $('mm-bgm-vol');
    if (volEl && bgm) volEl.value = String(Math.round(bgm.getVolume() * 100));
  }

  function openMobileMenu() {
    const ph = flow.getState().phase;
    if (ph === PHASES.PAUSED || ph === PHASES.RESUMING || (ph === PHASES.MODAL && !mobileMenuOpen)) return;
    audio?.unlock();
    audio?.playUiClick();
    mobileMenuOpen = true;
    clearDrag();
    armedBuildType = null;
    syncBuildArmUI();
    flow.openModal();
    syncFlowUI();
    syncMobileMenuState();
    $('mobile-menu-modal').hidden = false;
    $('mobile-menu-heading').focus({ preventScroll: true });
  }

  function closeMobileMenu(resumeCombat = true) {
    if (!mobileMenuOpen) return;
    mobileMenuOpen = false;
    $('mobile-menu-modal').hidden = true;
    if (resumeCombat && flow.getState().phase === PHASES.MODAL) {
      flow.closeModal();
      if (flow.getState().phase === PHASES.PLAYING) {
        flow.pause();
        flow.resume();
        lastFrameNow = performance.now();
      }
      syncFlowUI();
      renderHud();
    }
  }

  $('mobile-menu-btn')?.addEventListener('click', () => {
    if (mobileMenuOpen) closeMobileMenu(true);
    else openMobileMenu();
  });
  $('mobile-menu-close')?.addEventListener('click', () => { audio?.playUiClick(); closeMobileMenu(true); });
  $('mm-meta-btn')?.addEventListener('click', () => {
    closeMobileMenu(false);
    if (flow.getState().phase === PHASES.MODAL) flow.closeModal();
    openMetaModal('talents');
  });
  $('mm-codex-btn')?.addEventListener('click', () => {
    closeMobileMenu(false);
    if (flow.getState().phase === PHASES.MODAL) flow.closeModal();
    $('codex-btn')?.click();
  });
  $('mm-bgm-btn')?.addEventListener('click', () => {
    $('bgm-btn')?.click();
    syncMobileMenuState();
  });
  $('mm-sfx-btn')?.addEventListener('click', () => {
    $('mute-btn')?.click();
    syncMobileMenuState();
  });
  $('mm-bgm-vol')?.addEventListener('input', (event) => {
    const mainVol = $('bgm-vol');
    if (mainVol) {
      mainVol.value = event.target.value;
      mainVol.dispatchEvent(new Event('input'));
    }
    syncMobileMenuState();
  });
  $('mm-reset-btn')?.addEventListener('click', () => {
    if (!confirm('确认重置本局进度并从第 1 波重新开始？（深渊结晶、永久天赋与成就勋章将完整保留）')) return;
    resettingSave = true;
    Storage.clearState();
    location.reload();
  });

  // WeChat in-app browser & iOS Safari audio auto-unlock on bridge ready / first touch
  const unlockAllAudio = () => {
    audio?.unlock();
    if (bgm?.isEnabled() && flow.getState().phase !== PHASES.TITLE) bgm.start();
  };
  document.addEventListener('WeixinJSBridgeReady', unlockAllAudio, false);
  window.addEventListener('touchstart', unlockAllAudio, { once: true, passive: true });

  $('victory-endless-btn')?.addEventListener('click', () => {
    $('victory-modal').hidden = true;
    audio?.unlock();
    audio?.playWaveStart(true);
    nodeWavesRemaining = 0;
    activeNodeMutator = null;
    state.wave = Math.max(41, state.wave);
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    logThreat('🌌 进入无尽深渊冲层模式 · 第 41 波启动！');
    spawnWave(state.wave);
    persistNow();
  });

  $('victory-newrun-btn')?.addEventListener('click', () => {
    resettingSave = true;
    Storage.clearState();
    location.reload();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && armedBuildType) {
      armedBuildType = null;
      syncBuildArmUI();
      return;
    }
    if (event.key === 'Escape' && mapOpen && mapCanDismiss) {
      closeMapModal();
      return;
    }
    if (event.key === 'Escape' && metaOpen) {
      closeMetaModal();
      return;
    }
    if (event.key === 'Escape' && codexOpen) {
      closeCodex();
      return;
    }
    if (!flow.getState().canInteract) return;
    if (event.target?.tagName === 'INPUT' || event.target?.tagName === 'TEXTAREA') return;
    if (event.key === '1') useSonar();
    else if (event.key === '2') useOrbitalStrike();
    else if (event.key === '3') useOverdrive();
    else if (event.key === 'Escape' && outpostOpen) {
      outpostOpen = false;
      $('outpost-drawer').hidden = true;
      $('outpost-btn').setAttribute('aria-pressed', 'false');
    }
  });

  $('ins-upgrade').addEventListener('click', upgradeSelected);
  $('ins-sell').addEventListener('click', sellSelected);
  $('ins-close').addEventListener('click', () => {
    selectedSlot = null;
    renderSlots();
    renderInspector();
  });

  $('claim-offline').addEventListener('click', () => {
    if (pendingOffline) {
      state.scrap += pendingOffline.scrap;
      state.totalKills += pendingOffline.kills;
      logThreat(`领取离线收益 · 击杀 ${pendingOffline.kills} · ⚙ +${pendingOffline.scrap}`);
      pendingOffline = null;
    }
    $('offline-modal').hidden = true;
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    persistNow();
    if (!currentWaveDef) spawnWave(state.wave);
    renderHud();
  });

  $('repair-continue').addEventListener('click', () => {
    enemies.length = 0;
    projectiles.length = 0;
    state.wave = Math.max(1, state.wave - 1);
    state.hp = stats.maxHp;
    shieldHp = stats.shieldMax;
    $('breach-modal').hidden = true;
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    logThreat(`核心已修复，退回第 ${state.wave} 波重整防线`);
    spawnWave(state.wave);
    persistNow();
  });

  $('reset-save').addEventListener('click', () => {
    if (!flow.getState().canInteract) return;
    if (!confirm('确认重置本局进度并从第 1 波重新开始？（深渊结晶、永久天赋与成就勋章将完整保留）')) return;
    resettingSave = true;
    Storage.clearState();
    location.reload();
  });

  window.addEventListener('pagehide', () => {
    if (flow.getState().phase !== PHASES.TITLE) persistNow();
    persistMetaNow();
    bgm?.dispose();
    mapScroll3D?.dispose();
    threeStage?.dispose();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && flow.getState().phase !== PHASES.TITLE) {
      persistNow();
      persistMetaNow();
    }
  });

  function refreshStage() {
    syncStage();
  }
  window.addEventListener('playloop-three-ready', refreshStage);
  motion.addEventListener('change', refreshStage);
  stageCanvas.addEventListener('webglcontextlost', () => { stageContextLost = true; refreshStage(); });
  stageCanvas.addEventListener('webglcontextrestored', () => { stageContextLost = false; refreshStage(); });

  $('rotate-nudge-dismiss')?.addEventListener('click', () => {
    rotateNudgeDismissed = true;
    try { sessionStorage.setItem('abyss07_rotate_nudge_dismissed', '1'); } catch { /* ignore */ }
    audio?.playUiClick();
    syncRotateNudge();
  });

  let lastMapHorizontal = isHorizontalMapMode();
  function handleViewportChange() {
    syncRotateNudge();
    if (!state) return;
    recomputeGeometry();
    fitCanvases();
    refreshStage();
    if (mapOpen) {
      const nextH = isHorizontalMapMode();
      if (nextH !== lastMapHorizontal) {
        lastMapHorizontal = nextH;
        renderMapModal();
      }
      if (mapScroll3D) {
        const wrap = $('scroll-wrap');
        mapScroll3D.setOrientation?.(nextH);
        if (wrap) mapScroll3D.resize(wrap.clientWidth, wrap.clientHeight);
      }
    }
  }

  new ResizeObserver(handleViewportChange).observe(arena);
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('orientationchange', () => setTimeout(handleViewportChange, 120));

  window.addEventListener('load', () => {
    syncRotateNudge();
    const nowMs = Date.now();
    if (Meta) {
      metaState = Meta.loadMetaState(globalThis.localStorage, nowMs).state;
    }
    const loaded = Storage.loadState(globalThis.localStorage, nowMs);
    hasExistingSave = loaded.found;
    state = loaded.state;
    if (!loaded.found) {
      const bonuses = getMetaBonuses();
      state.scrap = Engine.STARTING_SCRAP + bonuses.startScrapBonus;
      state.maxPower = Math.min(Engine.MAX_POWER, Engine.BASE_POWER + bonuses.basePowerBonus);
    }
    syncStats(false);
    if (!loaded.found) {
      state.hp = stats.maxHp;
    }
    shieldHp = stats.shieldMax;
    syncBaseTierVisual(false);
    buildSlotsAndTray();
    renderSlots();
    renderInspector();
    fitCanvases();
    syncStage();

    if (loaded.found) {
      const report = Progression.computeOfflineReport({
        elapsedMs: nowMs - state.savedAt,
        wave: state.wave,
        totalDps: stats.totalDps,
      });
      if (report.eligible) {
        pendingOffline = report;
        $('offline-time').textContent = Progression.formatDuration(report.elapsedSec);
        $('offline-kills').textContent = numFmt.format(report.kills);
        $('offline-scrap').textContent = `+${numFmt.format(report.scrap)}`;
        $('offline-summary').textContent = `离开期间前哨自动抵御了约 ${report.wavesSimulated} 波深海夜袭。`;
      }
    }

    initialized = true;
    ensureExpedition();
    syncRelicHud();
    applyZoneVisuals(state.wave, false);
    renderMuteButton();
    renderBgmButton();
    const bgmVolEl = $('bgm-vol');
    if (bgmVolEl && bgm) bgmVolEl.value = String(Math.round(bgm.getVolume() * 100));
    renderTitleScreen();
    syncFlowUI();
    renderHud();
    requestAnimationFrame(frame);
  }, { once: true });
})();
