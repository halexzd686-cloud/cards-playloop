(function () {
  'use strict';

  function buildNoahSvg(uid) {
    return `
<svg class="char-q-svg char-svg-noah" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="鹦鹉螺号 · 诺亚">
  <defs>
    <linearGradient id="${uid}_hull" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="48%" stop-color="#15658c"/>
      <stop offset="100%" stop-color="#0c2d48"/>
    </linearGradient>
    <linearGradient id="${uid}_gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="55%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#92400e"/>
    </linearGradient>
    <radialGradient id="${uid}_glass" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#e0faff"/>
      <stop offset="45%" stop-color="#54e8ff"/>
      <stop offset="100%" stop-color="#0c4a6e"/>
    </radialGradient>
  </defs>

  <!-- Floating water bubbles -->
  <g class="part-bubbles" opacity="0.85">
    <circle cx="34" cy="148" r="6" fill="#7ff3ff" stroke="#0a111a" stroke-width="2.5"/>
    <circle cx="24" cy="126" r="4" fill="#bae6fd" stroke="#0a111a" stroke-width="2"/>
    <circle cx="42" cy="108" r="3" fill="#e0faff"/>
  </g>

  <!-- Tail propeller assembly -->
  <g class="part-propeller">
    <rect x="28" y="114" width="22" height="22" rx="6" fill="#1e3a5f" stroke="#0a111a" stroke-width="5"/>
    <ellipse cx="26" cy="108" rx="7" ry="16" fill="url(#${uid}_gold)" stroke="#0a111a" stroke-width="4.5"/>
    <ellipse cx="26" cy="142" rx="7" ry="16" fill="url(#${uid}_gold)" stroke="#0a111a" stroke-width="4.5"/>
    <circle cx="28" cy="125" r="7" fill="#fde68a" stroke="#0a111a" stroke-width="4"/>
  </g>

  <!-- Top sonar radar mast (animated) -->
  <g class="part-radar">
    <path d="M112 68 L112 40 L132 40 L132 68 Z" fill="#1e4068" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
    <path d="M98 40 Q122 18 146 40 Z" fill="url(#${uid}_gold)" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="122" cy="28" r="7" fill="#54e8ff" stroke="#0a111a" stroke-width="3.5" class="part-radar-ping"/>
    <path d="M104 20 Q122 8 140 20" fill="none" stroke="#7ff3ff" stroke-width="3" stroke-linecap="round" class="part-radar-wave"/>
  </g>

  <!-- Dorsal & ventral fins -->
  <path d="M74 84 L52 60 L96 72 Z" fill="url(#${uid}_gold)" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
  <path d="M84 166 L64 192 L114 174 Z" fill="#154c70" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>

  <!-- Main Q-style chubby Nautilus submarine hull -->
  <path d="M48 124 C48 76, 94 60, 146 64 C188 68, 214 92, 214 126 C214 160, 184 182, 136 184 C84 186, 48 164, 48 124 Z"
        fill="url(#${uid}_hull)" stroke="#0a111a" stroke-width="6" stroke-linejoin="round"/>

  <!-- Cel-shading top highlight & lower armor plate -->
  <path d="M70 86 C96 72, 146 70, 178 82" fill="none" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round" opacity="0.65"/>
  <path d="M62 150 C96 168, 166 168, 198 148 C184 170, 150 180, 118 179 C84 178, 66 164, 62 150 Z" fill="#092136" opacity="0.55"/>

  <!-- Hull seam & gold trim band -->
  <path d="M106 66 C98 104, 98 146, 108 182" fill="none" stroke="#0a111a" stroke-width="5"/>
  <path d="M112 66 C104 104, 104 146, 114 182" fill="none" stroke="#fbbf24" stroke-width="3.5"/>

  <!-- Resonance glowing energy veins -->
  <path class="part-resonance-vein" d="M62 124 L98 124 M118 156 L168 156" fill="none" stroke="#54e8ff" stroke-width="4.5" stroke-linecap="round"/>

  <!-- Iconic big round glass viewport dome -->
  <circle cx="158" cy="116" r="34" fill="url(#${uid}_gold)" stroke="#0a111a" stroke-width="5.5"/>
  <circle cx="158" cy="116" r="25" fill="url(#${uid}_glass)" stroke="#0a111a" stroke-width="4.5"/>
  <!-- Cute cel-shaded glass specular shine -->
  <path d="M144 104 Q154 94 168 100" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
  <circle cx="172" cy="110" r="3.5" fill="#ffffff" opacity="0.85"/>
  <!-- Internal glowing HUD visor bar -->
  <rect x="145" y="120" width="26" height="7" rx="3.5" fill="#0b2438" stroke="#0a111a" stroke-width="2.5"/>
  <rect x="148" y="122" width="14" height="3" rx="1.5" fill="#7ff3ff"/>

  <!-- Side torpedo pod -->
  <g class="part-torpedo-pod">
    <rect x="122" y="154" width="56" height="22" rx="11" fill="#1e3a5f" stroke="#0a111a" stroke-width="5"/>
    <circle cx="168" cy="165" r="6" fill="#fbbf24" stroke="#0a111a" stroke-width="3"/>
    <circle cx="136" cy="165" r="3.5" fill="#7dd3fc"/>
  </g>

  <!-- Industrial rivets -->
  <circle cx="76" cy="108" r="3" fill="#0a111a"/>
  <circle cx="76" cy="140" r="3" fill="#0a111a"/>
  <circle cx="92" cy="96" r="3" fill="#0a111a"/>
  <circle cx="92" cy="152" r="3" fill="#0a111a"/>
</svg>`;
  }

  function buildHephaestusSvg(uid) {
    return `
<svg class="char-q-svg char-svg-hephaestus" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="铁砧工程蟹 · 赫菲斯">
  <defs>
    <linearGradient id="${uid}_armor" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="45%" stop-color="#b45309"/>
      <stop offset="100%" stop-color="#451a03"/>
    </linearGradient>
    <linearGradient id="${uid}_steel" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#64748b"/>
      <stop offset="50%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <radialGradient id="${uid}_furnace" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#fffbeb"/>
      <stop offset="45%" stop-color="#fbbf24"/>
      <stop offset="100%" stop-color="#ea580c"/>
    </radialGradient>
  </defs>

  <!-- Twin floating shoulder cannon turrets (animated recoil & muzzle flash) -->
  <g class="part-turret-l">
    <rect x="20" y="54" width="44" height="24" rx="8" fill="url(#${uid}_steel)" stroke="#0a111a" stroke-width="5"/>
    <rect x="46" y="48" width="26" height="14" rx="5" fill="#fbbf24" stroke="#0a111a" stroke-width="4.5"/>
    <circle cx="32" cy="66" r="6" fill="#fb923c" stroke="#0a111a" stroke-width="3"/>
    <polygon class="part-muzzle-flash" points="72,55 96,46 86,55 98,64 72,62" fill="#fef08a" stroke="#f97316" stroke-width="2"/>
  </g>
  <g class="part-turret-r">
    <rect x="176" y="54" width="44" height="24" rx="8" fill="url(#${uid}_steel)" stroke="#0a111a" stroke-width="5"/>
    <rect x="168" y="48" width="26" height="14" rx="5" fill="#fbbf24" stroke="#0a111a" stroke-width="4.5"/>
    <circle cx="208" cy="66" r="6" fill="#fb923c" stroke="#0a111a" stroke-width="3"/>
    <polygon class="part-muzzle-flash" points="220,55 238,46 232,55 238,64 220,62" fill="#fef08a" stroke="#f97316" stroke-width="2"/>
  </g>

  <!-- 4 Sturdy mechanical crab legs -->
  <path d="M62 162 L34 186 L46 204 L76 178 Z" fill="url(#${uid}_steel)" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
  <path d="M178 162 L206 186 L194 204 L164 178 Z" fill="url(#${uid}_steel)" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
  <path d="M84 174 L68 206 L86 212 L100 180 Z" fill="#475569" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
  <path d="M156 174 L172 206 L154 212 L140 180 Z" fill="#475569" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>

  <!-- Twin heavy anvil shield claws -->
  <path d="M52 114 C22 106, 16 142, 34 162 C44 172, 62 164, 64 148 L48 144 L58 130 Z"
        fill="url(#${uid}_armor)" stroke="#0a111a" stroke-width="5.5" stroke-linejoin="round"/>
  <path d="M188 114 C218 106, 224 142, 206 162 C196 172, 178 164, 176 148 L192 144 L182 130 Z"
        fill="url(#${uid}_armor)" stroke="#0a111a" stroke-width="5.5" stroke-linejoin="round"/>

  <!-- Main Q-style chunky crab dreadnought carapace -->
  <path d="M54 128 C54 84, 84 68, 120 68 C156 68, 186 84, 186 128 C186 168, 158 186, 120 186 C82 186, 54 168, 54 128 Z"
        fill="url(#${uid}_armor)" stroke="#0a111a" stroke-width="6" stroke-linejoin="round"/>

  <!-- Layered top bulkhead & magma cracks (homage to crab.png) -->
  <path d="M74 86 Q120 72 166 86 L156 112 Q120 102 84 112 Z" fill="#d97706" stroke="#0a111a" stroke-width="4.5" stroke-linejoin="round"/>
  <path class="part-resonance-vein" d="M66 116 L86 126 L76 148 M174 116 L154 126 L164 148"
        fill="none" stroke="#fef08a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>

  <!-- Central hexagonal furnace bastion core (homage to core.png) -->
  <g class="part-furnace-core">
    <polygon points="120,104 148,120 148,152 120,168 92,152 92,120" fill="url(#${uid}_steel)" stroke="#0a111a" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="120,114 139,125 139,147 120,158 101,147 101,125" fill="url(#${uid}_furnace)" stroke="#0a111a" stroke-width="4"/>
    <polygon points="120,122 130,136 120,150 110,136" fill="#ffffff" opacity="0.75"/>
  </g>

  <!-- Glowing twin visor eyes -->
  <circle cx="96" cy="92" r="7" fill="#fef08a" stroke="#0a111a" stroke-width="3.5"/>
  <circle cx="144" cy="92" r="7" fill="#fef08a" stroke="#0a111a" stroke-width="3.5"/>
  <circle cx="98" cy="90" r="2.2" fill="#ffffff"/>
  <circle cx="146" cy="90" r="2.2" fill="#ffffff"/>
</svg>`;
  }

  function buildSeleneSvg(uid) {
    return `
<svg class="char-q-svg char-svg-selene" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="猩红水母舱 · 塞勒涅">
  <defs>
    <linearGradient id="${uid}_cap" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e3a34"/>
      <stop offset="55%" stop-color="#0f2924"/>
      <stop offset="100%" stop-color="#071714"/>
    </linearGradient>
    <linearGradient id="${uid}_bio_green" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#6ee7b7"/>
      <stop offset="55%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
    <linearGradient id="${uid}_bio_red" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fda4af"/>
      <stop offset="50%" stop-color="#f43f5e"/>
      <stop offset="100%" stop-color="#881337"/>
    </linearGradient>
    <clipPath id="${uid}_tank_clip">
      <path d="M68 92 C68 62, 172 62, 172 92 L172 146 C172 162, 68 162, 68 146 Z"/>
    </clipPath>
  </defs>

  <!-- Swaying biomechanical extractor tentacles -->
  <g class="part-tentacles" stroke="#0a111a" stroke-width="5" stroke-linecap="round" fill="none">
    <path d="M84 168 C74 188, 66 200, 74 218" stroke="#0a111a" stroke-width="11"/>
    <path d="M84 168 C74 188, 66 200, 74 218" stroke="#10b981" stroke-width="5" class="part-tentacle-glow"/>
    <path d="M108 172 C104 194, 96 206, 104 224" stroke="#0a111a" stroke-width="11"/>
    <path d="M108 172 C104 194, 96 206, 104 224" stroke="#34d399" stroke-width="5" class="part-tentacle-glow"/>
    <path d="M132 172 C136 194, 144 206, 136 224" stroke="#0a111a" stroke-width="11"/>
    <path d="M132 172 C136 194, 144 206, 136 224" stroke="#34d399" stroke-width="5" class="part-tentacle-glow"/>
    <path d="M156 168 C166 188, 174 200, 166 218" stroke="#0a111a" stroke-width="11"/>
    <path d="M156 168 C166 188, 174 200, 166 218" stroke="#10b981" stroke-width="5" class="part-tentacle-glow"/>
  </g>

  <!-- Side extractor syringe pods -->
  <g class="part-extractors">
    <rect x="34" y="102" width="24" height="44" rx="10" fill="#134e4a" stroke="#0a111a" stroke-width="5"/>
    <rect x="41" y="114" width="10" height="22" rx="4" fill="#34d399" class="part-vial-fluid"/>
    <rect x="182" y="102" width="24" height="44" rx="10" fill="#134e4a" stroke="#0a111a" stroke-width="5"/>
    <rect x="189" y="114" width="10" height="22" rx="4" fill="#34d399" class="part-vial-fluid"/>
  </g>

  <!-- Glass bio-culture tank body -->
  <path d="M64 92 C64 56, 176 56, 176 92 L176 148 C176 168, 64 168, 64 148 Z"
        fill="#082420" stroke="#0a111a" stroke-width="6"/>

  <!-- Clipped liquid inside tank (emerald normally, boils crimson at 70% corruption!) -->
  <g clip-path="url(#${uid}_tank_clip)">
    <g class="part-tank-liquid">
      <path class="liquid-emerald" d="M56 106 Q90 96 120 106 T184 106 L184 170 L56 170 Z" fill="url(#${uid}_bio_green)"/>
      <path class="liquid-crimson" d="M56 100 Q90 88 120 100 T184 100 L184 170 L56 170 Z" fill="url(#${uid}_bio_red)"/>
    </g>
    <!-- Floating bio-specimen core & rising bubbles -->
    <g class="part-tank-bubbles">
      <circle cx="120" cy="126" r="15" fill="#d1fae5" stroke="#0a111a" stroke-width="4" class="part-specimen-core"/>
      <circle cx="94" cy="138" r="6" fill="#a7f3d0" opacity="0.85"/>
      <circle cx="146" cy="128" r="5" fill="#a7f3d0" opacity="0.85"/>
      <circle cx="108" cy="112" r="4" fill="#ecfdf5" opacity="0.9"/>
      <circle cx="136" cy="146" r="4" fill="#ecfdf5" opacity="0.8"/>
    </g>
  </g>

  <!-- Curved glass specular reflection -->
  <path d="M80 88 C80 76, 94 72, 104 72" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
  <path d="M80 102 L80 138" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.45"/>

  <!-- Top armored diving-bell cap -->
  <path d="M54 88 C58 46, 88 30, 120 30 C152 30, 182 46, 186 88 C156 96, 84 96, 54 88 Z"
        fill="url(#${uid}_cap)" stroke="#0a111a" stroke-width="6" stroke-linejoin="round"/>
  <path d="M78 52 Q120 38 162 52" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
  <!-- Medical cross emblem on cap -->
  <path d="M114 48 H126 V58 H136 V70 H126 V80 H114 V70 H104 V58 H114 Z"
        fill="#f43f5e" stroke="#0a111a" stroke-width="3.5" stroke-linejoin="round"/>

  <!-- Lower armored collar ring -->
  <rect x="62" y="148" width="116" height="24" rx="12" fill="url(#${uid}_cap)" stroke="#0a111a" stroke-width="5.5"/>
  <circle cx="84" cy="160" r="4" fill="#fbbf24" stroke="#0a111a" stroke-width="2"/>
  <circle cx="120" cy="160" r="5" fill="#34d399" stroke="#0a111a" stroke-width="2.5" class="part-vial-fluid"/>
  <circle cx="156" cy="160" r="4" fill="#fbbf24" stroke="#0a111a" stroke-width="2"/>
</svg>`;
  }

  function buildAurisSvg(uid) {
    return `
<svg class="char-q-svg char-svg-auris" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="量子星盘核 · 奥瑞斯">
  <defs>
    <linearGradient id="${uid}_ring" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="50%" stop-color="#a855f7"/>
      <stop offset="100%" stop-color="#3b0764"/>
    </linearGradient>
    <radialGradient id="${uid}_core" cx="42%" cy="38%" r="60%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="40%" stop-color="#e879f9"/>
      <stop offset="80%" stop-color="#7e22ce"/>
      <stop offset="100%" stop-color="#1e1b4b"/>
    </radialGradient>
    <linearGradient id="${uid}_chassis" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#4c1d95"/>
      <stop offset="55%" stop-color="#2e1065"/>
      <stop offset="100%" stop-color="#0f0728"/>
    </linearGradient>
  </defs>

  <!-- Outer rotating astrolabe ring -->
  <g class="part-gyro-outer">
    <circle cx="120" cy="120" r="82" fill="none" stroke="#0a111a" stroke-width="14"/>
    <circle cx="120" cy="120" r="82" fill="none" stroke="url(#${uid}_ring)" stroke-width="6.5" stroke-dasharray="28 12"/>
    <circle cx="120" cy="38" r="6" fill="#fde047" stroke="#0a111a" stroke-width="3"/>
    <circle cx="120" cy="202" r="6" fill="#fde047" stroke="#0a111a" stroke-width="3"/>
    <circle cx="38" cy="120" r="6" fill="#c084fc" stroke="#0a111a" stroke-width="3"/>
    <circle cx="202" cy="120" r="6" fill="#c084fc" stroke="#0a111a" stroke-width="3"/>
  </g>

  <!-- Inner counter-rotating ring -->
  <g class="part-gyro-inner">
    <ellipse cx="120" cy="120" rx="64" ry="42" fill="none" stroke="#0a111a" stroke-width="9" transform="rotate(-24 120 120)"/>
    <ellipse cx="120" cy="120" rx="64" ry="42" fill="none" stroke="#facc15" stroke-width="3.5" transform="rotate(-24 120 120)"/>
  </g>

  <!-- Central chunky Q-style Astrolabe Core (homage to core.png) -->
  <circle cx="120" cy="120" r="52" fill="url(#${uid}_chassis)" stroke="#0a111a" stroke-width="6"/>
  <!-- 6 bolted industrial clamps around rim -->
  <rect x="112" y="62" width="16" height="16" rx="4" fill="#facc15" stroke="#0a111a" stroke-width="4"/>
  <rect x="112" y="162" width="16" height="16" rx="4" fill="#facc15" stroke="#0a111a" stroke-width="4"/>
  <rect x="62" y="112" width="16" height="16" rx="4" fill="#9333ea" stroke="#0a111a" stroke-width="4"/>
  <rect x="162" y="112" width="16" height="16" rx="4" fill="#9333ea" stroke="#0a111a" stroke-width="4"/>

  <!-- Faceted quantum prism gem -->
  <circle cx="120" cy="120" r="35" fill="url(#${uid}_core)" stroke="#0a111a" stroke-width="5"/>
  <polygon points="120,90 144,120 120,150 96,120" fill="#f5d0fe" fill-opacity="0.45" stroke="#ffffff" stroke-width="2.5"/>
  <circle cx="120" cy="120" r="11" fill="#ffffff" stroke="#a855f7" stroke-width="3"/>

  <!-- 3 Orbiting geometric polyhedral quantum dice -->
  <g class="part-orbit-dice">
    <!-- Die 1 (top-right, cyan) -->
    <g transform="translate(184, 58)">
      <polygon points="0,-16 15,-6 15,10 0,18 -15,10 -15,-6" fill="#38bdf8" stroke="#0a111a" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="0,-16 15,-6 0,2 -15,-6" fill="#bae6fd" opacity="0.7"/>
      <circle cx="0" cy="2" r="3.5" fill="#0a111a"/>
    </g>
    <!-- Die 2 (bottom-left, gold) -->
    <g transform="translate(56, 178)">
      <polygon points="0,-16 15,-6 15,10 0,18 -15,10 -15,-6" fill="#facc15" stroke="#0a111a" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="0,-16 15,-6 0,2 -15,-6" fill="#fef9c3" opacity="0.75"/>
      <circle cx="-4" cy="4" r="2.6" fill="#0a111a"/>
      <circle cx="4" cy="4" r="2.6" fill="#0a111a"/>
    </g>
    <!-- Die 3 (top-left, violet) -->
    <g transform="translate(54, 62)">
      <polygon points="0,-16 15,-6 15,10 0,18 -15,10 -15,-6" fill="#c084fc" stroke="#0a111a" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="0,-16 15,-6 0,2 -15,-6" fill="#f3e8ff" opacity="0.7"/>
      <circle cx="0" cy="0" r="2.5" fill="#0a111a"/>
      <circle cx="-5" cy="7" r="2.2" fill="#0a111a"/>
      <circle cx="5" cy="7" r="2.2" fill="#0a111a"/>
    </g>
  </g>
</svg>`;
  }

  let uidCounter = 0;
  function getCharacterRigSvg(charId, prefix = 'q') {
    const uid = `${prefix}_${charId || 'noah'}_${++uidCounter}`;
    switch (charId) {
      case 'hephaestus': return buildHephaestusSvg(uid);
      case 'selene': return buildSeleneSvg(uid);
      case 'auris': return buildAurisSvg(uid);
      case 'noah':
      default:
        return buildNoahSvg(uid);
    }
  }

  globalThis.AbyssCharSvg = { getCharacterRigSvg };
  if (typeof module !== 'undefined') module.exports = { getCharacterRigSvg };
})();
