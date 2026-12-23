import * as THREE from 'three';

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export interface SceneTextures {
  slopeClayMap: THREE.CanvasTexture;
  slopeClayBump: THREE.CanvasTexture;
  slopeGreenMap: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  mudWaterMap: THREE.CanvasTexture;
  cleanWaterMap: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  leafSprigMap: THREE.CanvasTexture;
  bambooLeafMap: THREE.CanvasTexture;
  gabionMap: THREE.CanvasTexture;
  gabionBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  warningSignMap: THREE.CanvasTexture;
  kmPostMap: THREE.CanvasTexture;
  rainGaugeDangerMap: THREE.CanvasTexture;
  rainGaugeSafeMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodBumpMap: THREE.CanvasTexture;
  corrugatedTinMap: THREE.CanvasTexture;
  corrugatedTinBump: THREE.CanvasTexture;
  bambooNodeMap: THREE.CanvasTexture;
  fabricWeaveMap: THREE.CanvasTexture;
  warmHaloMap: THREE.CanvasTexture;
  smokePuffMap: THREE.CanvasTexture;
  aoGradientMap: THREE.CanvasTexture;
  brickPlinthMap: THREE.CanvasTexture;
  brickPlinthBump: THREE.CanvasTexture;
  warmWindowMap: THREE.CanvasTexture;
  wallCrackMap: THREE.CanvasTexture;
  disposeAll: () => void;
}

export function createSceneTextures(maxAniso: number): SceneTextures {
  const all: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Wet red-brown clay & weathered rock positive slope texture (#5c3522, #7a4428)
  const slopeCanvas = document.createElement('canvas');
  slopeCanvas.width = 512;
  slopeCanvas.height = 512;
  const sctx = slopeCanvas.getContext('2d')!;
  const srng = seededRandom(101);
  sctx.fillStyle = '#5c3522';
  sctx.fillRect(0, 0, 512, 512);

  // Horizontal weathered soil strata
  for (let i = 0; i < 42; i++) {
    const y = srng() * 512;
    const h = 10 + srng() * 32;
    sctx.fillStyle = srng() > 0.45 ? 'rgba(122, 68, 40, 0.48)' : 'rgba(62, 34, 20, 0.55)';
    sctx.fillRect(0, y, 512, h);
  }
  // Vertical muddy runoff & tear scars
  for (let i = 0; i < 70; i++) {
    const x = srng() * 512;
    const w = 2 + srng() * 14;
    const y = srng() * 120;
    const h = 240 + srng() * 272;
    const grad = sctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(42, 24, 15, 0)');
    grad.addColorStop(0.35, 'rgba(138, 76, 40, 0.42)');
    grad.addColorStop(0.75, 'rgba(54, 30, 18, 0.52)');
    grad.addColorStop(1, 'rgba(42, 24, 15, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(x, y, w, h);
  }
  // Scattered wet pebbles and mossy damp streaks
  for (let i = 0; i < 950; i++) {
    const x = srng() * 512;
    const y = srng() * 512;
    const r = 1 + srng() * 4.5;
    if (srng() > 0.88) {
      sctx.fillStyle = 'rgba(56, 72, 42, 0.42)';
    } else if (srng() > 0.5) {
      sctx.fillStyle = 'rgba(105, 86, 72, 0.52)';
    } else {
      sctx.fillStyle = 'rgba(42, 24, 16, 0.5)';
    }
    sctx.beginPath();
    sctx.ellipse(x, y, r * 1.2, r * 0.8, srng() * Math.PI, 0, Math.PI * 2);
    sctx.fill();
  }
  const slopeClayMap = track(configureTexture(new THREE.CanvasTexture(slopeCanvas), true, maxAniso, 3, 2));

  // Slope bump map
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 512;
  const sbctx = sbCanvas.getContext('2d')!;
  sbctx.fillStyle = '#808080';
  sbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2000; i++) {
    const g = Math.floor(40 + srng() * 180);
    sbctx.fillStyle = `rgb(${g},${g},${g})`;
    sbctx.fillRect(srng() * 512, srng() * 512, 3 + srng() * 14, 2 + srng() * 10);
  }
  for (let i = 0; i < 55; i++) {
    sbctx.strokeStyle = 'rgba(30,30,30,0.45)';
    sbctx.lineWidth = 2 + srng() * 5;
    sbctx.beginPath();
    const x = srng() * 512;
    sbctx.moveTo(x, 0);
    sbctx.bezierCurveTo(x + (srng() - 0.5) * 35, 170, x + (srng() - 0.5) * 35, 340, x + (srng() - 0.5) * 20, 512);
    sbctx.stroke();
  }
  const slopeClayBump = track(configureTexture(new THREE.CanvasTexture(sbCanvas), false, maxAniso, 3, 2));

  // 2. Green reforested slope texture (Mission 5)
  const sgCanvas = document.createElement('canvas');
  sgCanvas.width = 512;
  sgCanvas.height = 512;
  const sgctx = sgCanvas.getContext('2d')!;
  sgctx.fillStyle = '#3b5d34';
  sgctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const pick = srng();
    sgctx.fillStyle =
      pick > 0.65
        ? 'rgba(79, 122, 62, 0.55)'
        : pick > 0.25
        ? 'rgba(54, 92, 46, 0.55)'
        : 'rgba(102, 76, 48, 0.35)';
    sgctx.beginPath();
    sgctx.ellipse(srng() * 512, srng() * 512, 3 + srng() * 10, 2 + srng() * 6, srng() * Math.PI, 0, Math.PI * 2);
    sgctx.fill();
  }
  const slopeGreenMap = track(configureTexture(new THREE.CanvasTexture(sgCanvas), true, maxAniso, 3, 2));

  // 3. Wet Asphalt Road with faded yellow centerline + aggregate grain + longitudinal cracks near right shoulder
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 1024;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;
  const rrng = seededRandom(202);
  rctx.fillStyle = '#2d333b';
  rctx.fillRect(0, 0, 1024, 512);

  // Subtle wet sky sheen variation puddles
  for (let i = 0; i < 36; i++) {
    const x = rrng() * 1024;
    const y = rrng() * 512;
    const rx = 50 + rrng() * 140;
    const ry = 18 + rrng() * 55;
    const grad = rctx.createRadialGradient(x, y, 4, x, y, rx);
    grad.addColorStop(0, rrng() > 0.5 ? 'rgba(65, 76, 89, 0.36)' : 'rgba(20, 24, 29, 0.42)');
    grad.addColorStop(1, 'rgba(40, 46, 54, 0)');
    rctx.fillStyle = grad;
    rctx.beginPath();
    rctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    rctx.fill();
  }
  // Fine stone aggregate
  for (let i = 0; i < 7500; i++) {
    const v = Math.floor(28 + rrng() * 44);
    rctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
    rctx.fillRect(rrng() * 1024, rrng() * 512, 2, 2);
  }
  // Muddy shoulder wash on top edge (near ditch Z=-2.5)
  const mudWash = rctx.createLinearGradient(0, 0, 0, 115);
  mudWash.addColorStop(0, 'rgba(104, 68, 38, 0.85)');
  mudWash.addColorStop(0.55, 'rgba(92, 62, 36, 0.38)');
  mudWash.addColorStop(1, 'rgba(92, 62, 36, 0)');
  rctx.fillStyle = mudWash;
  rctx.fillRect(0, 0, 1024, 115);

  // White edge lines (weathered)
  rctx.fillStyle = 'rgba(215, 220, 224, 0.42)';
  rctx.fillRect(0, 26, 1024, 9);
  rctx.fillRect(0, 476, 1024, 9);

  // Faded yellow dashed centerline
  rctx.fillStyle = 'rgba(220, 180, 56, 0.78)';
  for (let x = 18; x < 1024; x += 118) {
    rctx.fillRect(x, 249, 68, 12);
    // Slight wear scratches
    rctx.fillStyle = 'rgba(45, 51, 59, 0.25)';
    rctx.fillRect(x + 12, 249, 6, 12);
    rctx.fillStyle = 'rgba(220, 180, 56, 0.78)';
  }

  // Longitudinal cracks near outer edge (ta-luy âm side, bottom of texture)
  rctx.strokeStyle = 'rgba(14, 16, 19, 0.92)';
  rctx.lineWidth = 5;
  rctx.beginPath();
  rctx.moveTo(520, 428);
  rctx.lineTo(590, 418);
  rctx.lineTo(665, 434);
  rctx.lineTo(745, 412);
  rctx.lineTo(835, 426);
  rctx.lineTo(920, 442);
  rctx.stroke();

  rctx.lineWidth = 2.5;
  rctx.beginPath();
  rctx.moveTo(615, 422);
  rctx.lineTo(632, 466);
  rctx.moveTo(745, 412);
  rctx.lineTo(772, 470);
  rctx.moveTo(835, 426);
  rctx.lineTo(855, 464);
  rctx.stroke();

  const asphaltMap = track(configureTexture(new THREE.CanvasTexture(roadCanvas), true, maxAniso, 1, 1));
  asphaltMap.wrapS = THREE.ClampToEdgeWrapping;
  asphaltMap.wrapT = THREE.ClampToEdgeWrapping;

  // Asphalt roughness map (wet puddles glossy ~0.16, damp stone ~0.34)
  const rrCanvas = document.createElement('canvas');
  rrCanvas.width = 512;
  rrCanvas.height = 256;
  const rrctx = rrCanvas.getContext('2d')!;
  rrctx.fillStyle = 'rgb(70,70,70)'; // ~0.27 base
  rrctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 42; i++) {
    const x = rrng() * 512;
    const y = rrng() * 256;
    const r = 18 + rrng() * 52;
    const gr = rrctx.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, rrng() > 0.45 ? 'rgb(34,34,34)' : 'rgb(112,112,112)');
    gr.addColorStop(1, 'rgba(70,70,70,0)');
    rrctx.fillStyle = gr;
    rrctx.beginPath();
    rrctx.arc(x, y, r, 0, Math.PI * 2);
    rrctx.fill();
  }
  const asphaltRoughness = track(configureTexture(new THREE.CanvasTexture(rrCanvas), false, maxAniso, 1, 1));

  // 4. Muddy flowing water texture
  const mudCanvas = document.createElement('canvas');
  mudCanvas.width = 256;
  mudCanvas.height = 256;
  const mctx = mudCanvas.getContext('2d')!;
  const mrng = seededRandom(303);
  mctx.fillStyle = '#6c4b2b';
  mctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    mctx.fillStyle = mrng() > 0.35 ? 'rgba(138, 102, 62, 0.38)' : 'rgba(66, 44, 24, 0.48)';
    const x = mrng() * 256;
    const y = mrng() * 256;
    mctx.fillRect(x, y, 28 + mrng() * 64, 3 + mrng() * 7);
  }
  for (let i = 0; i < 45; i++) {
    mctx.fillStyle = 'rgba(218, 204, 182, 0.28)';
    mctx.fillRect(mrng() * 256, mrng() * 256, 12 + mrng() * 34, 2);
  }
  const mudWaterMap = track(configureTexture(new THREE.CanvasTexture(mudCanvas), true, maxAniso, 6, 1));

  // Clean flowing ditch water (Mission 5)
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 256;
  cwCanvas.height = 256;
  const cwctx = cwCanvas.getContext('2d')!;
  cwctx.fillStyle = '#2d687d';
  cwctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    cwctx.fillStyle = mrng() > 0.4 ? 'rgba(130, 198, 218, 0.28)' : 'rgba(24, 72, 92, 0.35)';
    cwctx.fillRect(mrng() * 256, mrng() * 256, 24 + mrng() * 58, 2 + mrng() * 5);
  }
  const cleanWaterMap = track(configureTexture(new THREE.CanvasTexture(cwCanvas), true, maxAniso, 6, 1));

  // 5. Angular weathered rock texture
  const rockCanvas = document.createElement('canvas');
  rockCanvas.width = 256;
  rockCanvas.height = 256;
  const rkctx = rockCanvas.getContext('2d')!;
  const rkrng = seededRandom(404);
  rkctx.fillStyle = '#5c5852';
  rkctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    rkctx.fillStyle = rkrng() > 0.5 ? 'rgba(116, 108, 96, 0.42)' : 'rgba(48, 42, 38, 0.45)';
    rkctx.beginPath();
    rkctx.ellipse(rkrng() * 256, rkrng() * 256, 6 + rkrng() * 26, 3 + rkrng() * 14, rkrng() * Math.PI, 0, Math.PI * 2);
    rkctx.fill();
  }
  // Red clay stain coating wet boulders
  for (let i = 0; i < 65; i++) {
    rkctx.fillStyle = 'rgba(104, 62, 36, 0.34)';
    rkctx.fillRect(rkrng() * 256, rkrng() * 256, 14 + rkrng() * 32, 6 + rkrng() * 18);
  }
  const rockMap = track(configureTexture(new THREE.CanvasTexture(rockCanvas), true, maxAniso, 2, 2));
  const rockBump = track(configureTexture(new THREE.CanvasTexture(sbCanvas), false, maxAniso, 2, 2));

  // 6. Broadleaf tropical/subtropical forest sprig (alpha-cutout for InstancedMesh foliage cards)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lctx = leafCanvas.getContext('2d')!;
  lctx.clearRect(0, 0, 256, 256);
  const lrng = seededRandom(505);
  // Central twig stem
  lctx.strokeStyle = '#3b2e20';
  lctx.lineWidth = 4;
  lctx.beginPath();
  lctx.moveTo(128, 248);
  lctx.quadraticCurveTo(122, 140, 130, 32);
  lctx.stroke();

  const drawLeaf = (cx: number, cy: number, len: number, wid: number, angle: number, color: string) => {
    lctx.save();
    lctx.translate(cx, cy);
    lctx.rotate(angle);
    lctx.fillStyle = color;
    lctx.beginPath();
    lctx.moveTo(0, 0);
    lctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
    lctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
    lctx.fill();
    lctx.strokeStyle = 'rgba(20, 42, 18, 0.45)';
    lctx.lineWidth = 1.5;
    lctx.beginPath();
    lctx.moveTo(0, 0);
    lctx.lineTo(0, -len * 0.85);
    lctx.stroke();
    lctx.restore();
  };

  const leafColors = ['#2f5a28', '#3c6e31', '#254a21', '#487a38', '#33622c'];
  for (let i = 0; i < 19; i++) {
    const t = i / 18;
    const cy = 225 - t * 175 + (lrng() - 0.5) * 14;
    const side = i % 2 === 0 ? -1 : 1;
    const angle = side * (0.45 + lrng() * 0.72) + (lrng() - 0.5) * 0.25;
    const len = 46 + lrng() * 34;
    const wid = 16 + lrng() * 11;
    drawLeaf(128 + side * 4, cy, len, wid, angle, leafColors[i % leafColors.length]);
  }
  drawLeaf(128, 65, 58, 19, 0.05, '#467a37');
  const leafSprigMap = track(configureTexture(new THREE.CanvasTexture(leafCanvas), true, maxAniso, 1, 1));
  leafSprigMap.wrapS = THREE.ClampToEdgeWrapping;
  leafSprigMap.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Bamboo slender leaf sprig texture
  const bamCanvas = document.createElement('canvas');
  bamCanvas.width = 256;
  bamCanvas.height = 256;
  const bctx = bamCanvas.getContext('2d')!;
  bctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i++) {
    const angle = (i - 6.5) * 0.22 + (lrng() - 0.5) * 0.1;
    const len = 85 + lrng() * 65;
    const wid = 6 + lrng() * 4;
    const col = i % 3 === 0 ? '#507d37' : '#3a6627';
    bctx.save();
    bctx.translate(128, 232);
    bctx.rotate(angle);
    bctx.fillStyle = col;
    bctx.beginPath();
    bctx.moveTo(0, 0);
    bctx.quadraticCurveTo(wid * 1.4, -len * 0.45, 0, -len);
    bctx.quadraticCurveTo(-wid * 1.4, -len * 0.45, 0, 0);
    bctx.fill();
    bctx.restore();
  }
  const bambooLeafMap = track(configureTexture(new THREE.CanvasTexture(bamCanvas), true, maxAniso, 1, 1));
  bambooLeafMap.wrapS = THREE.ClampToEdgeWrapping;
  bambooLeafMap.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Gabion retaining wall texture (kè rọ đá with wire mesh + weep holes)
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 512;
  gCanvas.height = 256;
  const gctx = gCanvas.getContext('2d')!;
  const grng = seededRandom(606);
  gctx.fillStyle = '#3b3c39';
  gctx.fillRect(0, 0, 512, 256);
  // Packed stones inside baskets
  for (let i = 0; i < 320; i++) {
    const x = grng() * 512;
    const y = grng() * 256;
    const rx = 10 + grng() * 14;
    const ry = 8 + grng() * 11;
    const v = Math.floor(96 + grng() * 68);
    gctx.fillStyle = `rgb(${v + 4},${v},${v - 6})`;
    gctx.beginPath();
    gctx.ellipse(x, y, rx, ry, grng() * Math.PI, 0, Math.PI * 2);
    gctx.fill();
    gctx.strokeStyle = 'rgba(30,28,25,0.45)';
    gctx.lineWidth = 1.5;
    gctx.stroke();
  }
  // Steel wire hexagonal grid overlay
  gctx.strokeStyle = 'rgba(202, 210, 218, 0.58)';
  gctx.lineWidth = 1.5;
  for (let x = 0; x <= 512; x += 24) {
    gctx.beginPath();
    gctx.moveTo(x, 0);
    gctx.lineTo(x + 24, 256);
    gctx.moveTo(x, 0);
    gctx.lineTo(x - 24, 256);
    gctx.stroke();
  }
  // Basket frame seams
  gctx.strokeStyle = 'rgba(35, 40, 46, 0.85)';
  gctx.lineWidth = 5;
  gctx.strokeRect(2, 2, 252, 124);
  gctx.strokeRect(256, 2, 254, 124);
  gctx.strokeRect(2, 130, 252, 124);
  gctx.strokeRect(256, 130, 254, 124);
  const gabionMap = track(configureTexture(new THREE.CanvasTexture(gCanvas), true, maxAniso, 4, 1));
  const gabionBump = track(configureTexture(new THREE.CanvasTexture(sbCanvas), false, maxAniso, 4, 1));

  // 9. Tree bark texture
  const bkCanvas = document.createElement('canvas');
  bkCanvas.width = 128;
  bkCanvas.height = 256;
  const bkctx = bkCanvas.getContext('2d')!;
  bkctx.fillStyle = '#3f3024';
  bkctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 65; i++) {
    bkctx.fillStyle = srng() > 0.5 ? 'rgba(84, 62, 46, 0.55)' : 'rgba(28, 20, 14, 0.6)';
    bkctx.fillRect(srng() * 128, srng() * 256, 2 + srng() * 7, 18 + srng() * 48);
  }
  const barkMap = track(configureTexture(new THREE.CanvasTexture(bkCanvas), true, maxAniso, 1, 2));

  // 10. Yellow triangular road sign: "CHÚ Ý SẠT LỞ"
  const wsCanvas = document.createElement('canvas');
  wsCanvas.width = 512;
  wsCanvas.height = 512;
  const wsctx = wsCanvas.getContext('2d')!;
  wsctx.clearRect(0, 0, 512, 512);
  wsctx.fillStyle = '#facc15';
  wsctx.strokeStyle = '#dc2626';
  wsctx.lineWidth = 34;
  wsctx.lineJoin = 'round';
  wsctx.beginPath();
  wsctx.moveTo(256, 48);
  wsctx.lineTo(468, 434);
  wsctx.lineTo(44, 434);
  wsctx.closePath();
  wsctx.fill();
  wsctx.stroke();

  // Falling rocks pictogram inside triangle (shifted higher to leave clean room for label)
  wsctx.fillStyle = '#111827';
  wsctx.beginPath();
  wsctx.moveTo(138, 344);
  wsctx.lineTo(186, 198);
  wsctx.lineTo(226, 272);
  wsctx.lineTo(256, 344);
  wsctx.closePath();
  wsctx.fill();
  // Falling rocks shapes
  const rockPts: Array<[number, number, number]> = [
    [258, 204, 15],
    [292, 238, 12],
    [276, 282, 14],
    [314, 308, 16],
    [252, 248, 10],
  ];
  for (const [rx, ry, rr] of rockPts) {
    wsctx.beginPath();
    wsctx.arc(rx, ry, rr, 0, Math.PI * 2);
    wsctx.fill();
  }
  // Caption bar safely inside bottom of triangle
  wsctx.font = 'bold 31px "Be Vietnam Pro", Arial, sans-serif';
  wsctx.textAlign = 'center';
  wsctx.fillStyle = '#111827';
  wsctx.fillText('CHÚ Ý SẠT LỞ', 256, 392);
  const warningSignMap = track(configureTexture(new THREE.CanvasTexture(wsCanvas), true, maxAniso, 1, 1));
  warningSignMap.wrapS = THREE.ClampToEdgeWrapping;
  warningSignMap.wrapT = THREE.ClampToEdgeWrapping;

  // 11. White-red kilometer post "QL4A - Km15"
  const kmCanvas = document.createElement('canvas');
  kmCanvas.width = 256;
  kmCanvas.height = 512;
  const kmctx = kmCanvas.getContext('2d')!;
  kmctx.fillStyle = '#f8fafc';
  kmctx.fillRect(0, 0, 256, 512);
  // Red curved cap top
  kmctx.fillStyle = '#dc2626';
  kmctx.fillRect(0, 0, 256, 130);
  kmctx.fillStyle = '#ffffff';
  kmctx.font = 'bold 54px "Be Vietnam Pro", Arial, sans-serif';
  kmctx.textAlign = 'center';
  kmctx.fillText('QL4A', 128, 86);
  kmctx.fillStyle = '#0f172a';
  kmctx.font = 'bold 62px "JetBrains Mono", monospace';
  kmctx.fillText('Km15', 128, 255);
  kmctx.fillStyle = '#dc2626';
  kmctx.fillRect(0, 320, 256, 26);
  kmctx.fillStyle = '#475569';
  kmctx.font = 'bold 30px "Be Vietnam Pro", Arial, sans-serif';
  kmctx.fillText('LẠNG SƠN', 128, 410);
  const kmPostMap = track(configureTexture(new THREE.CanvasTexture(kmCanvas), true, maxAniso, 1, 1));
  kmPostMap.wrapS = THREE.ClampToEdgeWrapping;
  kmPostMap.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Digital rainfall gauge screen texture (Danger: 245mm)
  const rgDanger = document.createElement('canvas');
  rgDanger.width = 512;
  rgDanger.height = 320;
  const rgd = rgDanger.getContext('2d')!;
  rgd.fillStyle = '#0b1220';
  rgd.fillRect(0, 0, 512, 320);
  rgd.strokeStyle = '#ef4444';
  rgd.lineWidth = 10;
  rgd.strokeRect(10, 10, 492, 300);
  rgd.fillStyle = '#ef4444';
  rgd.fillRect(20, 20, 472, 62);
  rgd.fillStyle = '#ffffff';
  rgd.font = 'bold 34px "Be Vietnam Pro", Arial, sans-serif';
  rgd.textAlign = 'center';
  rgd.fillText('BÁO ĐỘNG ĐỎ', 256, 63);
  rgd.fillStyle = '#f87171';
  rgd.font = 'bold 96px "JetBrains Mono", monospace';
  rgd.fillText('245mm', 256, 198);
  rgd.fillStyle = '#fca5a5';
  rgd.font = 'bold 28px "Be Vietnam Pro", Arial, sans-serif';
  rgd.fillText('NGUY CƠ SẠT LỞ RẤT CAO', 256, 268);
  const rainGaugeDangerMap = track(configureTexture(new THREE.CanvasTexture(rgDanger), true, maxAniso, 1, 1));
  rainGaugeDangerMap.wrapS = THREE.ClampToEdgeWrapping;
  rainGaugeDangerMap.wrapT = THREE.ClampToEdgeWrapping;

  // Digital rain gauge screen texture (Safe / Reinforced mode)
  const rgSafe = document.createElement('canvas');
  rgSafe.width = 512;
  rgSafe.height = 320;
  const rgs = rgSafe.getContext('2d')!;
  rgs.fillStyle = '#081b15';
  rgs.fillRect(0, 0, 512, 320);
  rgs.strokeStyle = '#22c55e';
  rgs.lineWidth = 10;
  rgs.strokeRect(10, 10, 492, 300);
  rgs.fillStyle = '#16a34a';
  rgs.fillRect(20, 20, 472, 62);
  rgs.fillStyle = '#ffffff';
  rgs.font = 'bold 34px "Be Vietnam Pro", Arial, sans-serif';
  rgs.textAlign = 'center';
  rgs.fillText('ĐÃ GIA CỐ AN TOÀN', 256, 63);
  rgs.fillStyle = '#4ade80';
  rgs.font = 'bold 84px "JetBrains Mono", monospace';
  rgs.fillText('18mm', 256, 195);
  rgs.fillStyle = '#bbf7d0';
  rgs.font = 'bold 28px "Be Vietnam Pro", Arial, sans-serif';
  rgs.fillText('KÈ RỌ ĐÁ & RỪNG PHÒNG HỘ', 256, 268);
  const rainGaugeSafeMap = track(configureTexture(new THREE.CanvasTexture(rgSafe), true, maxAniso, 1, 1));
  rainGaugeSafeMap.wrapS = THREE.ClampToEdgeWrapping;
  rainGaugeSafeMap.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Soft radial contact shadow disc
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 128;
  csCanvas.height = 128;
  const csctx = csCanvas.getContext('2d')!;
  const csGrad = csctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  csGrad.addColorStop(0.65, 'rgba(0,0,0,0.24)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csctx.fillStyle = csGrad;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = track(configureTexture(new THREE.CanvasTexture(csCanvas), true, 1, 1, 1));

  // 14. Weathered timber plank texture + bump (knots, plank seams, damp edge)
  const wpCanvas = document.createElement('canvas');
  wpCanvas.width = 256;
  wpCanvas.height = 256;
  const wpctx = wpCanvas.getContext('2d')!;
  const wprng = seededRandom(707);
  wpctx.fillStyle = '#5c3c24';
  wpctx.fillRect(0, 0, 256, 256);
  const wpbCanvas = document.createElement('canvas');
  wpbCanvas.width = 256;
  wpbCanvas.height = 256;
  const wpbctx = wpbCanvas.getContext('2d')!;
  wpbctx.fillStyle = '#808080';
  wpbctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 6; p++) {
    const py = p * (256 / 6);
    const ph = 256 / 6;
    const tone = Math.floor(-12 + wprng() * 24);
    wpctx.fillStyle = `rgb(${92 + tone},${60 + Math.floor(tone * 0.7)},${36 + Math.floor(tone * 0.5)})`;
    wpctx.fillRect(0, py, 256, ph - 2);
    // Grain lines
    for (let g = 0; g < 22; g++) {
      const gy = py + wprng() * (ph - 3);
      wpctx.fillStyle = wprng() > 0.5 ? 'rgba(34,20,10,0.28)' : 'rgba(138,94,58,0.2)';
      wpctx.fillRect(0, gy, 256, 1 + wprng() * 2);
      const bv = wprng() > 0.5 ? 105 : 155;
      wpbctx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
      wpbctx.fillRect(0, gy, 256, 1.5);
    }
    // Wood knot
    if (wprng() > 0.4) {
      const kx = 24 + wprng() * 208;
      const ky = py + 10 + wprng() * (ph - 20);
      wpctx.fillStyle = 'rgba(32,18,10,0.55)';
      wpctx.beginPath();
      wpctx.ellipse(kx, ky, 7 + wprng() * 4, 3.5 + wprng() * 2, 0, 0, Math.PI * 2);
      wpctx.fill();
      wpbctx.fillStyle = 'rgba(40,40,40,0.6)';
      wpbctx.beginPath();
      wpbctx.ellipse(kx, ky, 7, 3.5, 0, 0, Math.PI * 2);
      wpbctx.fill();
    }
    // Plank seam
    wpctx.fillStyle = 'rgba(18,10,6,0.72)';
    wpctx.fillRect(0, py + ph - 2, 256, 2);
    wpbctx.fillStyle = '#202020';
    wpbctx.fillRect(0, py + ph - 2, 256, 2);
  }
  const woodPlankMap = track(configureTexture(new THREE.CanvasTexture(wpCanvas), true, maxAniso, 2, 2));
  const woodBumpMap = track(configureTexture(new THREE.CanvasTexture(wpbCanvas), false, maxAniso, 2, 2));

  // 15. Corrugated weathered tin roof texture + bump (rain streaks, subtle rust)
  const ctCanvas = document.createElement('canvas');
  ctCanvas.width = 256;
  ctCanvas.height = 256;
  const ctctx = ctCanvas.getContext('2d')!;
  const ctbCanvas = document.createElement('canvas');
  ctbCanvas.width = 256;
  ctbCanvas.height = 256;
  const ctbctx = ctbCanvas.getContext('2d')!;
  const ctrng = seededRandom(808);
  ctctx.fillStyle = '#4e5861';
  ctctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 2 * 14) * 0.5 + 0.5;
    const c = Math.floor(54 + wave * 42);
    ctctx.fillStyle = `rgb(${c},${c + 5},${c + 10})`;
    ctctx.fillRect(x, 0, 1, 256);
    const b = Math.floor(40 + wave * 175);
    ctbctx.fillStyle = `rgb(${b},${b},${b})`;
    ctbctx.fillRect(x, 0, 1, 256);
  }
  // Rain streaks & slight rust patches
  for (let i = 0; i < 45; i++) {
    const x = ctrng() * 256;
    const y = ctrng() * 256;
    const isRust = ctrng() > 0.62;
    ctctx.fillStyle = isRust ? 'rgba(115,58,30,0.34)' : 'rgba(28,34,40,0.32)';
    ctctx.fillRect(x, y, 4 + ctrng() * 14, 18 + ctrng() * 72);
  }
  const corrugatedTinMap = track(configureTexture(new THREE.CanvasTexture(ctCanvas), true, maxAniso, 3, 2));
  const corrugatedTinBump = track(configureTexture(new THREE.CanvasTexture(ctbCanvas), false, maxAniso, 3, 2));

  // 16. Bamboo pole joints texture
  const bnCanvas = document.createElement('canvas');
  bnCanvas.width = 128;
  bnCanvas.height = 256;
  const bnctx = bnCanvas.getContext('2d')!;
  bnctx.fillStyle = '#6f6538';
  bnctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 40; i++) {
    bnctx.fillStyle = ctrng() > 0.5 ? 'rgba(136,126,72,0.35)' : 'rgba(56,50,24,0.35)';
    bnctx.fillRect(ctrng() * 128, 0, 1 + ctrng() * 2, 256);
  }
  for (const ny of [42, 108, 174, 238]) {
    bnctx.fillStyle = 'rgba(42,36,16,0.75)';
    bnctx.fillRect(0, ny - 3, 128, 6);
    bnctx.fillStyle = 'rgba(168,158,96,0.45)';
    bnctx.fillRect(0, ny + 3, 128, 2);
  }
  const bambooNodeMap = track(configureTexture(new THREE.CanvasTexture(bnCanvas), true, maxAniso, 1, 2));

  // 17. Subtle fabric weave texture (for NPC garments)
  const fwCanvas = document.createElement('canvas');
  fwCanvas.width = 128;
  fwCanvas.height = 128;
  const fwctx = fwCanvas.getContext('2d')!;
  fwctx.fillStyle = '#e6e6e6';
  fwctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 4) {
    fwctx.fillStyle = 'rgba(160,160,160,0.32)';
    fwctx.fillRect(i, 0, 1, 128);
    fwctx.fillRect(0, i, 128, 1);
  }
  for (let i = 0; i < 200; i++) {
    const v = Math.floor(205 + ctrng() * 45);
    fwctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    fwctx.fillRect(ctrng() * 128, ctrng() * 128, 3, 3);
  }
  const fabricWeaveMap = track(configureTexture(new THREE.CanvasTexture(fwCanvas), true, 1, 3, 3));

  // 18. Soft warm radial halo sprite (for practical bulbs, lanterns & windows)
  const hlCanvas = document.createElement('canvas');
  hlCanvas.width = 128;
  hlCanvas.height = 128;
  const hlctx = hlCanvas.getContext('2d')!;
  const hlGrad = hlctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  hlGrad.addColorStop(0, 'rgba(255,244,200,0.95)');
  hlGrad.addColorStop(0.22, 'rgba(255,196,105,0.62)');
  hlGrad.addColorStop(0.55, 'rgba(255,148,54,0.2)');
  hlGrad.addColorStop(1, 'rgba(255,120,30,0)');
  hlctx.fillStyle = hlGrad;
  hlctx.fillRect(0, 0, 128, 128);
  const warmHaloMap = track(configureTexture(new THREE.CanvasTexture(hlCanvas), true, 1, 1, 1));
  warmHaloMap.wrapS = THREE.ClampToEdgeWrapping;
  warmHaloMap.wrapT = THREE.ClampToEdgeWrapping;

  // 19. Soft smoke / steam / low mist puff sprite
  const smCanvas = document.createElement('canvas');
  smCanvas.width = 128;
  smCanvas.height = 128;
  const smctx = smCanvas.getContext('2d')!;
  const smGrad = smctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  smGrad.addColorStop(0, 'rgba(235,240,248,0.65)');
  smGrad.addColorStop(0.45, 'rgba(205,215,228,0.32)');
  smGrad.addColorStop(1, 'rgba(185,198,215,0)');
  smctx.fillStyle = smGrad;
  smctx.fillRect(0, 0, 128, 128);
  const smokePuffMap = track(configureTexture(new THREE.CanvasTexture(smCanvas), true, 1, 1, 1));
  smokePuffMap.wrapS = THREE.ClampToEdgeWrapping;
  smokePuffMap.wrapT = THREE.ClampToEdgeWrapping;

  // 20. Fake AO linear dark-to-clear gradient decal (wall bases & eaves)
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 32;
  aoCanvas.height = 64;
  const aoctx = aoCanvas.getContext('2d')!;
  const aoGrad = aoctx.createLinearGradient(0, 0, 0, 64);
  aoGrad.addColorStop(0, 'rgba(5,8,14,0)');
  aoGrad.addColorStop(0.55, 'rgba(5,8,14,0.28)');
  aoGrad.addColorStop(1, 'rgba(4,6,10,0.72)');
  aoctx.fillStyle = aoGrad;
  aoctx.fillRect(0, 0, 32, 64);
  const aoGradientMap = track(configureTexture(new THREE.CanvasTexture(aoCanvas), true, 1, 1, 1));
  aoGradientMap.wrapS = THREE.ClampToEdgeWrapping;
  aoGradientMap.wrapT = THREE.ClampToEdgeWrapping;

  // 21. Damp weathered red-brown brick plinth texture + matching bump map
  const brCanvas = document.createElement('canvas');
  brCanvas.width = 512;
  brCanvas.height = 256;
  const brctx = brCanvas.getContext('2d')!;
  const brbCanvas = document.createElement('canvas');
  brbCanvas.width = 512;
  brbCanvas.height = 256;
  const brbctx = brbCanvas.getContext('2d')!;
  const brng = seededRandom(5101);
  // Damp mossy dark mortar base
  brctx.fillStyle = '#2d2926';
  brctx.fillRect(0, 0, 512, 256);
  brbctx.fillStyle = '#383838';
  brbctx.fillRect(0, 0, 512, 256);
  const brickRows = 8;
  const brickCols = 8;
  const bh = 256 / brickRows;
  const bw = 512 / brickCols;
  for (let row = 0; row < brickRows; row++) {
    const offX = (row % 2) * (bw * 0.5);
    for (let col = -1; col <= brickCols; col++) {
      const bx = col * bw + offX + 3;
      const by = row * bh + 3;
      const rw = bw - 6;
      const rh = bh - 6;
      const v = brng();
      // Rich highland kiln-fired damp clay brick tones
      const r = Math.floor(88 + v * 46);
      const g = Math.floor(42 + v * 26);
      const b = Math.floor(32 + v * 18);
      brctx.fillStyle = `rgb(${r},${g},${b})`;
      brctx.fillRect(bx, by, rw, rh);
      // Darker wet edge along bottom courses
      if (row >= 5) {
        brctx.fillStyle = `rgba(18, 22, 16, ${0.22 + (row - 5) * 0.14})`;
        brctx.fillRect(bx, by, rw, rh);
      }
      // Subtle moss stain flecks
      if (brng() > 0.58) {
        brctx.fillStyle = 'rgba(42, 62, 32, 0.34)';
        brctx.fillRect(bx + brng() * (rw * 0.5), by + rh * 0.55, 8 + brng() * 14, rh * 0.42);
      }
      // Fine surface chips
      const bv = Math.floor(175 + v * 58);
      brbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      brbctx.fillRect(bx, by, rw, rh);
    }
  }
  // Bottom-up wet mud splash darkening
  const mudGrad = brctx.createLinearGradient(0, 140, 0, 256);
  mudGrad.addColorStop(0, 'rgba(18, 16, 14, 0)');
  mudGrad.addColorStop(1, 'rgba(14, 12, 10, 0.55)');
  brctx.fillStyle = mudGrad;
  brctx.fillRect(0, 140, 512, 116);
  const brickPlinthMap = track(configureTexture(new THREE.CanvasTexture(brCanvas), true, maxAniso, 3, 1));
  const brickPlinthBump = track(configureTexture(new THREE.CanvasTexture(brbCanvas), false, maxAniso, 3, 1));

  // 22. Cozy warm interior glowing window glass gradient (tungsten bulb warmth + curtain hint)
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 256;
  winCanvas.height = 256;
  const wictx = winCanvas.getContext('2d')!;
  const winGrad = wictx.createRadialGradient(128, 92, 14, 128, 128, 165);
  winGrad.addColorStop(0, '#fff7cf');
  winGrad.addColorStop(0.28, '#ffd275');
  winGrad.addColorStop(0.65, '#d97c24');
  winGrad.addColorStop(1, '#5e2c10');
  wictx.fillStyle = winGrad;
  wictx.fillRect(0, 0, 256, 256);
  // Subtle interior curtain folds along both sides for authentic depth
  wictx.fillStyle = 'rgba(58, 28, 14, 0.42)';
  wictx.beginPath();
  wictx.moveTo(0, 0);
  wictx.lineTo(54, 0);
  wictx.quadraticCurveTo(32, 130, 62, 256);
  wictx.lineTo(0, 256);
  wictx.closePath();
  wictx.fill();
  wictx.beginPath();
  wictx.moveTo(256, 0);
  wictx.lineTo(202, 0);
  wictx.quadraticCurveTo(224, 130, 194, 256);
  wictx.lineTo(256, 256);
  wictx.closePath();
  wictx.fill();
  // Subtle raindrop streaks on glass
  wictx.strokeStyle = 'rgba(255, 248, 220, 0.22)';
  wictx.lineWidth = 2;
  for (let i = 0; i < 20; i++) {
    const rx = 20 + (i * 41) % 216;
    const ry = 10 + (i * 59) % 190;
    wictx.beginPath();
    wictx.moveTo(rx, ry);
    wictx.lineTo(rx - 3, ry + 26 + (i % 3) * 14);
    wictx.stroke();
  }
  const warmWindowMap = track(configureTexture(new THREE.CanvasTexture(winCanvas), true, 1, 1, 1));
  warmWindowMap.wrapS = THREE.ClampToEdgeWrapping;
  warmWindowMap.wrapT = THREE.ClampToEdgeWrapping;

  // 23. Jagged wall plaster crack with pale exposed mortar rim & damp seepage halo
  const crCanvas = document.createElement('canvas');
  crCanvas.width = 256;
  crCanvas.height = 512;
  const crctx = crCanvas.getContext('2d')!;
  crctx.clearRect(0, 0, 256, 512);
  // Subtle damp seepage stain behind crack
  const dampGrad = crctx.createRadialGradient(128, 240, 10, 128, 240, 118);
  dampGrad.addColorStop(0, 'rgba(38, 30, 22, 0.56)');
  dampGrad.addColorStop(0.6, 'rgba(54, 42, 30, 0.26)');
  dampGrad.addColorStop(1, 'rgba(54, 42, 30, 0)');
  crctx.fillStyle = dampGrad;
  crctx.fillRect(0, 0, 256, 512);
  const drawCrackPath = (pts: Array<[number, number]>, width: number, stroke: string) => {
    crctx.strokeStyle = stroke;
    crctx.lineWidth = width;
    crctx.lineJoin = 'round';
    crctx.lineCap = 'round';
    crctx.beginPath();
    crctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) crctx.lineTo(pts[i][0], pts[i][1]);
    crctx.stroke();
  };
  const mainCrack: Array<[number, number]> = [
    [152, 22], [136, 78], [148, 134], [122, 198], [134, 256], [108, 326], [120, 392], [104, 476],
  ];
  const branchA: Array<[number, number]> = [
    [122, 198], [88, 228], [64, 272], [44, 308],
  ];
  const branchB: Array<[number, number]> = [
    [134, 256], [166, 294], [182, 338], [206, 368],
  ];
  // Pale chipped plaster mortar rim
  drawCrackPath(mainCrack, 17, 'rgba(218, 206, 186, 0.72)');
  drawCrackPath(branchA, 11, 'rgba(214, 202, 182, 0.62)');
  drawCrackPath(branchB, 10, 'rgba(214, 202, 182, 0.58)');
  // Deep interior fracture fissure
  drawCrackPath(mainCrack, 7, '#160f0a');
  drawCrackPath(branchA, 4.5, '#1a120c');
  drawCrackPath(branchB, 4, '#1a120c');
  const wallCrackMap = track(configureTexture(new THREE.CanvasTexture(crCanvas), true, 1, 1, 1));
  wallCrackMap.wrapS = THREE.ClampToEdgeWrapping;
  wallCrackMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    slopeClayMap,
    slopeClayBump,
    slopeGreenMap,
    asphaltMap,
    asphaltRoughness,
    mudWaterMap,
    cleanWaterMap,
    rockMap,
    rockBump,
    leafSprigMap,
    bambooLeafMap,
    gabionMap,
    gabionBump,
    barkMap,
    warningSignMap,
    kmPostMap,
    rainGaugeDangerMap,
    rainGaugeSafeMap,
    contactShadowMap,
    woodPlankMap,
    woodBumpMap,
    corrugatedTinMap,
    corrugatedTinBump,
    bambooNodeMap,
    fabricWeaveMap,
    warmHaloMap,
    smokePuffMap,
    aoGradientMap,
    brickPlinthMap,
    brickPlinthBump,
    warmWindowMap,
    wallCrackMap,
    disposeAll: () => all.forEach((t) => t.dispose()),
  };
}

/**
 * Generates weathered handwritten-style Vietnamese wooden/enamel signage texture.
 */
export function createVietnameseSignTexture(
  title: string,
  subtitle?: string,
  bgHex = '#4a321d',
  fgHex = '#fef3c7',
  borderHex = '#d9a441'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const rng = seededRandom(title.length * 97 + 13);

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  // Subtle wood/weather streaks
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,245,220,0.06)';
    ctx.fillRect(0, rng() * 192, 512, 2 + rng() * 5);
  }
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = subtitle
    ? 'bold 44px "Be Vietnam Pro", Arial, sans-serif'
    : 'bold 50px "Be Vietnam Pro", Arial, sans-serif';
  ctx.fillText(title, 256, subtitle ? 76 : 96);
  if (subtitle) {
    ctx.font = '600 28px "Be Vietnam Pro", Arial, sans-serif';
    ctx.fillStyle = 'rgba(254, 240, 190, 0.9)';
    ctx.fillText(subtitle, 256, 134);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
