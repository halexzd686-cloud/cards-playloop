import * as THREE from '../vendor/three.module.js';

const TAU = 2 * Math.PI;
const COLORS = {
  teal: new THREE.Color('#2ee6c9'),
  abyss: new THREE.Color('#135b6e'),
  radar: new THREE.Color('#3fe0c4'),
  plankton: new THREE.Color('#8cfff0'),
  white: new THREE.Color('#e8fffb'),
  amber: new THREE.Color('#ff7a3d'),
  red: new THREE.Color('#ff5a3c'),
  gold: new THREE.Color('#ffd166'),
};

const planeVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ringShader = /* glsl */ `
  float ring(float distancePx, float radius, float halfWidth) {
    float edge = abs(distancePx - radius);
    float aa = max(fwidth(distancePx), 0.65);
    return 1.0 - smoothstep(halfWidth, halfWidth + aa, edge);
  }
`;

function glowMaterial(uniforms, vertexShader, fragmentShader) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

function addPlane(scene, geometry, z, uniforms, fragmentShader) {
  const mesh = new THREE.Mesh(geometry, glowMaterial(uniforms, planeVertex, fragmentShader));
  mesh.position.z = z;
  scene.add(mesh);
  return mesh;
}

function buildWater(scene, quad, time) {
  return addPlane(scene, quad, -120, {
    uTime: time,
    uPressure: { value: 0 },
    uTeal: { value: COLORS.teal },
    uAbyss: { value: COLORS.abyss },
    uAmber: { value: COLORS.amber },
  }, /* glsl */ `
    uniform float uTime, uPressure;
    uniform vec3 uTeal, uAbyss, uAmber;
    varying vec2 vUv;

    float shaft(float diagonal, float center, float width) {
      float offset = (diagonal - center) / width;
      return exp(-offset * offset);
    }

    void main() {
      float sway = uTime * 0.25;
      float diagonal = vUv.x * 1.15 + vUv.y * 0.45;
      float rays = shaft(diagonal, 0.42 + sin(sway) * 0.036, 0.055)
                 + shaft(diagonal, 0.66 + sin(sway + 1.8) * 0.042, 0.085) * 0.78
                 + shaft(diagonal, 0.91 + sin(sway + 3.4) * 0.033, 0.105) * 0.55;
      float caustic = 0.5 + 0.5 * sin(diagonal * 13.0 + sin(vUv.y * 4.0 + sway));
      float depth = smoothstep(0.18, 0.72, length(vUv - 0.5));
      vec3 color = mix(uAbyss, uTeal, (0.23 + rays * 0.64) * (1.0 - 0.66 * depth));
      color = mix(color, uAmber, uPressure);
      float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) *
                       smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
      float alpha = (0.022 + rays * (0.067 + 0.021 * caustic)) *
                    (0.45 + 0.55 * vUv.y) * (1.0 - 0.43 * depth) * edgeFade;
      gl_FragColor = vec4(color, min(alpha, 0.11));
      #include <colorspace_fragment>
    }
  `);
}

function buildRadar(scene, quad, time, coreRadius, slotRadius) {
  const radius = slotRadius * 1.65;
  const radar = addPlane(scene, quad, -80, {
    uTime: time,
    uCore: { value: coreRadius },
    uSlot: { value: slotRadius },
    uRadius: { value: radius },
    uDanger: { value: 0 },
    uRadar: { value: COLORS.radar },
    uAmber: { value: COLORS.amber },
  }, /* glsl */ `
    uniform float uTime, uCore, uSlot, uRadius, uDanger;
    uniform vec3 uRadar, uAmber;
    varying vec2 vUv;
    ${ringShader}

    void main() {
      const float TAU = 6.28318530718;
      vec2 p = (vUv - 0.5) * (2.0 * uRadius);
      float r = length(p);
      float angle = atan(p.y, p.x + 0.00001);
      float core = ring(r, uCore, 0.45);
      float slots = ring(r, uSlot, 0.5);
      float outer = ring(r, uSlot * 1.55, 0.65);
      float tickAngle = abs(sin(angle * 6.0));
      float ticks = (1.0 - smoothstep(0.035, 0.065, tickAngle)) *
                    smoothstep(uSlot * 1.57, uSlot * 1.58, r) *
                    (1.0 - smoothstep(uSlot * 1.63, uRadius, r));
      float sweepHead = 0.25 * TAU - uTime * TAU / 3.0;
      float arc = mod(angle - sweepHead, TAU);
      float sweep = smoothstep(0.0, 0.012, arc) *
                    (1.0 - smoothstep(0.012, TAU * 80.0 / 360.0, arc)) *
                    smoothstep(1.0, uCore, r) *
                    (1.0 - smoothstep(uSlot * 1.53, uRadius, r));
      float warning = uDanger * (0.68 + 0.26 * sin(uTime * 3.2));
      vec3 color = mix(uRadar, uAmber, outer * warning);
      float alpha = max(max(core, slots), outer) * 0.26;
      alpha = max(alpha, max(ticks * 0.15, sweep * 0.22));
      gl_FragColor = vec4(color, alpha);
      #include <colorspace_fragment>
    }
  `);
  radar.scale.set(2 * radius, 2 * radius, 1);
  return radar;
}

function buildDrifters(scene, time, arenaSize, dpr, bubbles) {
  const count = bubbles ? 18 : 45;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

  const uniforms = {
    uTime: time,
    uArena: arenaSize,
    uDpr: { value: dpr },
    uBubble: { value: bubbles },
    uTextured: { value: false },
    uTexture: { value: null },
    uTeal: { value: COLORS.teal },
    uPlankton: { value: COLORS.plankton },
  };
  const material = glowMaterial(uniforms, /* glsl */ `
    uniform float uTime, uDpr;
    uniform vec2 uArena;
    uniform bool uBubble;
    attribute vec4 aSeed;
    varying float vAlpha, vHue;

    void main() {
      vec2 p = (aSeed.xy - 0.5) * uArena;
      float phase = aSeed.w * 6.2831853;
      float wave = 0.5 + 0.5 * sin(uTime * (0.7 + aSeed.z * 0.6) + phase);
      if (uBubble) {
        float travel = fract(aSeed.y + uTime * mix(12.0, 25.0, aSeed.z) / (uArena.y + 32.0));
        p.y = (travel - 0.5) * (uArena.y + 32.0);
        p.x += sin(uTime * 0.8 + phase) * 8.0;
        vAlpha = mix(0.25, 0.48, wave);
        gl_PointSize = mix(10.0, 18.0, aSeed.w) * uDpr;
      } else {
        p += vec2(sin(uTime * 0.32 + phase) * 8.0, cos(uTime * 0.28 + phase) * 7.0);
        vAlpha = mix(0.18, 0.42, wave);
        gl_PointSize = mix(2.5, 5.5, aSeed.z) * uDpr;
      }
      vHue = aSeed.z;
      float depth = uBubble ? mix(0.0, 10.0, aSeed.w) : mix(0.0, 30.0, aSeed.w);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, depth, 1.0);
    }
  `, /* glsl */ `
    uniform bool uBubble, uTextured;
    uniform sampler2D uTexture;
    uniform vec3 uTeal, uPlankton;
    varying float vAlpha, vHue;

    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      if (uBubble && uTextured) {
        vec4 bubble = texture2D(uTexture, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y));
        gl_FragColor = vec4(bubble.rgb, bubble.a * vAlpha);
      } else if (uBubble) {
        float rimOffset = (r - 0.76) / 0.14;
        float rim = exp(-rimOffset * rimOffset);
        float glint = max(0.3, 1.0 - distance(gl_PointCoord, vec2(0.24, 0.26)));
        gl_FragColor = vec4(uPlankton, vAlpha * rim * glint);
      } else {
        float glow = exp(-r * r * 4.0) * (1.0 - smoothstep(0.7, 1.0, r));
        gl_FragColor = vec4(mix(uTeal, uPlankton, vHue), glow * vAlpha);
      }
      #include <colorspace_fragment>
    }
  `);
  const points = new THREE.Points(geometry, material);
  points.position.z = bubbles ? 0 : -40;
  points.frustumCulled = false;
  scene.add(points);

  if (bubbles) {
    const texture = new THREE.TextureLoader().load(
      new URL('../art/sprite/bubble.png', import.meta.url).href,
      () => { uniforms.uTextured.value = true; },
      undefined,
      () => { uniforms.uTextured.value = false; },
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    uniforms.uTexture.value = texture;
  }
  return points;
}

function buildReactor(scene, quad, time, coreRadius) {
  const size = coreRadius * 3.4;
  const reactor = addPlane(scene, quad, -15, {
    uTime: time,
    uHealth: { value: 1 },
    uHit: { value: 1 },
    uSize: { value: size },
    uCore: { value: coreRadius },
    uTeal: { value: COLORS.teal },
    uRed: { value: COLORS.red },
  }, /* glsl */ `
    uniform float uTime, uHealth, uHit, uSize, uCore;
    uniform vec3 uTeal, uRed;
    varying vec2 vUv;
    ${ringShader}

    void main() {
      vec2 p = (vUv - 0.5) * uSize;
      float r = length(p);
      float angle = atan(p.y, p.x + 0.00001);
      float pulse = 0.5 + 0.5 * sin(uTime * 2.4);
      float flow = sin(angle * 5.0 + r * 0.24 - uTime * 2.2) *
                   sin(angle * 3.0 - r * 0.16 - uTime * 1.7);
      float rimOffset = (r - uCore * (1.01 + pulse * 0.08) + flow * 2.5) / 9.0;
      float rim = exp(-rimOffset * rimOffset);
      float halo = rim * (0.22 + 0.12 * pulse + 0.07 * flow) *
                   (1.0 - smoothstep(uCore * 1.3, uSize * 0.5, r));
      float flashRadius = uCore * mix(0.72, 1.59, uHit);
      float flash = ring(r, flashRadius, 0.9) * 0.88 * (1.0 - uHit);
      vec3 color = mix(uRed, uTeal, clamp(uHealth, 0.0, 1.0));
      gl_FragColor = vec4(mix(color, uRed, flash), max(halo, flash));
      #include <colorspace_fragment>
    }
  `);
  reactor.scale.set(size, size, 1);
  return reactor;
}

function buildBeams(scene, quad, time, count) {
  const beamMaterial = glowMaterial({
    uTime: time,
    uWhite: { value: COLORS.white },
    uTeal: { value: COLORS.teal },
  }, planeVertex, /* glsl */ `
    uniform float uTime;
    uniform vec3 uWhite, uTeal;
    varying vec2 vUv;

    void main() {
      float edge = abs(vUv.y - 0.5) * 2.0;
      float core = 1.0 - smoothstep(0.05, 0.23, edge);
      float glow = exp(-edge * edge * 5.2) * (1.0 - smoothstep(0.72, 1.0, edge));
      float pulse = pow(0.5 + 0.5 * cos((vUv.x * 4.0 - uTime * 18.0) * 6.2831853), 6.0);
      float alpha = glow * (0.25 + 0.36 * pulse) + core * 0.36;
      gl_FragColor = vec4(mix(uTeal, uWhite, core), alpha);
      #include <colorspace_fragment>
    }
  `);
  const muzzleMaterial = glowMaterial({
    uTime: time,
    uWhite: { value: COLORS.white },
    uTeal: { value: COLORS.teal },
  }, planeVertex, /* glsl */ `
    uniform float uTime;
    uniform vec3 uWhite, uTeal;
    varying vec2 vUv;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      float flash = exp(-r * r * 5.5) * (1.0 - smoothstep(0.7, 1.0, r));
      float flicker = 0.75 + 0.25 * sin(uTime * 85.0);
      gl_FragColor = vec4(mix(uWhite, uTeal, smoothstep(0.05, 0.6, r)), flash * flicker);
      #include <colorspace_fragment>
    }
  `);
  return Array.from({ length: count }, () => {
    const beam = new THREE.Mesh(quad, beamMaterial);
    const muzzle = new THREE.Mesh(quad, muzzleMaterial);
    beam.position.z = 25;
    muzzle.position.z = 30;
    muzzle.scale.set(24, 16, 1);
    beam.visible = muzzle.visible = false;
    scene.add(beam, muzzle);
    return { beam, muzzle };
  });
}

function updateBeams(pool, beams) {
  for (let i = 0; i < pool.length; i++) {
    const { beam, muzzle } = pool[i];
    const shot = beams[i];
    beam.visible = muzzle.visible = Boolean(shot?.active);
    if (!shot?.active) continue;
    const { sx, sy, tx, ty } = shot;
    const angle = Math.atan2(sy - ty, tx - sx);
    beam.position.set((sx + tx) / 2, -(sy + ty) / 2, 25);
    beam.rotation.z = angle;
    beam.scale.set(Math.hypot(tx - sx, ty - sy), 12, 1);
    muzzle.position.set(sx, -sy, 30);
    muzzle.rotation.z = angle;
  }
}

const BURST_STYLE = {
  small: { color: COLORS.teal, hit: 8, kill: 16 },
  eel: { color: COLORS.plankton, hit: 8, kill: 18 },
  medium: { color: COLORS.amber, hit: 10, kill: 22 },
  splitter: { color: new THREE.Color('#ff7ae5'), hit: 10, kill: 24 },
  aegis: { color: new THREE.Color('#6ce8ff'), hit: 10, kill: 24 },
  frostbite: { color: new THREE.Color('#b8f7ff'), hit: 9, kill: 22 },
  jammer: { color: new THREE.Color('#d48cff'), hit: 10, kill: 24 },
  bulwark: { color: new THREE.Color('#ffba66'), hit: 11, kill: 26 },
  giant: { color: COLORS.red, hit: 12, kill: 36 },
};

function buildBursts(scene, time, dpr) {
  const capacity = 160;
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['aVelocity', 2], ['aTiming', 3], ['aSpark', 3]]) {
    const attribute = new THREE.BufferAttribute(new Float32Array(capacity * size), size);
    geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
  }
  const { position, aVelocity, aTiming, aSpark } = geometry.attributes;
  const material = glowMaterial({ uTime: time, uDpr: { value: dpr } }, /* glsl */ `
    uniform float uTime, uDpr;
    attribute vec2 aVelocity;
    attribute vec3 aTiming, aSpark;
    varying float vLife;
    varying vec3 vSpark;

    void main() {
      float age = uTime - aTiming.x;
      vLife = 0.0;
      vSpark = aSpark;
      if (age < 0.0 || age >= aTiming.y) {
        gl_PointSize = 1.0;
        gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
        return;
      }
      vLife = 1.0 - age / aTiming.y;
      vec2 p = position.xy + aVelocity * age;
      p.y -= 36.0 * age * age;
      gl_PointSize = aTiming.z * mix(0.35, 1.0, vLife) * uDpr;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, position.z, 1.0);
    }
  `, /* glsl */ `
    varying float vLife;
    varying vec3 vSpark;

    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float glow = exp(-r * r * 3.4) * (1.0 - smoothstep(0.65, 1.0, r));
      gl_FragColor = vec4(vSpark, glow * pow(vLife, 1.35));
      #include <colorspace_fragment>
    }
  `);
  const points = new THREE.Points(geometry, material);
  points.position.z = 45;
  points.frustumCulled = false;
  scene.add(points);

  let cursor = 0;
  function spawnBurst(x, y, kind, isKill) {
    const style = BURST_STYLE[kind] || BURST_STYLE.small;
    const count = isKill ? style.kill : style.hit;
    const now = performance.now() / 1000;
    for (let i = 0; i < count; i++) {
      const angle = TAU * (i + Math.random()) / count;
      const speed = (28 + Math.random() * 64) * (isKill ? 1.5 : 1);
      const life = (0.22 + Math.random() * 0.28) * (isKill ? 1.5 : 1);
      const size = (3 + Math.random() * 5) * (kind === 'giant' ? 1.3 : 1);
      const color = kind === 'giant' && i % 3 === 0 ? COLORS.gold : style.color;
      position.setXYZ(cursor, x, -y, 0);
      aVelocity.setXY(cursor, Math.cos(angle) * speed, Math.sin(angle) * speed);
      aTiming.setXYZ(cursor, now, life, size);
      aSpark.setXYZ(cursor, color.r, color.g, color.b);
      cursor = (cursor + 1) % capacity;
    }
    position.needsUpdate = aVelocity.needsUpdate = aTiming.needsUpdate = aSpark.needsUpdate = true;
  }
  return spawnBurst;
}

function buildSonarPulse(scene, quad, coreRadius) {
  const sonar = addPlane(scene, quad, 35, {
    uAge: { value: 1 },
    uSize: { value: 1 },
    uReach: { value: coreRadius },
    uCore: { value: coreRadius },
    uTeal: { value: COLORS.teal },
  }, /* glsl */ `
    uniform float uAge, uSize, uReach, uCore;
    uniform vec3 uTeal;
    varying vec2 vUv;
    ${ringShader}

    void main() {
      float r = length(vUv - 0.5) * uSize;
      float front = mix(uCore, uReach, uAge);
      float lead = ring(r, front, 1.0);
      float trail = exp(-abs(front - r - 4.0) / 7.0) * (1.0 - smoothstep(front - 1.0, front, r));
      float fade = 1.0 - smoothstep(0.12, 1.0, uAge);
      gl_FragColor = vec4(uTeal, fade * max(0.61 * lead, 0.23 * trail));
      #include <colorspace_fragment>
    }
  `);
  sonar.visible = false;
  return sonar;
}

function buildReplayBlip(scene, quad, time) {
  const blip = addPlane(scene, quad, 48, {
    uTime: time,
    uAmber: { value: COLORS.amber },
  }, /* glsl */ `
    uniform float uTime;
    uniform vec3 uAmber;
    varying vec2 vUv;
    ${ringShader}

    void main() {
      float r = length(vUv - 0.5) * 92.0;
      float wave = fract(uTime / 1.2);
      float ping = exp(-r * r / 16.0) * mix(0.9, 0.42, wave);
      float ripple = ring(r, mix(4.0, 41.0, wave), 0.65) * (1.0 - wave) * 0.63;
      gl_FragColor = vec4(uAmber, max(ping, ripple));
      #include <colorspace_fragment>
    }
  `);
  blip.scale.set(92, 92, 1);
  blip.visible = false;
  return blip;
}

function createStage(canvas, { coreRadius, slotRadius, slotCount }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, alpha: true, antialias: true, powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const arenaSize = { value: new THREE.Vector2() };
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -500, 500);
  camera.position.set(0, 0, 200);
  camera.lookAt(0, 0, 0);
  const time = { value: 0 };
  const quad = new THREE.PlaneGeometry(1, 1);
  const water = buildWater(scene, quad, time);
  const radar = buildRadar(scene, quad, time, coreRadius, slotRadius);
  buildDrifters(scene, time, arenaSize, dpr, false);
  const bubbles = buildDrifters(scene, time, arenaSize, dpr, true);
  const reactor = buildReactor(scene, quad, time, coreRadius);
  const beams = buildBeams(scene, quad, time, slotCount);
  const spawnBurst = buildBursts(scene, time, dpr);
  const sonar = buildSonarPulse(scene, quad, coreRadius);
  const blip = buildReplayBlip(scene, quad, time);
  let lastCoreHit = -Infinity;
  let lastSonarPulse = -Infinity;

  function resize(width, height) {
    if (width <= 0 || height <= 0 || (width === arenaSize.value.x && height === arenaSize.value.y)) return;
    arenaSize.value.set(width, height);
    renderer.setSize(width, height, false);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    water.scale.set(width, height, 1);
    const sonarSize = Math.max(width, height) * 1.4;
    sonar.scale.set(sonarSize, sonarSize, 1);
    sonar.material.uniforms.uSize.value = sonarSize;
    sonar.material.uniforms.uReach.value = Math.hypot(width, height) / 2;
  }

  function update(state) {
    if (state.reducedMotion) return;
    time.value = state.now / 1000;
    const pressure = Math.max(state.replayProgress, THREE.MathUtils.clamp(1 - state.hpRatio / 0.45, 0, 1));
    water.material.uniforms.uPressure.value = pressure * 0.16;
    radar.material.uniforms.uDanger.value = THREE.MathUtils.clamp(state.dangerLevel, 0, 1);
    reactor.material.uniforms.uHealth.value = state.hpRatio;
    reactor.material.uniforms.uHit.value = THREE.MathUtils.clamp((state.now - lastCoreHit) / 260, 0, 1);
    const sonarAge = Math.max(0, (state.now - lastSonarPulse) / 3000);
    sonar.visible = sonarAge < 1;
    sonar.material.uniforms.uAge.value = Math.min(1, sonarAge);
    blip.visible = Boolean(state.phase === 'replay' && state.replayProgress >= 0.55 && state.replayBlip);
    if (blip.visible) blip.position.set(state.replayBlip.x, -state.replayBlip.y, 48);
    updateBeams(beams, state.beams);
    renderer.render(scene, camera);
  }

  function dispose() {
    const materials = new Set();
    const geometries = new Set();
    scene.traverse((element) => {
      if (element.material) materials.add(element.material);
      if (element.geometry) geometries.add(element.geometry);
    });
    for (const material of materials) material.dispose();
    for (const geometry of geometries) geometry.dispose();
    bubbles.material.uniforms.uTexture.value.dispose();
    renderer.dispose();
  }

  return {
    resize,
    update,
    triggerCoreHit() { lastCoreHit = performance.now(); },
    triggerSonarPulse() { lastSonarPulse = performance.now(); },
    spawnBurst,
    dispose,
  };
}

window.PlayloopThreeStage = { createStage };
window.dispatchEvent(new Event('playloop-three-ready'));
