import * as THREE from '../vendor/three.module.js';

const sheetVertexShader = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform float uWidth;
  uniform float uHeight;
  uniform float uRadius;
  uniform float uHorizontal;
  varying vec2 vUv;
  varying float vCurlShade;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float shade = 1.0;

    if (uHorizontal > 0.5) {
      // Left -> Right horizontal captain's nautical scroll unroll
      float leftX = -uWidth * 0.5;
      float unrollDist = max(0.02, uProgress) * uWidth;
      float splitX = leftX + unrollDist;

      if (pos.x > splitX) {
        float arc = pos.x - splitX;
        float theta = min(arc / uRadius, 6.2831853);
        float spiralR = uRadius + (arc / 6.2831853) * 0.015;
        pos.x = splitX + sin(theta) * spiralR;
        pos.z += spiralR - cos(theta) * spiralR;
        shade = 0.58 + 0.42 * cos(theta * 0.5);
      } else {
        float wave = sin(pos.x * 1.9 + uTime * 1.4) * cos(pos.y * 2.1 - uTime * 1.1);
        pos.z += wave * 0.016 * uProgress;
      }
    } else {
      // Top -> Bottom vertical holographic scroll unroll
      float topY = uHeight * 0.5;
      float unrollDist = max(0.02, uProgress) * uHeight;
      float splitY = topY - unrollDist;

      if (pos.y < splitY) {
        float arc = splitY - pos.y;
        float theta = min(arc / uRadius, 6.2831853);
        float spiralR = uRadius + (arc / 6.2831853) * 0.015;
        pos.y = splitY - sin(theta) * spiralR;
        pos.z += spiralR - cos(theta) * spiralR;
        shade = 0.58 + 0.42 * cos(theta * 0.5);
      } else {
        // Gentle abyssal holographic float ripple
        float wave = sin(pos.x * 2.2 + uTime * 1.4) * cos(pos.y * 1.8 - uTime * 1.1);
        pos.z += wave * 0.018 * uProgress;
      }
    }

    vCurlShade = shade;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const sheetFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  varying vec2 vUv;
  varying float vCurlShade;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    // Deep-sea tactical glass gradient matching ABYSS-07 palette
    vec3 topCol = vec3(0.024, 0.115, 0.175);
    vec3 botCol = vec3(0.016, 0.068, 0.120);
    vec3 col = mix(botCol, topCol, vUv.y);

    // Procedural bathymetric contour isolines
    float n = noise(vUv * vec2(4.2, 5.5) + vec2(0.0, uTime * 0.03))
            + 0.45 * noise(vUv * vec2(9.0, 11.0) - vec2(uTime * 0.02, 0.0));
    float contour = abs(fract(n * 5.0) - 0.5);
    float contourLine = 1.0 - smoothstep(0.0, 0.045, contour);
    col += vec3(0.14, 0.72, 0.66) * contourLine * 0.16;

    // Fine sonar latitude/longitude grid
    float gx = 1.0 - smoothstep(0.0, 0.014, abs(fract(vUv.x * 10.0) - 0.5));
    float gy = 1.0 - smoothstep(0.0, 0.012, abs(fract(vUv.y * 12.0) - 0.5));
    col += vec3(0.20, 0.85, 0.76) * max(gx, gy) * 0.08;

    // Slow downward sonar scanline shimmer
    float scanY = fract(1.0 - uTime * 0.16);
    float scanBand = exp(-abs(vUv.y - scanY) * 26.0);
    col += vec3(0.25, 0.90, 0.78) * scanBand * 0.14 * uProgress;

    // Illuminated cyan/gold double border on scroll edges
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float outerFrame = 1.0 - smoothstep(0.008, 0.020, min(edgeX, edgeY));
    float innerFrame = 1.0 - smoothstep(0.003, 0.008, abs(min(edgeX, edgeY) - 0.028));
    col += vec3(0.25, 0.88, 0.77) * outerFrame * 0.52;
    col += vec3(1.0, 0.82, 0.40) * innerFrame * 0.28;

    // Soft vignette + 3D curl shading
    float vig = smoothstep(0.95, 0.25, length((vUv - 0.5) * vec2(1.15, 1.05)));
    col *= (0.76 + 0.24 * vig) * vCurlShade;

    gl_FragColor = vec4(col, 0.94);
  }
`;

function createMapScrollStage(canvas, { onPose } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0, 9.2);

  const root = new THREE.Group();
  scene.add(root);

  // Subtle rim + ambient lights for titanium rollers
  scene.add(new THREE.AmbientLight('#7aece0', 0.9));
  const keyLight = new THREE.DirectionalLight('#ffffff', 1.4);
  keyLight.position.set(2.5, 4, 5);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight('#3fe0c4', 2.2, 14);
  rimLight.position.set(-3, -2, 3.5);
  scene.add(rimLight);
  const goldLight = new THREE.PointLight('#ffd166', 1.4, 12);
  goldLight.position.set(3, 2.5, 3);
  scene.add(goldLight);

  const ROLLER_R = 0.13;
  let isHorizontal = false;
  let sheetW = 4.05;
  let sheetH = 5.45;
  let lastW = 0;
  let lastH = 0;

  const uniforms = {
    uProgress: { value: 0.02 },
    uTime: { value: 0 },
    uWidth: { value: sheetW },
    uHeight: { value: sheetH },
    uRadius: { value: ROLLER_R },
    uHorizontal: { value: 0.0 },
  };

  let sheetGeo = new THREE.PlaneGeometry(sheetW, sheetH, 16, 72);
  const sheetMat = new THREE.ShaderMaterial({
    vertexShader: sheetVertexShader,
    fragmentShader: sheetFragmentShader,
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const sheetMesh = new THREE.Mesh(sheetGeo, sheetMat);
  root.add(sheetMesh);

  function buildRoller(length, vertical) {
    const g = new THREE.Group();
    const barGeo = new THREE.CylinderGeometry(ROLLER_R * 0.86, ROLLER_R * 0.86, length + 0.36, 24);
    if (!vertical) barGeo.rotateZ(Math.PI / 2);
    const barMat = new THREE.MeshStandardMaterial({
      color: '#163547', metalness: 0.78, roughness: 0.28,
    });
    g.add(new THREE.Mesh(barGeo, barMat));

    const capGeo = new THREE.CylinderGeometry(ROLLER_R * 1.15, ROLLER_R * 1.15, 0.2, 20);
    if (!vertical) capGeo.rotateZ(Math.PI / 2);
    const capMat = new THREE.MeshStandardMaterial({
      color: '#d4a64a', metalness: 0.82, roughness: 0.24, emissive: '#3d2806',
    });
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(capGeo, capMat);
      if (vertical) cap.position.y = side * (length * 0.5 + 0.22);
      else cap.position.x = side * (length * 0.5 + 0.22);
      g.add(cap);

      const ringGeo = new THREE.TorusGeometry(ROLLER_R * 1.05, 0.022, 10, 24);
      if (vertical) ringGeo.rotateX(Math.PI / 2);
      else ringGeo.rotateY(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#3fe0c4' });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      if (vertical) ring.position.y = side * (length * 0.5 + 0.07);
      else ring.position.x = side * (length * 0.5 + 0.07);
      g.add(ring);
    }
    return g;
  }

  function disposeGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    root.remove(group);
  }

  let fixedRoller = null;
  let movingRoller = null;

  // Subtle holographic compass rose floating in corner
  const compass = new THREE.Group();
  const cRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.35, 36),
    new THREE.MeshBasicMaterial({ color: '#3fe0c4', transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
  );
  compass.add(cRing);
  const cInner = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.195, 24),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
  );
  compass.add(cInner);
  root.add(compass);

  function rebuildScrollGeometry(horizontal) {
    isHorizontal = Boolean(horizontal);
    sheetW = isHorizontal ? 9.40 : 4.05;
    sheetH = isHorizontal ? 3.50 : 5.45;
    uniforms.uWidth.value = sheetW;
    uniforms.uHeight.value = sheetH;
    uniforms.uHorizontal.value = isHorizontal ? 1.0 : 0.0;

    sheetGeo.dispose();
    sheetGeo = isHorizontal
      ? new THREE.PlaneGeometry(sheetW, sheetH, 72, 16)
      : new THREE.PlaneGeometry(sheetW, sheetH, 16, 72);
    sheetMesh.geometry = sheetGeo;

    disposeGroup(fixedRoller);
    disposeGroup(movingRoller);
    const rollerLen = isHorizontal ? sheetH : sheetW;
    fixedRoller = buildRoller(rollerLen, isHorizontal);
    movingRoller = buildRoller(rollerLen, isHorizontal);
    if (isHorizontal) {
      fixedRoller.position.set(-sheetW * 0.5 - 0.02, 0, ROLLER_R * 0.35);
      movingRoller.position.set(-sheetW * 0.5, 0, ROLLER_R);
      compass.position.set(sheetW * 0.41, sheetH * 0.34, 0.06);
    } else {
      fixedRoller.position.set(0, sheetH * 0.5 + 0.02, ROLLER_R * 0.35);
      movingRoller.position.set(0, sheetH * 0.5, ROLLER_R);
      compass.position.set(sheetW * 0.36, sheetH * 0.34, 0.06);
    }
    root.add(fixedRoller);
    root.add(movingRoller);
  }

  rebuildScrollGeometry(false);

  // Bioluminescent drifting deep-sea motes
  const moteCount = 38;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 6.2;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
    motePos[i * 3 + 2] = 0.2 + Math.random() * 1.4;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#8cfff0', size: 0.055, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  let rafId = 0;
  let active = false;
  let startTime = 0;
  let pointerX = 0;
  let pointerY = 0;

  function setOrientation(horizontal) {
    const next = Boolean(horizontal);
    if (next !== isHorizontal) {
      rebuildScrollGeometry(next);
      if (lastW && lastH) resize(lastW, lastH);
    }
  }

  function resize(w, h) {
    if (!w || !h) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Dynamically fit full scroll + roller end-caps + tilt margin inside frustum (zero corner clipping!)
    const halfW = sheetW * 0.5 + (isHorizontal ? 0.34 : 0.48);
    const halfH = sheetH * 0.5 + (isHorizontal ? 0.44 : 0.36);
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const tanHalf = Math.tan(vFov / 2);
    const distH = halfH / tanHalf;
    const distW = halfW / (tanHalf * Math.max(0.5, camera.aspect));
    camera.position.z = Math.max(distH, distW) * 1.04;
    camera.updateProjectionMatrix();

    // Compute exact projected pixel dimensions of the scroll sheet so DOM overlay locks inside it
    const visibleH = 2 * tanHalf * camera.position.z;
    const visibleW = visibleH * camera.aspect;
    const sheetPxW = (sheetW / visibleW) * w;
    const sheetPxH = (sheetH / visibleH) * h;
    onPose?.({
      rotXDeg: -(root.rotation.x * 180) / Math.PI,
      rotYDeg: (root.rotation.y * 180) / Math.PI,
      sheetPxW,
      sheetPxH,
    });
  }

  function setPointer(nx, ny) {
    pointerX = Math.max(-1, Math.min(1, nx));
    pointerY = Math.max(-1, Math.min(1, ny));
  }

  function easeOutCubic(t) {
    return 1 - (1 - t) ** 3;
  }

  let lastDrawAt = 0;
  function renderFrame(now) {
    if (!active) return;
    rafId = requestAnimationFrame(renderFrame);
    const elapsed = (now - startTime) / 1000;
    // Keep 60fps during the 0.7s unroll, then throttle gently to ~30fps to stay cool & silky
    if (elapsed > 0.78 && now - lastDrawAt < 33) return;
    lastDrawAt = now;
    const rawP = Math.min(1, elapsed / 0.68);
    const p = easeOutCubic(rawP);

    uniforms.uTime.value = elapsed;
    uniforms.uProgress.value = Math.max(0.02, p);

    if (isHorizontal) {
      const leftX = -sheetW * 0.5;
      const splitX = leftX + Math.max(0.02, p) * sheetW;
      movingRoller.position.set(splitX, 0, ROLLER_R);
      movingRoller.rotation.set(0, (p * sheetW) / ROLLER_R, 0);
    } else {
      const topY = sheetH * 0.5;
      const splitY = topY - Math.max(0.02, p) * sheetH;
      movingRoller.position.set(0, splitY, ROLLER_R);
      movingRoller.rotation.set(-(p * sheetH) / ROLLER_R, 0, 0);
    }

    compass.rotation.z = -elapsed * 0.25;
    compass.visible = p > 0.25;

    // Gentle holographic bridge-table parallax tilt (synced to DOM overlay!)
    const targetRotY = pointerX * 0.05;
    const targetRotX = -pointerY * 0.04;
    root.rotation.y += (targetRotY - root.rotation.y) * 0.09;
    root.rotation.x += (targetRotX - root.rotation.x) * 0.09;

    onPose?.({
      rotXDeg: -(root.rotation.x * 180) / Math.PI,
      rotYDeg: (root.rotation.y * 180) / Math.PI,
    });

    const attr = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      let y = attr.getY(i) + 0.004;
      if (y > 2.7) y = -2.7;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;

    renderer.render(scene, camera);
  }

  function startUnroll() {
    startTime = performance.now();
    uniforms.uProgress.value = 0.02;
    if (!active) {
      active = true;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function stop() {
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function dispose() {
    stop();
    disposeGroup(fixedRoller);
    disposeGroup(movingRoller);
    sheetGeo.dispose();
    sheetMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    renderer.dispose();
  }

  return { setOrientation, resize, setPointer, startUnroll, stop, dispose };
}

window.AbyssMapScroll3D = { createMapScrollStage };
window.dispatchEvent(new CustomEvent('abyss-map-scroll-ready'));
