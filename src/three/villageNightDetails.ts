import * as THREE from 'three';
import {
  VILLAGE_BUILDINGS,
  getStreamCenterZ,
  getVillageHeight,
  type BuildingFootprint,
} from '../game/villageData';
import {
  createVietnameseSignTexture,
  type SceneTextures,
} from './proceduralTextures';

export interface NightDetailsHandle {
  update: (params: {
    dt: number;
    elapsed: number;
    darkFactor: number;
    rainStrength: number;
    outageFactor: number;
  }) => void;
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface WetPuddleUniforms {
  uTime: { value: number };
  uRain: { value: number };
  uGlow: { value: number };
  uLampColor: { value: THREE.Color };
  uLightOffset: { value: THREE.Vector2 };
  uSeed: { value: number };
}

/**
 * Custom GLSL wet ground puddle shader:
 * - Organic irregular multi-lobe silhouette (zero hard circle edges)
 * - Deep blue-black sky reflection rim melting into wet earth
 * - Elongated warm amber/gold tungsten reflection streak shimmering across rain ripples
 */
function createWetPuddlePatch(
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  lampHex: number,
  lightOffX: number,
  lightOffZ: number,
  seed: number,
  uniformList: WetPuddleUniforms[]
): THREE.Mesh {
  const uniforms: WetPuddleUniforms = {
    uTime: { value: 0 },
    uRain: { value: 1.0 },
    uGlow: { value: 1.0 },
    uLampColor: { value: new THREE.Color(lampHex) },
    uLightOffset: { value: new THREE.Vector2(lightOffX, lightOffZ) },
    uSeed: { value: seed },
  };
  uniformList.push(uniforms);

  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRain;
      uniform float uGlow;
      uniform vec3 uLampColor;
      uniform vec2 uLightOffset;
      uniform float uSeed;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float ang = atan(p.y, p.x);
        float d = length(p);

        // Organic irregular puddle edge
        float edgeNoise =
          sin(ang * 3.0 + uSeed) * 0.14 +
          cos(ang * 5.0 - uSeed * 1.7) * 0.08 +
          sin(ang * 7.0 + uSeed * 0.6) * 0.04;
        float shape = smoothstep(0.92 + edgeNoise, 0.36 + edgeNoise, d);
        if (shape < 0.01) discard;

        // Animated raindrop ripple rings distorting reflection streaks
        vec2 r1 = p - vec2(sin(uSeed * 2.1) * 0.25, cos(uSeed * 1.4) * 0.2);
        vec2 r2 = p - vec2(-cos(uSeed * 1.8) * 0.28, sin(uSeed * 2.6) * 0.24);
        float w1 = sin(length(r1) * 26.0 - uTime * 5.4 + uSeed) * exp(-length(r1) * 2.6);
        float w2 = sin(length(r2) * 32.0 - uTime * 6.2 + uSeed * 3.0) * exp(-length(r2) * 2.9);
        float ripple = (w1 + w2) * 0.5 * clamp(uRain, 0.0, 1.4);

        // Deep blue-black water base with subtle cool overcast sky rim
        vec3 baseCol = mix(vec3(0.018, 0.032, 0.056), vec3(0.045, 0.075, 0.125), smoothstep(0.8, 0.15, d));

        // Stretched warm golden amber specular reflection pool + rain shimmer ribbons
        vec2 lp = p - uLightOffset;
        float stretch = lp.x * lp.x * 2.6 + lp.y * lp.y * 0.72;
        float broadGlow = exp(-stretch * 2.35);
        float coreSpec = exp(-(lp.x * lp.x * 6.8 + lp.y * lp.y * 1.85));
        float streakShimmer = 0.78 + 0.32 * sin(p.y * 28.0 + ripple * 5.5 + uTime * 2.4 + uSeed);
        float hotGlint = smoothstep(0.18, 0.85, ripple + 0.28) * coreSpec;

        vec3 amberCol = uLampColor * (broadGlow * 0.72 + coreSpec * 1.35 * streakShimmer + hotGlint * 0.85) * uGlow;

        // Subtle crisp white/blue concentric ring glints
        vec3 rippleGlint = vec3(0.55, 0.72, 0.92) * max(0.0, ripple) * 0.22 * clamp(uRain, 0.0, 1.0);

        vec3 col = baseCol + amberCol + rippleGlint;
        float alpha = clamp(shape * (0.72 + broadGlow * 0.22 * min(1.0, uGlow)), 0.0, 0.93);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.05, z);
  return m;
}

/**
 * Low-poly authentic Vietnamese dinner tray ("mâm cơm") on a low wooden porch table:
 * steaming rice pot, white rice bowls, chopsticks, soup bowl, fish plate, teacup & woven mat.
 */
function createDinnerTray(textures: SceneTextures): { group: THREE.Group; steamOrigin: THREE.Vector3 } {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.04,
    color: 0x6b4528,
    roughness: 0.56, // damp wood sheen under porch bulb
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.24,
  });
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xf8f3e6, roughness: 0.28, metalness: 0.08 });
  const riceMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.72 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0x7a3418, roughness: 0.45 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x3f7d24, roughness: 0.52 });
  const chopMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.75 });

  // Low wooden tray table ("bàn cơm thấp")
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.68), woodMat);
  top.position.y = 0.28;
  g.add(top);
  for (const lx of [-0.38, 0.38]) {
    for (const lz of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), woodMat);
      leg.position.set(lx, 0.14, lz);
      g.add(leg);
    }
  }

  // Round aluminum tray ("mâm nhôm")
  const trayRim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.032, 20), metalMat);
  trayRim.position.y = 0.32;
  g.add(trayRim);

  // Small rice pot ("nồi cơm") slightly off-center
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.092, 0.12, 12), metalMat);
  pot.position.set(-0.14, 0.39, -0.09);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.112, 0.032, 12), metalMat);
  lid.position.set(-0.14, 0.46, -0.09);
  g.add(pot, lid);

  // Soup bowl ("bát canh") with greens
  const soupBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.052, 0.06, 12), bowlMat);
  soupBowl.position.set(0.11, 0.36, -0.1);
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.072, 12), greenMat);
  soup.rotation.x = -Math.PI / 2;
  soup.position.set(0.11, 0.386, -0.1);
  g.add(soupBowl, soup);

  // Savory braised fish plate ("đĩa cá kho")
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.018, 12), bowlMat);
  plate.position.set(0.08, 0.345, 0.11);
  const fish = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.085, 4, 6), dishMat);
  fish.rotation.z = Math.PI / 2;
  fish.rotation.y = 0.35;
  fish.position.set(0.08, 0.368, 0.11);
  g.add(plate, fish);

  // Two rice bowls + chopsticks
  const bowlCoords: Array<[number, number]> = [[-0.13, 0.13], [-0.02, 0.21]];
  bowlCoords.forEach(([bx, bz], i) => {
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.034, 0.048, 10), bowlMat);
    bw.position.set(bx, 0.355, bz);
    const rc = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), riceMat);
    rc.position.set(bx, 0.37, bz);
    g.add(bw, rc);

    const ch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.17, 4), chopMat);
    ch1.rotation.z = Math.PI / 2;
    ch1.rotation.y = 0.3 + i * 0.2;
    ch1.position.set(bx + 0.03, 0.388, bz + 0.03);
    g.add(ch1);
  });

  // Ceramic teapot cup
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.045, 8), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.25 }));
  cup.position.set(0.24, 0.355, 0.02);
  g.add(cup);

  return { group: g, steamOrigin: new THREE.Vector3(-0.14, 0.48, -0.09) };
}

/**
 * Composite sitting tabby cat with ears, eyes catching lamplight, whiskers & animated tail.
 */
function createTabbyCat(): { group: THREE.Group; tailPivot: THREE.Group; headPivot: THREE.Group } {
  const g = new THREE.Group();
  const furMain = new THREE.MeshStandardMaterial({ color: 0xb97132, roughness: 0.78 });
  const furDark = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 });
  const furCream = new THREE.MeshStandardMaterial({ color: 0xe6d3b8, roughness: 0.82 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xd98a7c, roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: 0xa3e635,
    emissiveIntensity: 0.45,
    roughness: 0.15,
  });

  // Curled sitting haunches & chest
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), furMain);
  body.scale.set(0.92, 1.05, 1.25);
  body.position.set(0, 0.145, 0);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), furCream);
  chest.position.set(0, 0.17, 0.11);
  // Subtle tabby back stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.22), furDark);
  stripe.position.set(0, 0.27, -0.02);
  // Front paws tucked together
  for (const px of [-0.055, 0.055]) {
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.075, 4, 6), furCream);
    paw.rotation.x = Math.PI / 2;
    paw.position.set(px, 0.032, 0.17);
    g.add(paw);
  }
  g.add(body, chest, stripe);

  // Articulated head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.31, 0.12);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), furMain);
  head.scale.set(1.06, 0.94, 0.98);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), furCream);
  muzzle.position.set(0, -0.02, 0.078);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), noseMat);
  nose.position.set(0, -0.008, 0.118);
  headPivot.add(head, muzzle, nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 4), furDark);
    ear.position.set(side * 0.062, 0.088, 0.01);
    ear.rotation.z = -side * 0.25;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), eyeMat);
    eye.position.set(side * 0.042, 0.016, 0.085);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.008), new THREE.MeshBasicMaterial({ color: 0x090b0f }));
    pupil.position.set(side * 0.042, 0.016, 0.098);
    headPivot.add(ear, eye, pupil);
  }
  g.add(headPivot);

  // Articulated curved wagging tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.08, -0.14);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.08, -0.12),
    new THREE.Vector3(0.09, 0.22, -0.16),
    new THREE.Vector3(0.03, 0.34, -0.12),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.024, 6, false), furDark);
  tailPivot.add(tail);
  g.add(tailPivot);

  return { group: g, tailPivot, headPivot };
}

/**
 * Exposed hanging tungsten porch bulb inside a dark wire cage with porcelain insulator & drooping cloth cord.
 */
function createCagedPorchBulb(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x11151c });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.72, roughness: 0.45 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5c0,
    emissive: 0xffa62b,
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });

  // Porcelain beam insulator & cord drop
  const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.08, 8), porcelainMat);
  ins.position.y = 0.28;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.3, 5), cordMat);
  cord.position.y = 0.12;
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.09, 8), ironMat);
  socket.position.y = -0.02;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), bulbMat);
  bulb.position.y = -0.11;
  // Protective enamel hood + thin wire cage ring
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.11, 10, 1, true), ironMat);
  hood.position.y = 0.01;
  hood.material.side = THREE.DoubleSide;
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.008, 5, 10), ironMat);
  cageRing.rotation.x = Math.PI / 2;
  cageRing.position.y = -0.12;

  g.add(ins, cord, socket, bulb, hood, cageRing);
  return { group: g, bulbMat };
}

/**
 * Terracotta potted plant with arching multi-blade tropical leaves (ZERO cones/spheres!).
 */
function createLeafyPottedPlant(leafHex = 0x3a6e29, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x8a3a1e, roughness: 0.62 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x692914, roughness: 0.56 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.32, 12), potMat);
  pot.position.y = 0.16;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.026, 6, 12), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.31;
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.03, 10),
    new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.92 })
  );
  soil.position.y = 0.3;
  g.add(pot, rim, soil);

  const leafMat = new THREE.MeshStandardMaterial({
    color: leafHex,
    roughness: 0.42, // rain-wet sheen
    side: THREE.DoubleSide,
  });
  const bladeGeo = new THREE.PlaneGeometry(0.18, 0.54, 2, 4);
  bladeGeo.translate(0, 0.27, 0);
  const bp = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const y = bp.getY(i);
    const x = bp.getX(i);
    const t = Math.max(0, Math.min(1, y / 0.54));
    bp.setX(i, x * Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.15);
    bp.setZ(i, t * t * 0.28);
  }
  bladeGeo.computeVertexNormals();

  for (let i = 0; i < 8; i++) {
    const blade = new THREE.Mesh(bladeGeo, leafMat);
    blade.position.y = 0.29;
    blade.rotation.y = (i / 8) * Math.PI * 2 + (i % 2) * 0.2;
    blade.rotation.x = 0.32 + (i % 3) * 0.18;
    blade.scale.setScalar(0.82 + (i % 3) * 0.16);
    g.add(blade);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Low-poly earthen Vietnamese wood stove with glowing embers & soot-darkened cooking pot.
 */
function createWoodStove(
  textures: SceneTextures
): { group: THREE.Group; emberMat: THREE.MeshStandardMaterial; steamOrigin: THREE.Vector3 } {
  const g = new THREE.Group();
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2f, roughness: 0.94 });
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.72, metalness: 0.25 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xffa040,
    emissive: 0xff5a12,
    emissiveIntensity: 1.5,
    roughness: 0.5,
  });

  // U-shaped stove body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.42, 8), clayMat);
  body.position.y = 0.21;
  g.add(body);

  // Fire mouth glow
  const fire = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.12), emberMat);
  fire.position.set(0, 0.16, 0.28);
  g.add(fire);

  // Firewood sticks poking out
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
  });
  for (const ang of [-0.22, 0.14]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.42, 6), woodMat);
    stick.rotation.x = Math.PI / 2;
    stick.rotation.z = ang;
    stick.position.set(ang * 0.2, 0.1, 0.38);
    g.add(stick);
  }

  // Round aluminum/iron cooking pot
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.26, 10), sootMat);
  pot.position.y = 0.52;
  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.1, 10), sootMat);
  lid.position.y = 0.68;
  g.add(pot, lid);

  return { group: g, emberMat, steamOrigin: new THREE.Vector3(0, 0.78, 0) };
}

/**
 * Tiny rustic glass kerosene oil lamp ("đèn dầu") casting cozy close-up amber glow.
 */
function createOilLamp(): { group: THREE.Group; flameMat: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.42, metalness: 0.45 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.1, 8), baseMat);
  base.position.y = 0.05;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.062, 0.19, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffebb0,
      transparent: true,
      opacity: 0.65,
      roughness: 0.15,
    })
  );
  glass.position.y = 0.18;
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd068 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 6), flameMat);
  flame.position.y = 0.16;
  g.add(base, glass, flame);
  return { group: g, flameMat };
}

/**
 * Wooden porch shelf stocked with spice jars, thermos, and bowl.
 */
function createPorchShelf(textures: SceneTextures): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.05,
    roughness: 0.85,
  });
  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), woodMat);
      leg.position.set(lx, 0.575, lz);
      g.add(leg);
    }
  }
  for (const sy of [0.28, 0.72, 1.12]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.36), woodMat);
    board.position.y = sy;
    g.add(board);
  }
  // Jars, thermos & tea bowls on shelves
  const jarColors = [0xd97706, 0x0f766e, 0x991b1b, 0xca8a04, 0x475569];
  for (let i = 0; i < 5; i++) {
    const j = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.14 + (i % 2) * 0.08, 7),
      new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.35 })
    );
    j.position.set(-0.38 + i * 0.19, 0.74 + 0.09, (i % 2 === 0 ? 0.03 : -0.04));
    g.add(j);
  }
  // Red thermos flask
  const thermos = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.075, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3, metalness: 0.2 })
  );
  thermos.position.set(-0.28, 1.28, 0);
  g.add(thermos);
  return g;
}

/**
 * Woven bamboo basket ("thúng tre").
 */
function createBambooBasket(textures: SceneTextures): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.bambooNodeMap,
    roughness: 0.88,
    color: 0xb79960,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.28, 10), mat);
  body.position.y = 0.14;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.025, 5, 12),
    new THREE.MeshStandardMaterial({ color: 0x6e542a, roughness: 0.85 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.28;
  g.add(body, rim);
  return g;
}

/**
 * Stacked rice/sand sacks & plastic water jerrycan ("can nước").
 */
function createWaterJerrycan(colorHex = 0x1d4ed8): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.36, metalness: 0.06 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.2), mat);
  body.position.y = 0.21;
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
  );
  cap.position.set(0.07, 0.45, 0);
  g.add(body, cap);
  return g;
}

/**
 * Firewood stack draped with a damp blue rain tarp ("bạt xanh").
 */
function createTarpedFirewood(textures: SceneTextures): THREE.Group {
  const g = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.06,
    roughness: 0.92,
  });
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 1.0, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.09 + r * 0.16, -0.3 + c * 0.2);
      g.add(log);
    }
  }
  const tarp = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.06, 0.98),
    new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.28, metalness: 0.12 })
  );
  tarp.position.set(0, 0.54, 0);
  tarp.rotation.x = 0.08;
  g.add(tarp);
  return g;
}

/**
 * Small hanging wooden house name / safety notice sign.
 */
function createHangingSign(title: string, subtitle?: string, bg?: string): THREE.Group {
  const g = new THREE.Group();
  const tex = createVietnameseSignTexture(title, subtitle, bg);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.62, 0.06),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })
  );
  g.add(board);
  return g;
}

/**
 * Builds all nocturnal atmosphere enrichments with ZERO gameplay or collision change:
 * - Fake AO gradients at every building base & eave
 * - Soft additive golden glow halos around practical bulbs, lanterns & windows
 * - Dense arm's-reach props around every house (especially Bà Sáu's porch!)
 * - Kitchen wood stove smoke, cooking pot steam, low drifting village mist, rain lamp glints
 */
export function buildVillageNightDetails(
  scene: THREE.Scene,
  textures: SceneTextures
): NightDetailsHandle {
  const rng = makeRng(202607);
  const group = new THREE.Group();
  scene.add(group);

  const haloSprites: Array<{ sprite: THREE.Sprite; baseScale: number; baseOpacity: number; flickerPhase: number; canFlicker: boolean }> = [];
  const smokeItems: Array<{
    sprite: THREE.Sprite;
    origin: THREE.Vector3;
    age: number;
    life: number;
    driftX: number;
    driftZ: number;
    isSteam: boolean;
  }> = [];
  const lowMistItems: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  const emberMats: THREE.MeshStandardMaterial[] = [];
  const puddleUniforms: WetPuddleUniforms[] = [];
  let porchCat: { group: THREE.Group; tailPivot: THREE.Group; headPivot: THREE.Group } | null = null;
  const cagedBulbMats: THREE.MeshStandardMaterial[] = [];

  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.aoGradientMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    side: THREE.DoubleSide,
  });

  const addHalo = (x: number, y: number, z: number, scale: number, opacity: number, colorHex: number, canFlicker = false) => {
    const mat = new THREE.SpriteMaterial({
      map: textures.warmHaloMap,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, 1);
    group.add(sprite);
    haloSprites.push({
      sprite,
      baseScale: scale,
      baseOpacity: opacity,
      flickerPhase: rng() * Math.PI * 2,
      canFlicker,
    });
  };

  const addSmokePlume = (worldOrigin: THREE.Vector3, puffs: number, isSteam = false) => {
    for (let i = 0; i < puffs; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures.smokePuffMap,
        color: isSteam ? 0xe8eff8 : 0xb8c2cf,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const life = isSteam ? 2.4 + rng() * 1.4 : 4.2 + rng() * 2.2;
      group.add(sp);
      smokeItems.push({
        sprite: sp,
        origin: worldOrigin.clone(),
        age: rng() * life,
        life,
        driftX: 0.32 + rng() * 0.28,
        driftZ: 0.1 + (rng() - 0.5) * 0.18,
        isSteam,
      });
    }
  };

  // --- 1. Fake AO strips, warm halos, custom GLSL shimmering wet puddles & dense props per building ---
  const buildForHouse = (b: BuildingFootprint) => {
    const baseY = getVillageHeight(b.x, b.z);
    const isWest = b.doorSide === 'west';

    // Fake AO wall-base gradient strips along all 4 sides
    const aoH = 0.72;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(b.w + 0.1, aoH), aoMat);
    front.position.set(b.x, baseY + aoH * 0.5, b.z + b.d / 2 + 0.05);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(b.w + 0.1, aoH), aoMat);
    back.rotation.y = Math.PI;
    back.position.set(b.x, baseY + aoH * 0.5, b.z - b.d / 2 - 0.05);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(b.d + 0.1, aoH), aoMat);
    left.rotation.y = -Math.PI / 2;
    left.position.set(b.x - b.w / 2 - 0.05, baseY + aoH * 0.5, b.z);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(b.d + 0.1, aoH), aoMat);
    right.rotation.y = Math.PI / 2;
    right.position.set(b.x + b.w / 2 + 0.05, baseY + aoH * 0.5, b.z);
    group.add(front, back, left, right);

    // Warm lamp halos & organic shimmering wet reflection pools
    if (b.kind === 'school') {
      addHalo(b.x, baseY + 3.25, b.z + b.d / 2 + 2.0, 5.4, 0.52, 0xffcc70, false);
      for (const wx of [-4.3, -2.4, 2.4, 4.3]) {
        addHalo(b.x + wx, baseY + 2.12, b.z + b.d / 2 + 0.25, 2.6, 0.36, 0xffb347);
      }
      group.add(createWetPuddlePatch(b.x - 1.2, baseY, b.z + b.d / 2 + 3.4, 3.8, 2.2, 0xffb24c, 0.12, -0.18, 1.3, puddleUniforms));
      group.add(createWetPuddlePatch(b.x + 3.4, baseY, b.z + b.d / 2 + 3.9, 2.2, 1.5, 0xffa638, -0.15, -0.22, 4.1, puddleUniforms));
      const board = createHangingSign('TRƯỜNG NÀ PÈN', 'ĐIỂM TẬP TRUNG AN TOÀN', '#1e3a5f');
      board.position.set(b.x - 4.2, baseY + 2.6, b.z + b.d / 2 + 1.8);
      group.add(board);
    } else if (b.kind === 'clinic') {
      addHalo(b.x + b.w / 2 + 1.7, baseY + 2.55, b.z, 4.6, 0.44, 0xc8f0ff, true);
      group.add(createWetPuddlePatch(b.x + b.w / 2 + 2.6, baseY, b.z + 0.4, 2.1, 2.7, 0xb8e6ff, -0.18, 0.05, 2.4, puddleUniforms));
      const shelves = createPorchShelf(textures);
      shelves.rotation.y = Math.PI / 2;
      shelves.position.set(b.x + b.w / 2 + 0.45, baseY + 0.06, b.z - 1.25);
      group.add(shelves);
    } else if (b.kind === 'market') {
      for (let i = -2; i <= 2; i++) {
        addHalo(b.x + b.w / 2 + 2.05, baseY + 2.24, b.z + i * 0.92, 2.2, 0.46, 0xffb84d, i === 1);
      }
      group.add(createWetPuddlePatch(b.x + b.w / 2 + 2.9, baseY, b.z + 0.2, 2.4, 3.1, 0xffa838, -0.2, 0.0, 5.2, puddleUniforms));
      // Smoke from market tea pot + baskets + jerrycans
      const stove = createWoodStove(textures);
      stove.group.position.set(b.x + b.w / 2 + 1.15, baseY + 0.05, b.z + 2.25);
      group.add(stove.group);
      emberMats.push(stove.emberMat);
      addSmokePlume(stove.steamOrigin.clone().add(stove.group.position), 5, true);

      const b1 = createBambooBasket(textures);
      b1.position.set(b.x + b.w / 2 + 1.45, baseY + 0.05, b.z - 1.9);
      const jc = createWaterJerrycan(0x0284c7);
      jc.position.set(b.x + b.w / 2 + 0.9, baseY + 0.05, b.z - 2.35);
      group.add(b1, jc);
    } else {
      // Houses (especially Bà Sáu's porch!)
      const lX = b.x + (isWest ? -b.w / 2 - 0.65 : 0.95);
      const lY = baseY + 2.5;
      const lZ = b.z + (isWest ? 0.85 : b.d / 2 + 0.65);
      const canFlicker = b.kind === 'house_ba_sau' || b.kind === 'house_neighbor';
      addHalo(lX, lY, lZ, 4.5, 0.62, 0xffb856, canFlicker);

      // Window glow halos + warm exterior ground light spill puddles
      addHalo(b.x - 1.9, baseY + 1.92, b.z + b.d / 2 + 0.22, 2.5, 0.4, 0xffa838);
      addHalo(b.x + 1.9, baseY + 1.92, b.z + b.d / 2 + 0.22, 2.5, 0.4, 0xffa838);
      addHalo(b.x + b.w / 2 + 0.22, baseY + 1.92, b.z, 2.1, 0.34, 0xffa838);

      // Primary glowing wet puddle right in front of each porch
      if (b.kind !== 'house_ba_sau') {
        group.add(
          createWetPuddlePatch(
            b.x + (isWest ? -b.w / 2 - 2.4 : 0.45),
            baseY,
            b.z + (isWest ? 0.4 : b.d / 2 + 2.35),
            isWest ? 2.0 : 3.0,
            isWest ? 2.8 : 1.95,
            0xffad3c,
            isWest ? -0.18 : 0.08,
            isWest ? 0.0 : -0.22,
            b.x * 0.37 + b.z * 0.19,
            puddleUniforms
          )
        );
      }

      if (b.kind === 'house_ba_sau') {
        // ---- SHOWPIECE CLOSE-UP: BÀ SÁU'S DENSE RAINY NIGHT PORCH ----
        const porchZ = b.z + b.d / 2;

        // Multi-puddle wet yard reflecting golden tungsten bulb, glowing windows & wood stove!
        group.add(createWetPuddlePatch(b.x - 0.85, baseY, porchZ + 3.45, 2.65, 2.05, 0xffb342, 0.18, -0.24, 0.8, puddleUniforms));
        group.add(createWetPuddlePatch(b.x + 1.95, baseY, porchZ + 2.35, 2.1, 1.45, 0xff8d2e, -0.08, -0.2, 3.1, puddleUniforms));
        group.add(createWetPuddlePatch(b.x - 2.55, baseY, porchZ + 2.15, 1.65, 1.25, 0xffad38, 0.22, -0.2, 6.4, puddleUniforms));
        // Subtle damp mirror sheen right beneath the caged porch bulb
        group.add(createWetPuddlePatch(b.x + 0.15, baseY + 0.02, porchZ + 0.95, 1.4, 0.95, 0xffbe54, 0.16, -0.08, 9.2, puddleUniforms));

        // Hanging caged warm tungsten porch bulb with porcelain insulator & wire drop
        const caged = createCagedPorchBulb();
        caged.group.position.set(b.x + 0.35, baseY + 2.38, porchZ + 0.98);
        group.add(caged.group);
        cagedBulbMats.push(caged.bulbMat);
        addHalo(b.x + 0.35, baseY + 2.26, porchZ + 0.98, 4.9, 0.68, 0xffb446, true);

        // Handwritten Vietnamese house sign on porch beam
        const sign = createHangingSign('NHÀ BÀ SÁU', 'ĐỘI 2 · BẢN NÀ PÈN', '#422914');
        sign.position.set(b.x - 0.15, baseY + 2.86, porchZ + 1.38);
        group.add(sign);

        // Mâm cơm (low table + aluminum tray + steaming rice pot + bowls + chopsticks + fish plate + teacup)
        const tray = createDinnerTray(textures);
        tray.group.position.set(b.x - 0.35, baseY + 0.06, porchZ + 0.96);
        tray.group.rotation.y = 0.12;
        group.add(tray.group);
        addSmokePlume(tray.steamOrigin.clone().add(tray.group.position), 4, true);

        // Composite animated tabby cat sitting warmly beside Bà Sáu's doorway
        porchCat = createTabbyCat();
        porchCat.group.position.set(b.x + 0.85, baseY + 0.06, porchZ + 0.68);
        porchCat.group.rotation.y = -0.58;
        group.add(porchCat.group);

        // Terracotta potted plants with organic arching tropical leaves flanking porch step
        const potL = createLeafyPottedPlant(0x3a6e29, 1.05);
        potL.position.set(b.x - 1.55, baseY + 0.05, porchZ + 1.35);
        const potR = createLeafyPottedPlant(0x497d2f, 0.92);
        potR.position.set(b.x + 1.55, baseY + 0.05, porchZ + 1.32);
        const potCorner = createLeafyPottedPlant(0x2e5e22, 1.18);
        potCorner.position.set(b.x + 2.75, baseY + 0.04, porchZ + 1.48);
        group.add(potL, potR, potCorner);

        // Wooden porch shelf stocked with jars & red thermos
        const shelf = createPorchShelf(textures);
        shelf.position.set(b.x - 2.45, baseY + 0.05, porchZ + 0.52);
        group.add(shelf);

        // Earthen glowing wood stove + soot pot + rising steam & smoke!
        const stove = createWoodStove(textures);
        stove.group.position.set(b.x + 2.15, baseY + 0.05, porchZ + 0.92);
        stove.group.rotation.y = -0.5;
        group.add(stove.group);
        emberMats.push(stove.emberMat);
        addHalo(b.x + 2.15, baseY + 0.28, porchZ + 1.1, 2.35, 0.56, 0xff6e20, true);
        addSmokePlume(new THREE.Vector3(b.x + 2.15, baseY + 0.85, porchZ + 0.92), 6, true);
        addSmokePlume(new THREE.Vector3(b.x + 2.15, baseY + 1.05, porchZ + 0.88), 7, false);

        // Oil lamp sitting warmly on Bà Sáu's wooden porch bench
        const lamp = createOilLamp();
        lamp.group.position.set(b.x - 1.35, baseY + 0.52, porchZ + 0.92);
        group.add(lamp.group);
        addHalo(b.x - 1.35, baseY + 0.72, porchZ + 0.92, 2.05, 0.6, 0xffbe54, true);

        // Bamboo baskets & rice sacks at arm's reach
        const b1 = createBambooBasket(textures);
        b1.position.set(b.x - 1.05, baseY + 0.05, porchZ + 1.65);
        const b2 = createBambooBasket(textures);
        b2.position.set(b.x + 1.55, baseY + 0.05, porchZ + 1.55);
        b2.scale.setScalar(0.84);
        group.add(b1, b2);

        // Water jerrycans stacked next to ceramic rain jar
        const jc1 = createWaterJerrycan(0x1e40af);
        jc1.position.set(b.x + 2.9, baseY + 0.05, porchZ + 0.48);
        const jc2 = createWaterJerrycan(0x15803d);
        jc2.position.set(b.x + 2.55, baseY + 0.05, porchZ + 0.62);
        jc2.rotation.y = 0.5;
        group.add(jc1, jc2);

        // Firewood pile draped under a glossy blue rain tarp
        const wood = createTarpedFirewood(textures);
        wood.position.set(b.x - 2.95, baseY + 0.04, porchZ + 1.75);
        wood.rotation.y = 0.25;
        group.add(wood);

        // Cloth-wrapped power lead dropping across wall corner into porch insulator
        const wallLead = new THREE.CatmullRomCurve3([
          new THREE.Vector3(b.x + 2.8, baseY + 3.05, porchZ + 0.1),
          new THREE.Vector3(b.x + 1.6, baseY + 2.75, porchZ + 0.55),
          new THREE.Vector3(b.x + 0.35, baseY + 2.66, porchZ + 0.98),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(wallLead, 12, 0.016, 5, false), new THREE.MeshBasicMaterial({ color: 0x101319 })));
      } else if (b.kind === 'house_neighbor') {
        const porchZ = b.z + b.d / 2;
        const sign = createHangingSign('NHÀ BÁC LÂM', 'XÓM ĐỒI ĐÔNG', '#362e23');
        sign.position.set(b.x, baseY + 2.84, porchZ + 1.38);
        group.add(sign);
        const wood = createTarpedFirewood(textures);
        wood.position.set(b.x + 2.5, baseY + 0.04, porchZ + 1.05);
        group.add(wood);
        const b1 = createBambooBasket(textures);
        b1.position.set(b.x - 0.9, baseY + 0.05, porchZ + 1.55);
        const jc = createWaterJerrycan(0x0369a1);
        jc.position.set(b.x - 1.35, baseY + 0.05, porchZ + 0.55);
        group.add(b1, jc);
        addSmokePlume(new THREE.Vector3(b.x + 1.4, baseY + 4.9, b.z - 0.5), 6, false);
      } else if (b.kind === 'house_teacher') {
        const porchX = b.x - b.w / 2;
        const shelf = createPorchShelf(textures);
        shelf.rotation.y = Math.PI / 2;
        shelf.position.set(porchX - 0.5, baseY + 0.05, b.z - 0.8);
        const lamp = createOilLamp();
        lamp.group.position.set(porchX - 1.15, baseY + 0.82, b.z + 1.15);
        addHalo(porchX - 1.15, baseY + 1.02, b.z + 1.15, 1.9, 0.5, 0xffca70, true);
        const wood = createTarpedFirewood(textures);
        wood.position.set(porchX - 0.9, baseY + 0.04, b.z - 2.35);
        group.add(shelf, lamp.group, wood);
      } else if (b.kind === 'house_child') {
        const porchZ = b.z + b.d / 2;
        const b1 = createBambooBasket(textures);
        b1.position.set(b.x - 1.95, baseY + 0.05, porchZ + 1.25);
        const jc = createWaterJerrycan(0xd97706);
        jc.position.set(b.x + 1.95, baseY + 0.05, porchZ + 0.55);
        const lamp = createOilLamp();
        lamp.group.position.set(b.x + 0.78, baseY + 0.42, porchZ + 0.95);
        addHalo(b.x + 0.78, baseY + 0.62, porchZ + 0.95, 1.8, 0.52, 0xffca70, false);
        group.add(b1, jc, lamp.group);
        addSmokePlume(new THREE.Vector3(b.x - 1.2, baseY + 4.85, b.z), 5, false);
      }
    }
  };

  for (const b of VILLAGE_BUILDINGS) {
    buildForHouse(b);
  }

  // Dedicated shimmering wet puddles at Bé Lan's stream bank & Anh Tài's QL4A truck memory sites
  group.add(createWetPuddlePatch(-2.2, getVillageHeight(-2.2, 16.2), 16.2, 2.2, 1.5, 0xffb24c, 0.25, -0.2, 7.2, puddleUniforms));
  group.add(createWetPuddlePatch(-31.8, getVillageHeight(-31.8, 3.6), 3.6, 2.6, 2.4, 0xffd27a, -0.05, -0.32, 8.8, puddleUniforms));

  // --- 2. Streetlamp halo sprites & glowing wet pools matching pole positions in villageArtPass.ts ---
  const streetLampCoords: Array<[number, number]> = [
    [-25.0, -2.5], [-16.0, -2.4], [-6.2, -2.5], [3.8, -2.6], [14.2, -3.2], [-2.4, 6.2],
  ];
  streetLampCoords.forEach(([x, z], idx) => {
    const y = getVillageHeight(x, z) + 3.98;
    addHalo(x, y, z + 0.78, 5.0, 0.58, 0xffb85c, idx === 3 || idx === 4);
    group.add(createWetPuddlePatch(x, getVillageHeight(x, z + 1.8), z + 1.8, 2.3, 1.7, 0xffad3c, 0.0, -0.2, 2.1 + idx * 1.4, puddleUniforms));
  });

  // --- 3. Drooping house-to-pole electrical wires near Bà Sáu & market ---
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x0b0e14 });
  const wireSpans: Array<[THREE.Vector3, THREE.Vector3]> = [
    [
      new THREE.Vector3(14.2, getVillageHeight(14.2, -3.2) + 4.7, -3.2),
      new THREE.Vector3(10.5, getVillageHeight(10.5, -9.5) + 3.1, -7.1),
    ],
    [
      new THREE.Vector3(3.8, getVillageHeight(3.8, -2.6) + 4.7, -2.6),
      new THREE.Vector3(10.5, getVillageHeight(10.5, -9.5) + 3.1, -7.1),
    ],
    [
      new THREE.Vector3(-2.4, getVillageHeight(-2.4, 6.2) + 4.7, 6.2),
      new THREE.Vector3(-4.0, getVillageHeight(-6.5, 7.5) + 3.1, 7.5),
    ],
  ];
  for (const [p1, p2] of wireSpans) {
    const mid = p1.clone().lerp(p2, 0.5);
    mid.y -= 0.75;
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, mid, p2]), 10, 0.022, 4, false);
    group.add(new THREE.Mesh(geo, wireMat));
  }

  // --- 4. Extra local Vietnamese hazard warning signs near road forks & Bà Sáu ---
  const hazardSign1 = createHangingSign('CẤM QUA KHI MƯA LỚN', 'SUỐI NÀ PÈN DÂNG NHANH', '#7f1d1d');
  const hs1x = 2.8;
  const hs1z = 11.4;
  hazardSign1.position.set(hs1x, getVillageHeight(hs1x, hs1z) + 1.45, hs1z);
  hazardSign1.rotation.y = -0.5;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.9 });
  const hs1Post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), postMat);
  hs1Post.position.set(hs1x, getVillageHeight(hs1x, hs1z) + 0.75, hs1z);
  group.add(hazardSign1, hs1Post);

  // --- 5. Subtle deep navy drifting ground mist over stream valley & hillside (NEVER milky white!) ---
  const mistGeo = new THREE.PlaneGeometry(14, 10);
  const mistSpots: Array<[number, number, number]> = [
    [2.5, -2.2, 0.08],
    [-8.5, -7.2, 0.09],
    [-16.5, 2.0, 0.1],
    [-4.0, getStreamCenterZ(-4.0) + 0.6, 0.14],
    [12.0, getStreamCenterZ(12.0), 0.13],
    [-22.0, getStreamCenterZ(-22.0), 0.12],
    [20.5, -14.5, 0.12],
  ];
  mistSpots.forEach(([x, z, op], idx) => {
    const mMat = new THREE.MeshBasicMaterial({
      map: textures.smokePuffMap,
      color: 0x0c1626,
      transparent: true,
      opacity: op,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(mistGeo, mMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, getVillageHeight(x, z) + 0.36 + (idx % 2) * 0.2, z);
    group.add(m);
    lowMistItems.push({ mesh: m, baseX: x, baseZ: z, speed: 0.14 + (idx % 3) * 0.05, phase: idx * 1.3 });
  });

  // --- 6. Illuminated golden rain-glints inside key warm porch light pools ---
  const glintCount = 72;
  const glintPos = new Float32Array(glintCount * 6);
  const glintAnchors: Array<[number, number, number]> = [
    [10.5, getVillageHeight(10.5, -6.2), -6.2],
    [10.5, getVillageHeight(10.5, -5.0), -5.0],
    [3.8, getVillageHeight(3.8, -2.2), -2.2],
    [-6.2, getVillageHeight(-6.2, -2.0), -2.0],
    [-3.8, getVillageHeight(-3.8, 7.5), 7.5],
  ];
  const glintSeeds = Array.from({ length: glintCount }, (_, i) => {
    const anchor = glintAnchors[i % glintAnchors.length];
    return {
      ax: anchor[0],
      ay: anchor[1],
      az: anchor[2],
      ox: (rng() - 0.5) * 4.5,
      oy: rng() * 3.4,
      oz: (rng() - 0.5) * 4.5,
    };
  });
  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
  const glintMat = new THREE.LineBasicMaterial({
    color: 0xffdf9e,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glintLines = new THREE.LineSegments(glintGeo, glintMat);
  glintLines.frustumCulled = false;
  group.add(glintLines);

  return {
    update({ dt, elapsed, darkFactor, rainStrength, outageFactor }) {
      const glowMult = Math.min(1.45, Math.max(0.16, darkFactor * 0.92)) * outageFactor;

      // Animate custom GLSL shimmering puddles with warm lamp pools & rain ripples
      const puddleGlow = Math.min(1.35, Math.max(0.08, (darkFactor - 0.1) * 0.88)) * outageFactor;
      for (const u of puddleUniforms) {
        u.uTime.value = elapsed;
        u.uRain.value = rainStrength;
        u.uGlow.value = puddleGlow;
      }

      // Caged porch tungsten bulb gentle warm flicker
      const bWave = Math.sin(elapsed * 11.2) * Math.sin(elapsed * 4.1);
      const bFlick = outageFactor > 0.4 && bWave > 0.82 ? 0.72 : 1.0;
      for (const bm of cagedBulbMats) {
        bm.emissiveIntensity = 2.1 * outageFactor * bFlick;
      }

      // Subtle living motion on Bà Sáu's porch cat
      if (porchCat) {
        porchCat.tailPivot.rotation.z = Math.sin(elapsed * 2.1) * 0.24;
        porchCat.headPivot.rotation.y = Math.sin(elapsed * 0.75) * 0.28;
        porchCat.headPivot.rotation.x = Math.sin(elapsed * 1.4) * 0.06;
      }

      // Subtle rain-power flicker on a couple of porch/street bulbs
      for (const h of haloSprites) {
        let flick = 1.0;
        if (h.canFlicker && outageFactor > 0.4) {
          const wave = Math.sin(elapsed * 13.0 + h.flickerPhase) * Math.sin(elapsed * 4.7 + h.flickerPhase * 0.6);
          flick = wave > 0.72 ? 0.62 : 0.96 + Math.sin(elapsed * 3.1 + h.flickerPhase) * 0.04;
        }
        (h.sprite.material as THREE.SpriteMaterial).opacity = h.baseOpacity * glowMult * flick;
        const sc = h.baseScale * (0.94 + flick * 0.08);
        h.sprite.scale.set(sc, sc, 1);
      }

      // Wood stove embers breathe gently
      for (const em of emberMats) {
        em.emissiveIntensity = 1.35 + Math.sin(elapsed * 4.5) * 0.4 + Math.cos(elapsed * 7.8) * 0.16;
      }

      // Kitchen smoke & cooking pot steam rise softly
      for (const s of smokeItems) {
        s.age += dt;
        if (s.age >= s.life) s.age = 0;
        const t = s.age / s.life;
        const sway = Math.sin(elapsed * 1.4 + t * 4.0) * 0.22;
        s.sprite.position.set(
          s.origin.x + t * s.driftX + sway,
          s.origin.y + t * (s.isSteam ? 1.45 : 2.85),
          s.origin.z + t * s.driftZ
        );
        const sc = s.isSteam ? 0.28 + t * 0.72 : 0.6 + t * 1.75;
        s.sprite.scale.set(sc, sc, 1);
        const fade = Math.sin(t * Math.PI);
        (s.sprite.material as THREE.SpriteMaterial).opacity =
          fade * (s.isSteam ? 0.22 : 0.14) * (0.65 + darkFactor * 0.35);
      }

      // Subtle deep navy ground mist hugging stream valley only
      for (const lm of lowMistItems) {
        lm.mesh.position.x = lm.baseX + Math.sin(elapsed * lm.speed + lm.phase) * 2.2;
        const mMat = lm.mesh.material as THREE.MeshBasicMaterial;
        mMat.opacity = Math.min(0.14, 0.05 + darkFactor * 0.04 + rainStrength * 0.02);
      }

      // Golden rain glints falling right inside warm light cones
      const showGlints = rainStrength > 0.12 && darkFactor > 0.45;
      glintLines.visible = showGlints;
      if (showGlints) {
        glintMat.opacity = Math.min(0.55, rainStrength * darkFactor * 0.38) * outageFactor;
        for (let i = 0; i < glintCount; i++) {
          const gs = glintSeeds[i];
          gs.oy -= dt * 7.8;
          if (gs.oy < 0.08) {
            gs.oy = 3.2 + (i % 5) * 0.22;
          }
          const idx = i * 6;
          glintPos[idx] = gs.ax + gs.ox;
          glintPos[idx + 1] = gs.ay + gs.oy;
          glintPos[idx + 2] = gs.az + gs.oz;
          glintPos[idx + 3] = gs.ax + gs.ox + 0.09;
          glintPos[idx + 4] = gs.ay + gs.oy - 0.34;
          glintPos[idx + 5] = gs.az + gs.oz + 0.04;
        }
        glintGeo.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      scene.remove(group);
    },
  };
}
