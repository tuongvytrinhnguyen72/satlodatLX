import * as THREE from 'three';
import type { TimeOfDay } from '../game/villageData';

export interface SkyColors {
  zenith: number;
  horizon: number;
  ground: number;
  sunColor: number;
  sunElev: number;
  mistColor: number;
  mistOpacity: number;
}

export const SKY_PALETTES: Record<TimeOfDay, SkyColors> = {
  morning: {
    zenith: 0x3b7fb5,
    horizon: 0xdcebf2,
    ground: 0x4d6144,
    sunColor: 0xfff3cf,
    sunElev: 0.52,
    mistColor: 0xe3eff4,
    mistOpacity: 0.28,
  },
  // Default exploration mood: deep blue-black rainy dusk in northern Vietnam highlands
  afternoon: {
    zenith: 0x050a15,
    horizon: 0x132033,
    ground: 0x060a10,
    sunColor: 0x5c7aa3,
    sunElev: 0.14,
    mistColor: 0x101c2d,
    mistOpacity: 0.18,
  },
  dusk: {
    zenith: 0x030711,
    horizon: 0x131b2b,
    ground: 0x05070c,
    sunColor: 0x8a5440,
    sunElev: 0.08,
    mistColor: 0x0e1827,
    mistOpacity: 0.22,
  },
  storm: {
    zenith: 0x02050c,
    horizon: 0x0a1322,
    ground: 0x030508,
    sunColor: 0x2c415c,
    sunElev: 0.16,
    mistColor: 0x0a1320,
    mistOpacity: 0.26,
  },
  after_storm: {
    zenith: 0x2d7ab8,
    horizon: 0xcce8f5,
    ground: 0x44613b,
    sunColor: 0xfff7dc,
    sunElev: 0.6,
    mistColor: 0xe6f4fa,
    mistOpacity: 0.24,
  },
};

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draw helper wrapped seamlessly across all 4 canvas edges so RepeatWrapping shows zero seams.
 */
function drawWrappedArc(
  ctx: CanvasRenderingContext2D,
  size: number,
  x: number,
  y: number,
  r: number
): void {
  for (let ox = -size; ox <= size; ox += size) {
    for (let oy = -size; oy <= size; oy += size) {
      const cx = x + ox;
      const cy = y + oy;
      if (cx + r >= 0 && cx - r <= size && cy + r >= 0 && cy - r <= size) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/**
 * Procedural GLSL Gradient Sky Dome with subtle horizon glow & sun scatter.
 */
export function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
} {
  const uniforms = {
    uZenith: { value: new THREE.Color(SKY_PALETTES.afternoon.zenith) },
    uHorizon: { value: new THREE.Color(SKY_PALETTES.afternoon.horizon) },
    uGround: { value: new THREE.Color(SKY_PALETTES.afternoon.ground) },
    uSunColor: { value: new THREE.Color(SKY_PALETTES.afternoon.sunColor) },
    uSunDir: { value: new THREE.Vector3(-0.68, 0.2, 0.56).normalize() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizon, uGround, pow(clamp(-h, 0.0, 1.0), 0.45));

        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 6.0) * 0.28;
        col += uSunColor * pow(sunAmt, 72.0) * 0.55;

        // Soft cloud band variation along the dusk horizon
        float band = smoothstep(0.02, 0.28, h) * (1.0 - smoothstep(0.28, 0.65, h));
        float wisp = sin(d.x * 7.0 + d.z * 5.0) * 0.5 + 0.5;
        col = mix(col, mix(uHorizon, uSunColor, 0.22), band * wisp * 0.16);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(210, 28, 18), mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/**
 * Generates seamless moss-green / grass / soil-speckle terrain detail texture
 * blended seamlessly with semantic terrain vertexColors (zero visible grid tiles!).
 */
export function createLushGroundTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  // Neutral mid-light base so vertexColors drive biome hues accurately
  ctx.fillStyle = '#c4c8be';
  ctx.fillRect(0, 0, size, size);

  const rng = makeRng(7771);

  // Seamless blotchy moss / damp earth patches
  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 16 + rng() * 44;
    const pick = rng();
    if (pick < 0.42) {
      // Deeper mossy patch
      const g = Math.floor(150 + rng() * 42);
      ctx.fillStyle = `rgba(${g - 24}, ${g}, ${g - 32}, 0.28)`;
    } else if (pick < 0.78) {
      // Lighter meadow tint
      const g = Math.floor(195 + rng() * 45);
      ctx.fillStyle = `rgba(${g - 12}, ${g + 8}, ${g - 28}, 0.26)`;
    } else {
      // Exposed damp earth fleck
      const v = Math.floor(128 + rng() * 34);
      ctx.fillStyle = `rgba(${v + 24}, ${v - 2}, ${v - 26}, 0.24)`;
    }
    drawWrappedArc(ctx, size, x, y, r);
  }

  // Fine grass tufts & soil pebbles (wrapped near edges)
  for (let i = 0; i < 5400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const h = 3 + rng() * 5;
    const v = Math.floor(120 + rng() * 115);
    const greenBoost = Math.floor(rng() * 18);
    ctx.fillStyle = `rgba(${Math.max(0, v - 14)}, ${Math.min(255, v + greenBoost)}, ${Math.max(0, v - 22)}, 0.42)`;
    ctx.fillRect(x, y, 1.8, h);
  }

  // Tiny dark damp pebbles
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = Math.floor(85 + rng() * 40);
    ctx.fillStyle = `rgba(${v + 10}, ${v + 4}, ${v - 4}, 0.36)`;
    drawWrappedArc(ctx, size, x, y, 1.2 + rng() * 2.2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural plastered highland wall texture with warm grain,
 * rising moisture stains at the bottom edge, and subtle hairline cracks.
 */
export function createWallTexture(
  baseHex: string,
  dampHex: string,
  seed: number,
  withCracks = false
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = makeRng(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle plaster mottling
  for (let i = 0; i < 140; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 8 + rng() * 26;
    const alpha = 0.04 + rng() * 0.07;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,248,232,${alpha})` : `rgba(82,66,50,${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising damp moss/rain stain gradient along wall bottom
  const grad = ctx.createLinearGradient(0, h * 0.58, 0, h);
  grad.addColorStop(0, 'rgba(58, 48, 36, 0)');
  grad.addColorStop(0.65, `${dampHex}66`);
  grad.addColorStop(1, `${dampHex}cc`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Slight rain streak drips from top eaves
  for (let i = 0; i < 18; i++) {
    const x = rng() * w;
    const len = 24 + rng() * 56;
    ctx.fillStyle = `rgba(60, 48, 38, ${0.06 + rng() * 0.08})`;
    ctx.fillRect(x, 0, 2 + rng() * 3, len);
  }

  // Hairline plaster cracks
  const crackCount = withCracks ? 5 : 2;
  ctx.strokeStyle = 'rgba(42, 28, 18, 0.55)';
  ctx.lineWidth = withCracks ? 1.8 : 1.0;
  for (let i = 0; i < crackCount; i++) {
    let x = rng() * w;
    let y = h * (0.28 + rng() * 0.62);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let seg = 0; seg < 6; seg++) {
      x += (rng() - 0.5) * 26;
      y += (rng() - 0.4) * 22;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates weathered Vietnamese clay/yin-yang tile roof texture with mossy streaks.
 */
export function createRoofTileTexture(baseHex: string, darkHex: string, seed = 42): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = makeRng(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rowH = 22;
  const colW = 28;
  for (let y = 0; y < size + rowH; y += rowH) {
    const offset = ((Math.floor(y / rowH)) % 2) * (colW * 0.5);
    for (let x = -colW; x < size + colW; x += colW) {
      // Slight per-tile value shift
      const shade = rng();
      if (shade < 0.35) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
      } else if (shade > 0.72) {
        ctx.fillStyle = 'rgba(255,235,205,0.08)';
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0)';
      }
      ctx.fillRect(x + offset, y, colW - 2, rowH - 2);

      // Curved shadow edge of clay tile
      ctx.strokeStyle = darkHex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x + offset + colW / 2, y + rowH - 10, colW * 0.48, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Occasional damp moss patch
      if (rng() > 0.78) {
        ctx.fillStyle = 'rgba(62, 88, 44, 0.25)';
        ctx.beginPath();
        ctx.arc(x + offset + rng() * colW, y + rng() * rowH, 5 + rng() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates moving stream water texture with crisp white foam ribbons.
 */
export function createFoamStreamTexture(maxAniso: number, muddy = false): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = makeRng(muddy ? 909 : 303);

  ctx.fillStyle = muddy ? '#6a4932' : '#2d5866';
  ctx.fillRect(0, 0, w, h);

  // Subtle depth flow bands
  for (let i = 0; i < 40; i++) {
    const y = rng() * h;
    ctx.strokeStyle = muddy ? 'rgba(138, 96, 62, 0.35)' : 'rgba(84, 148, 166, 0.34)';
    ctx.lineWidth = 4 + rng() * 14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + (rng() - 0.5) * 18, w * 0.66, y + (rng() - 0.5) * 18, w, y);
    ctx.stroke();
  }

  // White flowing foam streaks & rapids
  for (let i = 0; i < 48; i++) {
    const sx = rng() * w;
    const sy = 14 + rng() * (h - 28);
    const len = 32 + rng() * 88;
    const alpha = muddy ? 0.28 + rng() * 0.2 : 0.4 + rng() * 0.35;
    ctx.strokeStyle = `rgba(236, 246, 250, ${alpha})`;
    ctx.lineWidth = 2 + rng() * 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + len * 0.5, sy + (rng() - 0.5) * 8, sx + len, sy);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates drifting soft mountain mist wisps sitting in the stream valley & hillside flanks.
 */
export function createValleyMist(): {
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  items: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; phase: number }>;
} {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 64, 12, 128, 64, 118);
  grad.addColorStop(0, 'rgba(180,202,226,0.42)');
  grad.addColorStop(0.5, 'rgba(140,168,200,0.18)');
  grad.addColorStop(1, 'rgba(120,148,180,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const group = new THREE.Group();
  const materials: THREE.MeshBasicMaterial[] = [];
  const items: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; phase: number }> = [];

  const specs: Array<[number, number, number, number, number]> = [
    [-22, 4.5, 21, 38, 15],
    [14, 4.0, 22, 36, 14],
    [22, 12.2, -26, 46, 20],
    [-16, 11.2, -36, 52, 22],
    [4, 18.0, -56, 70, 26],
    [-46, 16.5, -52, 62, 24],
    [54, 16.0, -48, 58, 22],
    [-34, 6.2, -4, 30, 13],
    [38, 7.6, 4, 30, 13],
  ];

  specs.forEach(([x, y, z, w, h], i) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0x101c2d,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = -Math.PI * 0.22;
    group.add(mesh);
    materials.push(mat);
    items.push({ mesh, baseX: x, speed: 0.4 + (i % 3) * 0.2, phase: i * 1.4 });
  });

  return { group, materials, items };
}

/**
 * Generates 3 layered low-poly karst mountain rings fading progressively into atmospheric fog.
 */
export function createMultiLayerMountains(): THREE.Group {
  const group = new THREE.Group();
  const rng = makeRng(2026);

  const layers: Array<{
    radius: number;
    count: number;
    minH: number;
    maxH: number;
    minR: number;
    maxR: number;
    color: number;
    baseY: number;
  }> = [
    // Inner foothills framing the village
    { radius: 66, count: 14, minH: 18, maxH: 30, minR: 18, maxR: 28, color: 0x384d40, baseY: -4 },
    // Mid misty limestone karst peaks
    { radius: 96, count: 16, minH: 28, maxH: 46, minR: 22, maxR: 36, color: 0x455a5e, baseY: -6 },
    // Distant hazy blue-grey mountain silhouettes
    { radius: 132, count: 18, minH: 40, maxH: 64, minR: 28, maxR: 46, color: 0x5c6f7a, baseY: -8 },
  ];

  layers.forEach((layer, lIdx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: layer.color,
      roughness: 0.96,
      flatShading: true,
    });
    for (let i = 0; i < layer.count; i++) {
      const ang = (i / layer.count) * Math.PI * 2 + (lIdx * 0.28) + (rng() - 0.5) * 0.22;
      // Leave slight open southern valley sightline so establishing view breathes
      const px = Math.sin(ang) * (layer.radius + (rng() - 0.5) * 12);
      const pz = Math.cos(ang) * (layer.radius + (rng() - 0.5) * 12);
      const h = layer.minH + rng() * (layer.maxH - layer.minH);
      const r = layer.minR + rng() * (layer.maxR - layer.minR);

      const geo = new THREE.ConeGeometry(r, h, 7 + Math.floor(rng() * 3), 2);
      const pos = geo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const vx = pos.getX(v);
        const vy = pos.getY(v);
        const vz = pos.getZ(v);
        const warp = 0.84 + Math.sin(vx * 0.14 + i + lIdx) * 0.14 + Math.cos(vz * 0.13 + vy * 0.08) * 0.12;
        pos.setXYZ(v, vx * warp, vy, vz * warp);
      }
      geo.computeVertexNormals();
      const peak = new THREE.Mesh(geo, mat);
      peak.position.set(px, layer.baseY + h * 0.42, pz);
      peak.rotation.y = rng() * Math.PI * 2;
      group.add(peak);
    }
  });

  return group;
}

/**
 * Generates subtle circling mountain birds for calm daylight life.
 */
export function createCirclingBirds(): {
  group: THREE.Group;
  birds: Array<{ pivot: THREE.Group; lWing: THREE.Mesh; rWing: THREE.Mesh; speed: number; phase: number }>;
} {
  const group = new THREE.Group();
  const birds: Array<{ pivot: THREE.Group; lWing: THREE.Mesh; rWing: THREE.Mesh; speed: number; phase: number }> = [];
  const mat = new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.65, 0.22);

  for (let i = 0; i < 6; i++) {
    const pivot = new THREE.Group();
    const body = new THREE.Group();
    const lWing = new THREE.Mesh(wingGeo, mat);
    lWing.position.x = -0.32;
    lWing.rotation.x = -Math.PI / 2;
    const rWing = new THREE.Mesh(wingGeo, mat);
    rWing.position.x = 0.32;
    rWing.rotation.x = -Math.PI / 2;
    body.add(lWing, rWing);
    body.position.set(16 + i * 3.5, 19 + (i % 3) * 3.5, 0);
    pivot.add(body);
    pivot.rotation.y = (i / 6) * Math.PI * 2;
    group.add(pivot);
    birds.push({ pivot, lWing, rWing, speed: 0.14 + (i % 3) * 0.04, phase: i * 1.1 });
  }
  return { group, birds };
}
