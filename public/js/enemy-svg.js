(function () {
  'use strict';

  let svgCounter = 0;

  // Unified Visual Grammar matching boss-leviathan.svg & boss-siren.svg:
  // viewBox 0 0 192 192 | Soft radial aura | Dark obsidian hull gradient |
  // Crisp luminous neon rim strokes (2.2-3.4px) | Inner geometric facet plates | Radial glowing core.
  function wrap(u, pal, body, cls = '') {
    return `<svg class="enemy-q-svg ${cls}" viewBox="0 0 192 192" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${u}_aura" cx="50%" cy="52%" r="48%">
          <stop offset="0%" stop-color="${pal.aura}" stop-opacity="${pal.auraOp ?? 0.48}"/>
          <stop offset="100%" stop-color="${pal.bg}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${u}_hull" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${pal.h1}"/>
          <stop offset="52%" stop-color="${pal.h2}"/>
          <stop offset="100%" stop-color="${pal.h3}"/>
        </linearGradient>
        <radialGradient id="${u}_core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${pal.c0}"/>
          <stop offset="55%" stop-color="${pal.c1}"/>
          <stop offset="100%" stop-color="${pal.c2}"/>
        </radialGradient>
      </defs>
      <circle cx="96" cy="96" r="88" fill="url(#${u}_aura)"/>
      <g class="esvg-float">${body}</g>
    </svg>`;
  }

  // ===== 8 NORMAL ENEMIES (Neon-Obsidian Geometric Style) =====
  function buildCrab(u) {
    const p = { aura: '#ff7043', bg: '#16090c', h1: '#3d1920', h2: '#210e16', h3: '#0e070e', c0: '#fff2c2', c1: '#ff6e40', c2: '#7a1c12' };
    return wrap(u, p, `
      <!-- Twin geometric pincer claws -->
      <path d="M46 74 L20 44 L36 32 L54 50 L62 66 Z" fill="#2b1218" stroke="#ff7a52" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M146 74 L172 44 L156 32 L138 50 L130 66 Z" fill="#2b1218" stroke="#ff7a52" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Segmented side legs -->
      <path d="M44 108 L18 118 L28 136 M48 126 L26 148 L42 158 M148 108 L174 118 L164 136 M144 126 L166 148 L150 158" fill="none" stroke="#ff8e62" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Wide faceted carapace -->
      <polygon points="96,46 146,72 152,118 124,146 68,146 40,118 46,72" fill="url(#${u}_hull)" stroke="#ff7043" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,60 128,82 122,120 96,132 70,120 64,82" fill="#2e121b" stroke="#ff9d6e" stroke-width="2"/>
      <!-- Glowing core & slit eyes -->
      <circle cx="96" cy="96" r="14" fill="url(#${u}_core)" stroke="#ffd68a" stroke-width="2.2" class="esvg-pulse"/>
      <polygon points="72,128 84,132 76,140" fill="#fff0a6" stroke="#ff6e40" stroke-width="1.4"/>
      <polygon points="120,128 108,132 116,140" fill="#fff0a6" stroke="#ff6e40" stroke-width="1.4"/>
    `);
  }

  function buildJelly(u) {
    const p = { aura: '#38e8ff', bg: '#071422', h1: '#153954', h2: '#0e2038', h3: '#070e1c', c0: '#e8ffff', c1: '#38e8ff', c2: '#0e4c75' };
    return wrap(u, p, `
      <!-- Trailing bio-electric filaments -->
      <path d="M62 112 L52 154 L64 174 M82 118 L78 166 L86 180 M110 118 L114 166 L106 180 M130 112 L140 154 L128 174" fill="none" stroke="#5aeaff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M96 120 L96 176" fill="none" stroke="#b5f8ff" stroke-width="2.2" stroke-dasharray="8 6"/>
      <!-- Faceted umbrella bell -->
      <path d="M36 106 L52 54 L96 30 L140 54 L156 106 L128 118 L96 108 L64 118 Z" fill="url(#${u}_hull)" stroke="#4de8ff" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M58 98 L72 60 L96 46 L120 60 L134 98 L96 88 Z" fill="#102c44" stroke="#8ff4ff" stroke-width="2"/>
      <!-- Bioluminescent core -->
      <circle cx="96" cy="80" r="14" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2" class="esvg-pulse"/>
    `);
  }

  function buildEel(u) {
    const p = { aura: '#38bdf8', bg: '#071426', h1: '#183c63', h2: '#0f2242', h3: '#081022', c0: '#ffffff', c1: '#38e8ff', c2: '#1d4ed8' };
    return wrap(u, p, `
      <!-- S-curved armored eel body -->
      <path d="M150 158 L118 166 L88 144 L128 112 L142 84 L106 60 L64 78 L46 56" fill="none" stroke="#38e8ff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.22"/>
      <path d="M154 158 L114 168 L74 140 L124 106 L134 78 L98 54 L58 72 L44 52" fill="none" stroke="#163557" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M154 158 L114 168 L74 140 L124 106 L134 78 L98 54 L58 72 L44 52" fill="none" stroke="#62e8ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Sharp fang head -->
      <polygon points="44,52 78,40 94,64 68,84 36,72" fill="url(#${u}_hull)" stroke="#7ef6ff" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="66" cy="60" r="9" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2" class="esvg-pulse"/>
      <!-- Crackling arc barbs -->
      <path d="M144 68 L166 56 L156 80 L176 76 M28 114 L52 104 L42 126 L66 122" fill="none" stroke="#a6f9ff" stroke-width="2.4" stroke-linecap="round"/>
    `);
  }

  function buildAegis(u) {
    const p = { aura: '#34d399', bg: '#061a18', h1: '#14423b', h2: '#0c2624', h3: '#061214', c0: '#ecfdf5', c1: '#34d399', c2: '#065f46' };
    return wrap(u, p, `
      <!-- Outer thorny shield bastion -->
      <polygon points="96,24 156,56 156,124 96,170 36,124 36,56" fill="url(#${u}_hull)" stroke="#34d399" stroke-width="3.4" stroke-linejoin="round"/>
      <!-- Side spikes -->
      <polygon points="36,72 16,90 36,108" fill="#123832" stroke="#6ee7b7" stroke-width="2.4"/>
      <polygon points="156,72 176,90 156,108" fill="#123832" stroke="#6ee7b7" stroke-width="2.4"/>
      <polygon points="82,24 96,8 110,24" fill="#123832" stroke="#6ee7b7" stroke-width="2.4"/>
      <!-- Inner chevron armor -->
      <polygon points="96,46 134,68 134,114 96,144 58,114 58,68" fill="#0d2926" stroke="#6ee7b7" stroke-width="2.2"/>
      <circle cx="96" cy="94" r="16" fill="url(#${u}_core)" stroke="#d1fae5" stroke-width="2.2" class="esvg-pulse"/>
      <path d="M96 76 V112 M78 94 H114" stroke="#062c24" stroke-width="2.4"/>
    `);
  }

  function buildSplitter(u) {
    const p = { aura: '#d946ef', bg: '#180824', h1: '#3e155c', h2: '#230d38', h3: '#0e071a', c0: '#fdf4ff', c1: '#e879f9', c2: '#701a75' };
    return wrap(u, p, `
      <!-- Twin-lobed dividing cell carapace -->
      <path d="M96 42 L138 30 L164 68 L156 124 L126 158 L96 136 L66 158 L36 124 L28 68 L54 30 Z" fill="url(#${u}_hull)" stroke="#e879f9" stroke-width="3.2" stroke-linejoin="round"/>
      <!-- Vertical mitosis fracture line -->
      <line x1="96" y1="36" x2="96" y2="144" stroke="#f5d0fe" stroke-width="2.6" stroke-dasharray="7 5"/>
      <!-- Twin nuclei cores -->
      <circle cx="66" cy="94" r="15" fill="url(#${u}_core)" stroke="#fae8ff" stroke-width="2.2" class="esvg-pulse"/>
      <circle cx="126" cy="94" r="15" fill="url(#${u}_core)" stroke="#fae8ff" stroke-width="2.2" class="esvg-pulse"/>
      <!-- Tendril whiskers -->
      <path d="M54 152 L42 178 M76 150 L72 178 M116 150 L120 178 M138 152 L150 178" stroke="#d946ef" stroke-width="2.4" stroke-linecap="round"/>
    `);
  }

  function buildJammer(u) {
    const p = { aura: '#f59e0b', bg: '#1a1106', h1: '#422a0f', h2: '#24170a', h3: '#100a06', c0: '#fef9c3', c1: '#fbbf24', c2: '#92400e' };
    return wrap(u, p, `
      <!-- Broadcast interference rings -->
      <circle cx="96" cy="96" r="74" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="10 10" opacity="0.65" class="esvg-spin-slow" style="transform-origin:96px 96px"/>
      <!-- Twin dish antennae -->
      <path d="M56 54 L26 32 L38 74 Z M136 54 L166 32 L154 74 Z" fill="#2b1b0a" stroke="#fcd34d" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Diamond relay chassis -->
      <polygon points="96,28 150,96 96,164 42,96" fill="url(#${u}_hull)" stroke="#f59e0b" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,52 128,96 96,140 64,96" fill="#1e1308" stroke="#fde68a" stroke-width="2"/>
      <!-- Signal eye + jagged static wave -->
      <circle cx="96" cy="96" r="14" fill="url(#${u}_core)" stroke="#fef9c3" stroke-width="2.2" class="esvg-pulse"/>
      <path d="M56 156 L72 148 L84 162 L96 146 L108 162 L120 148 L136 156" fill="none" stroke="#fcd34d" stroke-width="2.4" stroke-linecap="round"/>
    `);
  }

  function buildPhantom(u) {
    const p = { aura: '#818cf8', bg: '#0c0b24', h1: '#26235c', h2: '#141338', h3: '#09091c', c0: '#e0e7ff', c1: '#818cf8', c2: '#3730a3' };
    return wrap(u, p, `
      <!-- Phase-shifted cloak blades -->
      <path d="M96 22 L154 76 L138 162 L114 138 L96 174 L78 138 L54 162 L38 76 Z" fill="url(#${u}_hull)" stroke="#818cf8" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M96 42 L132 82 L120 132 L96 118 L72 132 L60 82 Z" fill="#141338" stroke="#c7d2fe" stroke-width="2"/>
      <!-- Slit phantom visor -->
      <polygon points="72,88 96,76 120,88 96,104" fill="#09081c" stroke="#a5b4fc" stroke-width="2"/>
      <circle cx="96" cy="90" r="9" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="1.8" class="esvg-pulse"/>
    `);
  }

  function buildGiant(u) {
    const p = { aura: '#ef4444', bg: '#18070a', h1: '#45141c', h2: '#240b12', h3: '#0f060a', c0: '#fee2e2', c1: '#ef4444', c2: '#7f1d1d' };
    return wrap(u, p, `
      <!-- Heavy horned deep-sea juggernaut -->
      <path d="M52 54 L26 24 L42 74 Z M140 54 L166 24 L150 74 Z" fill="#330e16" stroke="#f87171" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="62,38 130,38 162,88 148,156 116,174 76,174 44,156 30,88" fill="url(#${u}_hull)" stroke="#ef4444" stroke-width="3.4" stroke-linejoin="round"/>
      <!-- Armored brow & jaw plates -->
      <polygon points="56,64 136,64 126,96 66,96" fill="#2e0d14" stroke="#fca5a5" stroke-width="2.2"/>
      <polygon points="64,126 128,126 116,158 76,158" fill="#2e0d14" stroke="#f87171" stroke-width="2.2"/>
      <!-- Cyclops magma eye -->
      <circle cx="96" cy="108" r="18" fill="url(#${u}_core)" stroke="#fecaca" stroke-width="2.4" class="esvg-pulse"/>
      <line x1="76" y1="108" x2="116" y2="108" stroke="#7f1d1d" stroke-width="2.4"/>
    `);
  }

  // ===== 8 REGULAR ELITES + 2 HIDDEN ELITES (Neon-Obsidian Geometric Style) =====
  function buildFurnaceCrab(u) {
    const p = { aura: '#ff6a2b', bg: '#1a0906', h1: '#4a1b10', h2: '#260e0a', h3: '#100606', c0: '#fef08a', c1: '#ff6a2b', c2: '#9a3412' };
    return wrap(u, p, `
      <circle cx="96" cy="96" r="78" fill="none" stroke="#ff7a42" stroke-width="2.2" stroke-dasharray="12 8" opacity="0.72"/>
      <!-- Twin furnace vents -->
      <polygon points="66,44 74,18 86,44" fill="#3b150c" stroke="#ffb06b" stroke-width="2.4"/>
      <polygon points="106,44 118,18 126,44" fill="#3b150c" stroke="#ffb06b" stroke-width="2.4"/>
      <!-- Molten siege pincers -->
      <path d="M44 76 L14 48 L24 88 L46 106 Z M148 76 L178 48 L168 88 L146 106 Z" fill="#36130b" stroke="#ff8248" stroke-width="2.8" stroke-linejoin="round"/>
      <polygon points="96,38 148,68 156,124 126,158 66,158 36,124 44,68" fill="url(#${u}_hull)" stroke="#ff6a2b" stroke-width="3.4" stroke-linejoin="round"/>
      <polygon points="96,58 130,82 124,132 68,132 62,82" fill="#2c0f0a" stroke="#ffb06b" stroke-width="2.2"/>
      <circle cx="96" cy="102" r="20" fill="url(#${u}_core)" stroke="#fde047" stroke-width="2.4" class="esvg-pulse"/>
      <path d="M78 96 H114 M78 108 H114" stroke="#451006" stroke-width="2.6"/>
    `);
  }

  function buildVoltMatriarch(u) {
    const p = { aura: '#38e8ff', bg: '#061224', h1: '#153a66', h2: '#0c2042', h3: '#060e20', c0: '#ffffff', c1: '#38e8ff', c2: '#1e40af' };
    return wrap(u, p, `
      <circle cx="96" cy="96" r="76" fill="none" stroke="#38e8ff" stroke-width="2.2" stroke-dasharray="14 8" opacity="0.75" class="esvg-spin-slow" style="transform-origin:96px 96px"/>
      <!-- Coiled matriarch crest -->
      <path d="M96 22 L152 62 L166 118 L128 164 L96 146 L64 164 L26 118 L40 62 Z" fill="url(#${u}_hull)" stroke="#38e8ff" stroke-width="3.4" stroke-linejoin="round"/>
      <!-- Tesla dorsal spines -->
      <path d="M46 54 L26 30 L64 42 M146 54 L166 30 L128 42" fill="#133359" stroke="#9ef6ff" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="96,46 126,90 96,134 66,90" fill="#0d2244" stroke="#7ef6ff" stroke-width="2.4"/>
      <circle cx="96" cy="90" r="18" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.2" class="esvg-pulse"/>
      <path d="M44 132 L68 122 L82 142 L96 122 L110 142 L124 122 L148 132" fill="none" stroke="#a6f9ff" stroke-width="2.6" stroke-linecap="round"/>
    `);
  }

  function buildBoneSwarm(u) {
    const p = { aura: '#67e8f9', bg: '#081822', h1: '#1e3a4c', h2: '#112230', h3: '#070e18', c0: '#f8fafc', c1: '#67e8f9', c2: '#0e7490' };
    return wrap(u, p, `
      <!-- Left & right satellite bone-jellies -->
      <polygon points="38,54 58,76 48,104 28,104 18,76" fill="#152b3b" stroke="#a5f3fc" stroke-width="2.2"/>
      <polygon points="154,54 174,76 164,104 144,104 134,76" fill="#152b3b" stroke="#a5f3fc" stroke-width="2.2"/>
      <path d="M32 104 L28 142 M44 104 L48 142 M148 104 L144 142 M160 104 L164 142" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
      <!-- Main skeletal rib-dome -->
      <polygon points="96,24 140,60 134,116 96,128 58,116 52,60" fill="url(#${u}_hull)" stroke="#e2e8f0" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,44 118,68 112,102 80,102 74,68" fill="#0c1b28" stroke="#67e8f9" stroke-width="2.2"/>
      <circle cx="96" cy="80" r="14" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2" class="esvg-pulse"/>
      <path d="M72 122 L66 174 M88 126 L86 180 M104 126 L106 180 M120 122 L126 174" stroke="#67e8f9" stroke-width="2.6" stroke-linecap="round"/>
    `);
  }

  function buildVoidEye(u) {
    const p = { aura: '#c084fc', bg: '#130826', h1: '#351463', h2: '#1b0b38', h3: '#0b061a', c0: '#ffffff', c1: '#d946ef', c2: '#4c1d95' };
    return wrap(u, p, `
      <g class="esvg-spin-slow" style="transform-origin:96px 96px">
        <circle cx="96" cy="96" r="76" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-dasharray="16 10" opacity="0.8"/>
        <polygon points="96,10 104,26 88,26" fill="#2e1065" stroke="#e879f9" stroke-width="2"/>
        <polygon points="96,182 104,166 88,166" fill="#2e1065" stroke="#e879f9" stroke-width="2"/>
        <polygon points="10,96 26,88 26,104" fill="#2e1065" stroke="#e879f9" stroke-width="2"/>
        <polygon points="182,96 166,88 166,104" fill="#2e1065" stroke="#e879f9" stroke-width="2"/>
      </g>
      <!-- Angular ocular chassis -->
      <polygon points="96,34 158,96 96,158 34,96" fill="url(#${u}_hull)" stroke="#d946ef" stroke-width="3.4" stroke-linejoin="round"/>
      <polygon points="48,96 96,60 144,96 96,132" fill="#110726" stroke="#f0abfc" stroke-width="2.4"/>
      <circle cx="96" cy="96" r="22" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.2" class="esvg-pulse"/>
      <polygon points="96,74 102,96 96,118 90,96" fill="#0b0518"/>
    `);
  }

  function buildDreadnought(u) {
    const p = { aura: '#fbbf24', bg: '#101622', h1: '#2d3b52', h2: '#172030', h3: '#0a0f1a', c0: '#fef3c7', c1: '#fb7185', c2: '#881337' };
    return wrap(u, p, `
      <!-- Armored dreadnought fortress hull -->
      <polygon points="48,46 144,46 172,96 144,150 48,150 20,96" fill="url(#${u}_hull)" stroke="#94a3b8" stroke-width="3.4" stroke-linejoin="round"/>
      <!-- Heavy siege bow cannon -->
      <polygon points="8,86 58,82 58,110 8,106" fill="#1e293b" stroke="#fbbf24" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Upper conning bridge -->
      <polygon points="74,24 122,24 134,46 62,46" fill="#1e293b" stroke="#cbd5e1" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="62,64 136,64 150,96 136,128 62,128" fill="#121a28" stroke="#64748b" stroke-width="2.2"/>
      <!-- Charging doomsday beam core -->
      <circle cx="96" cy="96" r="20" fill="url(#${u}_core)" stroke="#fde047" stroke-width="2.4" class="esvg-pulse"/>
      <path d="M68 150 L56 172 H136 L124 150" fill="#1e293b" stroke="#fbbf24" stroke-width="2.4" stroke-linejoin="round"/>
    `);
  }

  function buildTwinWraiths(u) {
    const p = { aura: '#a855f7', bg: '#100822', h1: '#30145e', h2: '#180c36', h3: '#09061a', c0: '#e0faff', c1: '#67e8f9', c2: '#5b21b6' };
    return wrap(u, p, `
      <!-- Twin spectral scythe wings -->
      <path d="M96 22 L148 64 L140 156 L114 134 L96 172 L78 134 L52 156 L44 64 Z" fill="url(#${u}_hull)" stroke="#c084fc" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,46 124,78 112,118 96,108 80,118 68,78" fill="#120929" stroke="#67e8f9" stroke-width="2.2"/>
      <!-- Chained soul-link orbital -->
      <path d="M142 96 L168 96" stroke="#e879f9" stroke-width="2.2" stroke-dasharray="5 4"/>
      <circle cx="172" cy="96" r="10" fill="url(#${u}_core)" stroke="#f0abfc" stroke-width="2" class="esvg-pulse"/>
      <circle cx="84" cy="84" r="6" fill="#67e8f9" class="esvg-pulse"/>
      <circle cx="108" cy="84" r="6" fill="#67e8f9" class="esvg-pulse"/>
    `);
  }

  function buildAbyssWeaver(u) {
    const p = { aura: '#f472b6', bg: '#18071e', h1: '#42124d', h2: '#220a2e', h3: '#0d0516', c0: '#fdf2f8', c1: '#f472b6', c2: '#831843' };
    return wrap(u, p, `
      <!-- Web-loom outer frame -->
      <circle cx="96" cy="96" r="76" fill="none" stroke="#f472b6" stroke-width="1.8" stroke-dasharray="8 8" opacity="0.65"/>
      <!-- 6 angular arachnid legs -->
      <path d="M58 76 L20 46 L16 74 M52 98 L14 98 L24 124 M62 120 L26 154 L46 168 M134 76 L172 46 L176 74 M140 98 L178 98 L168 124 M130 120 L166 154 L146 168" fill="none" stroke="#f472b6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <polygon points="96,34 138,76 128,144 96,162 64,144 54,76" fill="url(#${u}_hull)" stroke="#f472b6" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,56 120,88 96,136 72,88" fill="#1e0826" stroke="#fbcfe8" stroke-width="2.2"/>
      <circle cx="96" cy="94" r="15" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2" class="esvg-pulse"/>
    `);
  }

  function buildVoidMaw(u) {
    const p = { aura: '#e879f9', bg: '#160720', h1: '#401252', h2: '#20092e', h3: '#0c0514', c0: '#fffbeb', c1: '#e879f9', c2: '#581c87' };
    return wrap(u, p, `
      <!-- Jagged octagon maw ring -->
      <polygon points="96,18 150,42 174,96 150,150 96,174 42,150 18,96 42,42" fill="url(#${u}_hull)" stroke="#e879f9" stroke-width="3.4" stroke-linejoin="round"/>
      <polygon points="96,38 136,56 154,96 136,136 96,154 56,136 38,96 56,56" fill="#13051c" stroke="#f0abfc" stroke-width="2.4"/>
      <!-- Radial inward neon fangs -->
      <polygon points="96,38 104,68 88,68" fill="#2e0b3d" stroke="#fde047" stroke-width="2"/>
      <polygon points="96,154 104,124 88,124" fill="#2e0b3d" stroke="#fde047" stroke-width="2"/>
      <polygon points="38,96 68,88 68,104" fill="#2e0b3d" stroke="#fde047" stroke-width="2"/>
      <polygon points="154,96 124,88 124,104" fill="#2e0b3d" stroke="#fde047" stroke-width="2"/>
      <circle cx="96" cy="96" r="18" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.2" class="esvg-pulse"/>
    `);
  }

  function buildAbyssArbiter(u) {
    const p = { aura: '#fb7185', bg: '#1a0614', h1: '#47102a', h2: '#24081a', h3: '#0e040e', c0: '#fff1f2', c1: '#fb7185', c2: '#881337' };
    return wrap(u, p, `
      <circle cx="96" cy="96" r="78" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="12 8" opacity="0.78"/>
      <!-- Balance beam & hanging judgment prisms -->
      <line x1="24" y1="62" x2="168" y2="62" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
      <polygon points="32,62 18,96 46,96" fill="#2b0a1c" stroke="#fb7185" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="160,62 146,96 174,96" fill="#0d1e33" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Hooded executioner monolith -->
      <polygon points="96,22 138,68 128,166 96,180 64,166 54,68" fill="url(#${u}_hull)" stroke="#fb7185" stroke-width="3.4" stroke-linejoin="round"/>
      <polygon points="96,46 118,86 96,138 74,86" fill="#190512" stroke="#fde68a" stroke-width="2.2"/>
      <circle cx="96" cy="88" r="16" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.2" class="esvg-pulse"/>
    `);
  }

  function buildSingularityHive(u) {
    const p = { aura: '#f43f5e', bg: '#160618', h1: '#400e2e', h2: '#20081c', h3: '#0a040e', c0: '#ffe4e6', c1: '#f43f5e', c2: '#4c0519' };
    return wrap(u, p, `
      <!-- Tilted accretion disk -->
      <ellipse cx="96" cy="96" rx="80" ry="26" fill="none" stroke="#fb7185" stroke-width="3" transform="rotate(-24 96 96)"/>
      <ellipse cx="96" cy="96" rx="68" ry="20" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="10 8" transform="rotate(24 96 96)"/>
      <!-- Hexagonal singularity core hull -->
      <polygon points="96,36 144,64 144,128 96,156 48,128 48,64" fill="url(#${u}_hull)" stroke="#f43f5e" stroke-width="3.4" stroke-linejoin="round"/>
      <circle cx="96" cy="96" r="24" fill="#09030e" stroke="#fda4af" stroke-width="2.6"/>
      <circle cx="96" cy="96" r="14" fill="url(#${u}_core)" class="esvg-pulse"/>
      <g class="esvg-spin-slow" style="transform-origin:96px 96px">
        <circle cx="96" cy="22" r="7" fill="#fda4af" stroke="#ffffff" stroke-width="1.6"/>
        <circle cx="162" cy="132" r="7" fill="#fbbf24" stroke="#ffffff" stroke-width="1.6"/>
        <circle cx="30" cy="132" r="7" fill="#38bdf8" stroke="#ffffff" stroke-width="1.6"/>
      </g>
    `);
  }

  // ===== 3 HIDDEN ACT 6 NORMAL ENEMIES (Neon-Obsidian Geometric Style) =====
  function buildEchoWraith(u) {
    const p = { aura: '#38bdf8', bg: '#071426', h1: '#15395e', h2: '#0c1f3a', h3: '#060d1c', c0: '#f0f9ff', c1: '#38bdf8', c2: '#0369a1' };
    return wrap(u, p, `
      <!-- Orbiting mirror shards -->
      <polygon points="24,62 46,44 42,84" fill="#0f2946" stroke="#7dd3fc" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="168,62 146,44 150,84" fill="#0f2946" stroke="#7dd3fc" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="32,146 52,128 48,162" fill="#1e1342" stroke="#c084fc" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="160,146 140,128 144,162" fill="#1e1342" stroke="#c084fc" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Crystalline mirror phantom -->
      <polygon points="96,24 136,88 118,168 96,148 74,168 56,88" fill="url(#${u}_hull)" stroke="#38bdf8" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,46 118,92 96,136 74,92" fill="#081a30" stroke="#e0f2fe" stroke-width="2.2"/>
      <circle cx="96" cy="92" r="14" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2" class="esvg-pulse"/>
    `);
  }

  function buildInquisitor(u) {
    const p = { aura: '#fb7185', bg: '#1a0812', h1: '#451226', h2: '#240a17', h3: '#0e050c', c0: '#fef9c3', c1: '#fb7185', c2: '#9f1239' };
    return wrap(u, p, `
      <!-- Decree ribbons -->
      <path d="M26 56 Q96 24 166 56 M26 148 Q96 178 166 148" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-dasharray="10 6"/>
      <!-- Angular decree construct -->
      <polygon points="52,44 140,44 156,82 122,98 112,166 96,178 80,166 70,98 36,82" fill="url(#${u}_hull)" stroke="#fb7185" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="66,58 126,58 134,80 96,94 58,80" fill="#1f0713" stroke="#fde047" stroke-width="2.2"/>
      <circle cx="96" cy="76" r="13" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2" class="esvg-pulse"/>
    `);
  }

  function buildPhaseWatcher(u) {
    const p = { aura: '#a855f7', bg: '#0c0b22', h1: '#18365c', h2: '#241242', h3: '#0b081c', c0: '#ffffff', c1: '#38bdf8', c2: '#a21caf' };
    return wrap(u, p, `
      <circle cx="96" cy="96" r="74" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-dasharray="116 116" class="esvg-spin-slow" style="transform-origin:96px 96px"/>
      <circle cx="96" cy="96" r="74" fill="none" stroke="#e879f9" stroke-width="2.4" stroke-dasharray="116 116" stroke-dashoffset="116" class="esvg-spin-slow" style="transform-origin:96px 96px"/>
      <!-- Split dual-phase hexagon -->
      <polygon points="96,30 154,64 154,128 96,162" fill="#2c1045" stroke="#e879f9" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="96,30 38,64 38,128 96,162" fill="#0e2c4d" stroke="#38bdf8" stroke-width="3.2" stroke-linejoin="round"/>
      <line x1="96" y1="30" x2="96" y2="162" stroke="#ffffff" stroke-width="2.2"/>
      <circle cx="72" cy="96" r="12" fill="#38bdf8" stroke="#e0faff" stroke-width="2" class="esvg-pulse"/>
      <circle cx="120" cy="96" r="12" fill="#e879f9" stroke="#fae8ff" stroke-width="2" class="esvg-pulse"/>
    `);
  }

  // Ornate Boss wrapper (240x240) with dual counter-rotating abyssal mandala rings & grand aura
  function wrapBoss(u, pal, body) {
    return `<svg class="enemy-q-svg enemy-svg-boss" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${u}_aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${pal.aura}" stop-opacity="0.62"/>
          <stop offset="55%" stop-color="${pal.aura}" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="${pal.bg}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${u}_hull" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${pal.h1}"/>
          <stop offset="50%" stop-color="${pal.h2}"/>
          <stop offset="100%" stop-color="${pal.h3}"/>
        </linearGradient>
        <radialGradient id="${u}_core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${pal.c0}"/>
          <stop offset="52%" stop-color="${pal.c1}"/>
          <stop offset="100%" stop-color="${pal.c2}"/>
        </radialGradient>
      </defs>
      <circle cx="120" cy="120" r="114" fill="url(#${u}_aura)"/>
      <!-- Dual counter-rotating Sovereign BOSS Mandala Rings -->
      <g class="esvg-spin-slow" style="transform-origin:120px 120px" opacity="0.82">
        <circle cx="120" cy="120" r="104" fill="none" stroke="${pal.ring1}" stroke-width="2.2" stroke-dasharray="20 10 4 10"/>
        <polygon points="120,8 125,18 115,18" fill="${pal.ring1}"/>
        <polygon points="120,232 125,222 115,222" fill="${pal.ring1}"/>
        <polygon points="8,120 18,115 18,125" fill="${pal.ring1}"/>
        <polygon points="232,120 222,115 222,125" fill="${pal.ring1}"/>
      </g>
      <g class="esvg-spin-rev" style="transform-origin:120px 120px" opacity="0.65">
        <circle cx="120" cy="120" r="90" fill="none" stroke="${pal.ring2}" stroke-width="1.8" stroke-dasharray="6 12"/>
        <circle cx="120" cy="30" r="3.5" fill="${pal.ring2}"/>
        <circle cx="120" cy="210" r="3.5" fill="${pal.ring2}"/>
        <circle cx="30" cy="120" r="3.5" fill="${pal.ring2}"/>
        <circle cx="210" cy="120" r="3.5" fill="${pal.ring2}"/>
      </g>
      <g class="esvg-float">${body}</g>
    </svg>`;
  }

  // ===== 5 REGULAR BOSSES + 4 ASPECTS OF HIDDEN TRUE BOSS ABYSS-Ω (Sovereign Tier) =====
  function buildLeviathan(u) {
    const p = { aura: '#ff5a3c', bg: '#1a090d', h1: '#421823', h2: '#220d17', h3: '#0d0710', c0: '#fff4cc', c1: '#ff6633', c2: '#7a150e', ring1: '#ff7a4d', ring2: '#ffd68a' };
    return wrapBoss(u, p, `
      <!-- Original iconic Leviathan silhouette preserved + animated & enriched with sovereign filigree -->
      <g class="esvg-breathe" style="transform-origin:120px 120px">
        <path d="M58 74 C22 42, 30 16, 62 20 C48 38, 56 54, 74 64" fill="#2b1019" stroke="#ff6b4a" stroke-width="3"/>
        <path d="M182 74 C218 42, 210 16, 178 20 C192 38, 184 54, 166 64" fill="#2b1019" stroke="#ff6b4a" stroke-width="3"/>
        <path d="M46 122 C12 114, 10 148, 36 168 C30 148, 44 140, 58 140" fill="#240e16" stroke="#ff8252" stroke-width="2.8"/>
        <path d="M194 122 C228 114, 230 148, 204 168 C210 148, 196 140, 182 140" fill="#240e16" stroke="#ff8252" stroke-width="2.8"/>
      </g>
      <!-- Horned Leviathan armored sovereign hull -->
      <path d="M120 22 L172 58 L192 120 L170 182 L120 218 L70 182 L48 120 L68 58 Z" fill="url(#${u}_hull)" stroke="#ff6b4a" stroke-width="3.8" stroke-linejoin="round"/>
      <!-- Ornate dorsal crown & ribbed spine armor -->
      <path d="M120 34 L152 64 L142 102 L120 90 L98 102 L88 64 Z" fill="#4f1b26" stroke="#ff945e" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M74 120 L120 102 L166 120 L150 164 L120 182 L90 164 Z" fill="#32111b" stroke="#ff7a4d" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M58 120 L74 120 M166 120 L182 120 M120 22 L120 46" stroke="#ffd68a" stroke-width="2" opacity="0.75"/>
      <!-- Pulsing molten abyssal furnace core + reticle -->
      <circle cx="120" cy="134" r="24" fill="url(#${u}_core)" stroke="#ffd68a" stroke-width="2.8" class="esvg-pulse"/>
      <circle cx="120" cy="134" r="30" fill="none" stroke="#ff945e" stroke-width="1.6" stroke-dasharray="8 6" class="esvg-spin-slow" style="transform-origin:120px 134px"/>
      <!-- Predatory mandibles & glowing eyes -->
      <path d="M78 176 L94 220 L110 194 M162 176 L146 220 L130 194" fill="#4a161c" stroke="#ffb06b" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="92" cy="166" rx="9" ry="5.5" transform="rotate(24 92 166)" fill="#fff0a6" stroke="#ff5a3c" stroke-width="1.8" class="esvg-pulse"/>
      <ellipse cx="148" cy="166" rx="9" ry="5.5" transform="rotate(-24 148 166)" fill="#fff0a6" stroke="#ff5a3c" stroke-width="1.8" class="esvg-pulse"/>
    `);
  }

  function buildSiren(u) {
    const p = { aura: '#a86bff', bg: '#0d0824', h1: '#2e1859', h2: '#161238', h3: '#0a1f36', c0: '#f5ffff', c1: '#6ce8ff', c2: '#6a28d9', ring1: '#b47cff', ring2: '#6ce8ff' };
    return wrapBoss(u, p, `
      <!-- Original iconic Siren manta silhouette preserved + animated & enriched -->
      <g class="esvg-breathe" style="transform-origin:120px 120px">
        <path d="M120 30 L212 96 L192 158 L156 140 L120 212 L84 140 L48 158 L28 96 Z" fill="url(#${u}_hull)" stroke="#6ce8ff" stroke-width="3.6" stroke-linejoin="round"/>
        <!-- Wing resonant conduits & feather fins -->
        <path d="M50 104 L92 120 L70 144 M190 104 L148 120 L170 144" fill="none" stroke="#8cf6ff" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M72 78 L104 94 M168 78 L136 94" stroke="#c89eff" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <!-- Twin front EMP jamming prongs -->
      <path d="M76 156 L66 218 L92 190 Z" fill="#211847" stroke="#c89eff" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M164 156 L174 218 L148 190 Z" fill="#211847" stroke="#c89eff" stroke-width="2.8" stroke-linejoin="round"/>
      <!-- Central Siren sovereign diamond & animated EMP eye -->
      <polygon points="120,56 156,120 120,174 84,120" fill="#1e1342" stroke="#d4b3ff" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="120" cy="120" r="24" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.4" class="esvg-pulse"/>
      <g class="esvg-spin-slow" style="transform-origin:120px 120px">
        <path d="M120 94 V146 M94 120 H146" stroke="#ffffff" stroke-width="2.2" opacity="0.85"/>
      </g>
      <!-- Crackling lightning arcs -->
      <path d="M74 202 L96 194 L110 208 L130 194 L144 208 L166 202" fill="none" stroke="#a6f9ff" stroke-width="3" stroke-linecap="round" class="esvg-pulse"/>
    `);
  }

  function buildTitan(u) {
    const p = { aura: '#f97316', bg: '#160b06', h1: '#442417', h2: '#23130d', h3: '#0d090a', c0: '#fef08a', c1: '#f97316', c2: '#9a3412', ring1: '#fb923c', ring2: '#fde047' };
    return wrapBoss(u, p, `
      <!-- Twin colossal exhaust stacks & venting plasma -->
      <polygon points="66,52 74,16 96,16 100,52" fill="#291812" stroke="#fb923c" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="140,52 144,16 166,16 174,52" fill="#291812" stroke="#fb923c" stroke-width="3" stroke-linejoin="round"/>
      <path d="M84 16 L84 6 M156 16 L156 6" stroke="#fde047" stroke-width="4" stroke-linecap="round" class="esvg-pulse"/>
      <!-- Articulated hydraulic siege pauldrons & twin crusher claws -->
      <g class="esvg-breathe" style="transform-origin:120px 120px">
        <polygon points="54,70 16,92 22,166 58,154" fill="#2d1912" stroke="#f97316" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="186,70 224,92 218,166 182,154" fill="#2d1912" stroke="#f97316" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="22,166 10,204 34,218 44,190 58,208 62,166" fill="#3b1b10" stroke="#ffb06b" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon points="218,166 230,204 206,218 196,190 182,208 178,166" fill="#3b1b10" stroke="#ffb06b" stroke-width="2.6" stroke-linejoin="round"/>
      </g>
      <!-- Massive armored Titan citadel torso -->
      <polygon points="74,46 166,46 194,104 176,196 120,222 64,196 46,104" fill="url(#${u}_hull)" stroke="#fb923c" stroke-width="3.8" stroke-linejoin="round"/>
      <!-- Crown brow & crimson sensor visor -->
      <polygon points="82,58 158,58 150,86 90,86" fill="#1c0d09" stroke="#ffb06b" stroke-width="2.4"/>
      <polygon points="90,68 150,68 144,80 96,80" fill="#ff5c39" stroke="#fef08a" stroke-width="2" class="esvg-pulse"/>
      <!-- Layered reactor furnace chest -->
      <polygon points="78,104 162,104 150,176 120,192 90,176" fill="#1a0b07" stroke="#ff945e" stroke-width="2.6"/>
      <circle cx="120" cy="144" r="28" fill="url(#${u}_core)" stroke="#fde047" stroke-width="2.8" class="esvg-pulse"/>
      <path d="M94 134 H146 M92 144 H148 M94 154 H146" stroke="#3d0f05" stroke-width="3"/>
      <path d="M58 118 L78 118 M162 118 L182 118 M70 162 L90 162 M150 162 L170 162" stroke="#fde047" stroke-width="2.2" opacity="0.75"/>
    `);
  }

  function buildWarden(u) {
    const p = { aura: '#fbbf24', bg: '#141008', h1: '#423113', h2: '#21190c', h3: '#0c0a08', c0: '#fffbeb', c1: '#fbbf24', c2: '#92400e', ring1: '#fbbf24', ring2: '#38bdf8' };
    return wrapBoss(u, p, `
      <!-- Twin heavy cathedral railgun wings -->
      <g class="esvg-breathe" style="transform-origin:120px 120px">
        <polygon points="10,88 52,72 52,168 10,152" fill="#241c0e" stroke="#fcd34d" stroke-width="3" stroke-linejoin="round"/>
        <line x1="16" y1="106" x2="46" y2="106" stroke="#38bdf8" stroke-width="3"/>
        <line x1="16" y1="134" x2="46" y2="134" stroke="#38bdf8" stroke-width="3"/>
        <polygon points="230,88 188,72 188,168 230,152" fill="#241c0e" stroke="#fcd34d" stroke-width="3" stroke-linejoin="round"/>
        <line x1="224" y1="106" x2="194" y2="106" stroke="#38bdf8" stroke-width="3"/>
        <line x1="224" y1="134" x2="194" y2="134" stroke="#38bdf8" stroke-width="3"/>
      </g>
      <!-- Upper & lower golden containment crowns -->
      <polygon points="94,20 120,6 146,20 136,42 104,42" fill="#2e220e" stroke="#fde047" stroke-width="2.8"/>
      <polygon points="94,220 120,234 146,220 136,198 104,198" fill="#2e220e" stroke="#fde047" stroke-width="2.8"/>
      <!-- Octagonal sovereign bastion hull -->
      <polygon points="84,42 156,42 194,80 194,160 156,198 84,198 46,160 46,80" fill="url(#${u}_hull)" stroke="#fbbf24" stroke-width="3.8" stroke-linejoin="round"/>
      <polygon points="94,64 146,64 172,90 172,150 146,176 94,176 68,150 68,90" fill="#141008" stroke="#fde68a" stroke-width="2.4"/>
      <!-- Rotating reactor containment prism + pulsing core -->
      <g class="esvg-spin-slow" style="transform-origin:120px 120px">
        <polygon points="120,74 166,120 120,166 74,120" fill="none" stroke="#38bdf8" stroke-width="2.4"/>
      </g>
      <circle cx="120" cy="120" r="26" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.6" class="esvg-pulse"/>
      <polygon points="120,100 136,120 120,140 104,120" fill="#fffbeb" stroke="#92400e" stroke-width="2"/>
    `);
  }

  function buildAbyssZero(u) {
    const p = { aura: '#c084fc', bg: '#100622', h1: '#3c166b', h2: '#1b0b3a', h3: '#09061a', c0: '#f5ffff', c1: '#38bdf8', c2: '#6b21a8', ring1: '#c084fc', ring2: '#38bdf8' };
    return wrapBoss(u, p, `
      <!-- 6 sweeping planetary neural tentacles -->
      <g class="esvg-breathe" style="transform-origin:120px 120px">
        <path d="M64 166 L26 210 L54 196 M176 166 L214 210 L186 196 M92 184 L80 228 M148 184 L160 228 M46 132 L14 156 M194 132 L226 156" fill="none" stroke="#a855f7" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <!-- Crowned Lovecraftian planetary hive carapace -->
      <polygon points="120,16 154,54 204,36 190,98 210,148 162,190 120,214 78,190 30,148 50,98 36,36 86,54" fill="url(#${u}_hull)" stroke="#c084fc" stroke-width="3.8" stroke-linejoin="round"/>
      <!-- Nested synaptic diamond plates -->
      <polygon points="120,46 174,116 120,186 66,116" fill="#130829" stroke="#6ce8ff" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="120,66 156,116 120,166 84,116" fill="#1e0d3f" stroke="#f472b6" stroke-width="2"/>
      <!-- Hypnotic abyssal planetary iris -->
      <ellipse cx="120" cy="116" rx="34" ry="26" fill="#070312" stroke="#ffffff" stroke-width="2.2"/>
      <circle cx="120" cy="116" r="22" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.4" class="esvg-pulse"/>
      <polygon points="120,92 128,116 120,140 112,116" fill="#080416"/>
      <!-- 4 orbiting satellite mind-eyes -->
      <g class="esvg-spin-slow" style="transform-origin:120px 116px">
        <circle cx="120" cy="28" r="8" fill="#6ce8ff" stroke="#ffffff" stroke-width="2"/>
        <circle cx="120" cy="204" r="8" fill="#6ce8ff" stroke="#ffffff" stroke-width="2"/>
        <circle cx="38" cy="116" r="8" fill="#f472b6" stroke="#ffffff" stroke-width="2"/>
        <circle cx="202" cy="116" r="8" fill="#f472b6" stroke="#ffffff" stroke-width="2"/>
      </g>
    `);
  }

  function buildAbyssOmega(u, endingRoute) {
    if (endingRoute === 'truth_return') {
      const p = { aura: '#38bdf8', bg: '#061224', h1: '#223e61', h2: '#101d33', h3: '#070d1a', c0: '#ffffff', c1: '#38bdf8', c2: '#0284c7', ring1: '#fde047', ring2: '#38bdf8' };
      return wrapBoss(u, p, `
        <!-- 6 radiant seraphic orbital wings -->
        <g class="esvg-breathe" style="transform-origin:120px 120px">
          <polygon points="92,86 10,28 32,96 86,112" fill="#1a2c47" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="148,86 230,28 208,96 154,112" fill="#1a2c47" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="88,120 14,142 42,184 94,146" fill="#112640" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="152,120 226,142 198,184 146,146" fill="#112640" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="98,154 58,208 92,202 108,170" fill="#0d1e33" stroke="#bae6fd" stroke-width="2.4"/>
          <polygon points="142,154 182,208 148,202 132,170" fill="#0d1e33" stroke="#bae6fd" stroke-width="2.4"/>
        </g>
        <!-- Judgment Ark sovereign monolith -->
        <polygon points="120,16 164,86 150,198 120,226 90,198 76,86" fill="url(#${u}_hull)" stroke="#f8fafc" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="120,48 148,116 120,184 92,116" fill="#0a192e" stroke="#38bdf8" stroke-width="2.6"/>
        <circle cx="120" cy="116" r="24" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.6" class="esvg-pulse"/>
        <g class="esvg-spin-slow" style="transform-origin:120px 116px">
          <path d="M120 84 V148 M88 116 H152" stroke="#ffffff" stroke-width="2.2"/>
        </g>
      `);
    }
    if (endingRoute === 'abyss_assimilation') {
      const p = { aura: '#f43f5e', bg: '#1a0414', h1: '#540e32', h2: '#26071c', h3: '#0e030e', c0: '#ffe4e6', c1: '#fb7185', c2: '#881337', ring1: '#f43f5e', ring2: '#c084fc' };
      return wrapBoss(u, p, `
        <!-- Cosmic crimson-violet abyssal star-crown -->
        <g class="esvg-breathe" style="transform-origin:120px 120px">
          <polygon points="120,12 144,62 198,36 182,94 228,120 182,154 196,208 142,184 120,228 98,184 44,208 58,154 12,120 58,94 42,36 96,62" fill="url(#${u}_hull)" stroke="#fb7185" stroke-width="3.6" stroke-linejoin="round"/>
        </g>
        <polygon points="120,48 168,120 120,192 72,120" fill="#1a0414" stroke="#c084fc" stroke-width="2.8" stroke-linejoin="round"/>
        <polygon points="120,72 150,120 120,168 90,120" fill="#2d0824" stroke="#fda4af" stroke-width="2"/>
        <circle cx="120" cy="120" r="26" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.6" class="esvg-pulse"/>
        <polygon points="120,96 128,120 120,144 112,120" fill="#0d0310"/>
      `);
    }
    if (endingRoute === 'machine_ascension') {
      const p = { aura: '#f59e0b', bg: '#140e06', h1: '#452d10', h2: '#1f1509', h3: '#0c0906', c0: '#ffffff', c1: '#38bdf8', c2: '#b45309', ring1: '#fbbf24', ring2: '#38bdf8' };
      return wrapBoss(u, p, `
        <!-- Rotating quantum hyper-frame & 4 logic satellites -->
        <g class="esvg-spin-slow" style="transform-origin:120px 120px">
          <rect x="42" y="42" width="156" height="156" rx="14" fill="none" stroke="#fbbf24" stroke-width="2.8" stroke-dasharray="22 10"/>
          <polygon points="120,12 132,28 120,42 108,28" fill="#fbbf24" stroke="#ffffff" stroke-width="1.6"/>
          <polygon points="120,228 132,212 120,198 108,212" fill="#fbbf24" stroke="#ffffff" stroke-width="1.6"/>
          <polygon points="12,120 28,108 42,120 28,132" fill="#38bdf8" stroke="#ffffff" stroke-width="1.6"/>
          <polygon points="228,120 212,108 198,120 212,132" fill="#38bdf8" stroke="#ffffff" stroke-width="1.6"/>
        </g>
        <polygon points="120,30 196,74 196,166 120,210 44,166 44,74" fill="url(#${u}_hull)" stroke="#fbbf24" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="120,58 170,120 120,182 70,120" fill="#0f172a" stroke="#38bdf8" stroke-width="2.8"/>
        <circle cx="120" cy="120" r="24" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.4" class="esvg-pulse"/>
        <polygon points="120,98 142,120 120,142 98,120" fill="none" stroke="#fde047" stroke-width="2.2"/>
      `);
    }
    // Silent Vigil: Emerald-obsidian abyssal gatekeeper with twin chained anchor monoliths
    const p = { aura: '#34d399', bg: '#041612', h1: '#124539', h2: '#09221d', h3: '#040f0e', c0: '#ecfdf5', c1: '#34d399', c2: '#065f46', ring1: '#34d399', ring2: '#a7f3d0' };
    return wrapBoss(u, p, `
      <!-- Twin chained abyssal gate pillars -->
      <polygon points="18,36 50,36 50,204 18,204" fill="#0b2420" stroke="#6ee7b7" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="190,36 222,36 222,204 190,204" fill="#0b2420" stroke="#6ee7b7" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M50 74 L78 92 M190 74 L162 92 M50 166 L78 148 M190 166 L162 148" stroke="#34d399" stroke-width="2.8" stroke-dasharray="6 4"/>
      <!-- Central sovereign gatekeeper monolith -->
      <polygon points="120,16 168,74 160,204 120,228 80,204 72,74" fill="url(#${u}_hull)" stroke="#34d399" stroke-width="3.8" stroke-linejoin="round"/>
      <polygon points="120,50 150,120 120,190 90,120" fill="#051713" stroke="#a7f3d0" stroke-width="2.6"/>
      <circle cx="120" cy="120" r="26" fill="url(#${u}_core)" stroke="#ffffff" stroke-width="2.6" class="esvg-pulse"/>
      <polygon points="120,92 127,120 120,148 113,120" fill="#041512"/>
    `);
  }

  const BUILDERS = {
    // 8 Normal Enemies
    crab: buildCrab,
    jelly: buildJelly,
    eel: buildEel,
    aegis: buildAegis,
    splitter: buildSplitter,
    jammer: buildJammer,
    phantom: buildPhantom,
    giant: buildGiant,
    // 8 Regular Elites + 2 Hidden Elites
    elite_furnace_crab: buildFurnaceCrab,
    elite_volt_matriarch: buildVoltMatriarch,
    elite_bone_swarm: buildBoneSwarm,
    elite_void_eye: buildVoidEye,
    elite_dreadnought: buildDreadnought,
    elite_twin_wraiths: buildTwinWraiths,
    elite_abyss_weaver: buildAbyssWeaver,
    elite_void_maw: buildVoidMaw,
    elite_abyss_arbiter: buildAbyssArbiter,
    elite_singularity_hive: buildSingularityHive,
    // 3 Hidden Normal Enemies
    hidden_echo_wraith: buildEchoWraith,
    hidden_inquisitor: buildInquisitor,
    hidden_phase_watcher: buildPhaseWatcher,
    // ALL 5 Regular Bosses + 4-Aspect Hidden True Boss (Sovereign 240x240 Tier!)
    boss_leviathan: buildLeviathan,
    boss_siren: buildSiren,
    boss_titan: buildTitan,
    boss_warden: buildWarden,
    boss_abyss_zero: buildAbyssZero,
    boss_abyss_omega: buildAbyssOmega,
  };

  function hasCustomSvg(templateId) {
    return typeof templateId === 'string' && Object.hasOwn(BUILDERS, templateId);
  }

  function renderEnemySvg(templateId, opts = {}) {
    if (!hasCustomSvg(templateId)) return '';
    const uid = `esvg_${++svgCounter}`;
    return BUILDERS[templateId](uid, opts.endingRoute || null);
  }

  const API = { hasCustomSvg, renderEnemySvg, CUSTOM_SVG_IDS: Object.freeze(Object.keys(BUILDERS)) };
  globalThis.AbyssEnemySvg = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
