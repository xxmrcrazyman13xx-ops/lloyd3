import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Seeded pseudo-random for deterministic rich textures
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RoomTextureSet {
  // Albedo maps (sRGB)
  woodColor: THREE.CanvasTexture;
  walnutColor: THREE.CanvasTexture;
  brickColor: THREE.CanvasTexture;
  rugColor: THREE.CanvasTexture;
  paintingColor: THREE.CanvasTexture;
  snowSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;

  // Linear PBR data maps (NoColorSpace)
  woodBump: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  walnutRoughness: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  brickRoughness: THREE.CanvasTexture;
  rugBump: THREE.CanvasTexture;
  paperBump: THREE.CanvasTexture;
  paperRoughness: THREE.CanvasTexture;
  ribbonBump: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  brushedMetalRoughness: THREE.CanvasTexture;
  matteGrainBump: THREE.CanvasTexture;
  matteGrainRoughness: THREE.CanvasTexture;
  edgeCavityAO: THREE.CanvasTexture;

  // New realistic surface, foliage, lunar, patio & carved message maps
  cardboardColor: THREE.CanvasTexture;
  cardboardBump: THREE.CanvasTexture;
  canvasWeaveBump: THREE.CanvasTexture;
  pineNeedleColor: THREE.CanvasTexture;
  pineNeedleAlpha: THREE.CanvasTexture;
  moonColor: THREE.CanvasTexture;
  moonBump: THREE.CanvasTexture;
  porchWoodColor: THREE.CanvasTexture;
  porchWoodBump: THREE.CanvasTexture;
  lloydMessageColor: THREE.CanvasTexture;
  lloydMessageBump: THREE.CanvasTexture;
  pawPrint: THREE.CanvasTexture;

  setAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

let cachedRoomTextures: RoomTextureSet | null = null;

export function disposeRoomTextures(): void {
  if (cachedRoomTextures) {
    cachedRoomTextures.dispose();
  }
}

export function getRoomTextures(anisotropy = 4): RoomTextureSet {
  if (cachedRoomTextures) {
    cachedRoomTextures.setAnisotropy(anisotropy);
    return cachedRoomTextures;
  }

  const rand = mulberry32(1225);

  // 1. Hardwood oak floor (albedo + bump + linear roughness)
  const [wc, wctx] = createCanvas(512, 512);
  const [wbc, wbctx] = createCanvas(512, 512);
  const [wrc, wrctx] = createCanvas(512, 512);
  const plankCount = 8;
  const plankH = 512 / plankCount;
  wctx.fillStyle = '#3a2315';
  wctx.fillRect(0, 0, 512, 512);
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 512, 512);
  wrctx.fillStyle = '#929292'; // ~0.57 baseline roughness
  wrctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const toneShift = (rand() - 0.5) * 26;
    const r = Math.round(92 + toneShift);
    const g = Math.round(56 + toneShift * 0.7);
    const b = Math.round(33 + toneShift * 0.45);
    wctx.fillStyle = `rgb(${r},${g},${b})`;
    wctx.fillRect(0, y + 2, 512, plankH - 3);

    // Subtle per-plank gloss variation (varnish wear)
    const plankRough = Math.round(126 + (rand() - 0.5) * 44);
    wrctx.fillStyle = `rgb(${plankRough},${plankRough},${plankRough})`;
    wrctx.fillRect(0, y + 2, 512, plankH - 3);

    // Subtle horizontal wood grain streaks
    for (let s = 0; s < 32; s++) {
      const sy = y + 3 + rand() * (plankH - 6);
      const alpha = 0.05 + rand() * 0.1;
      wctx.strokeStyle =
        rand() > 0.45 ? `rgba(38,20,10,${alpha})` : `rgba(165,112,72,${alpha * 0.7})`;
      wctx.lineWidth = 1 + rand() * 1.5;
      wctx.beginPath();
      wctx.moveTo(0, sy);
      wctx.bezierCurveTo(170, sy + (rand() - 0.5) * 6, 340, sy + (rand() - 0.5) * 6, 512, sy);
      wctx.stroke();

      const bv = rand() > 0.5 ? 155 : 92;
      wbctx.strokeStyle = `rgba(${bv},${bv},${bv},0.22)`;
      wbctx.beginPath();
      wbctx.moveTo(0, sy);
      wbctx.lineTo(512, sy);
      wbctx.stroke();

      const rv = rand() > 0.5 ? 175 : 108;
      wrctx.strokeStyle = `rgba(${rv},${rv},${rv},0.26)`;
      wrctx.beginPath();
      wrctx.moveTo(0, sy);
      wrctx.lineTo(512, sy);
      wrctx.stroke();
    }

    // Staggered vertical plank seams
    const jointX = Math.floor(((i * 197 + 80) % 420) + 40);
    wctx.fillStyle = 'rgba(20,11,6,0.78)';
    wctx.fillRect(0, y, 512, 2);
    wctx.fillRect(jointX, y, 2, plankH);

    wbctx.fillStyle = '#181818';
    wbctx.fillRect(0, y, 512, 2);
    wbctx.fillRect(jointX, y, 2, plankH);

    // High roughness inside recessed plank joints
    wrctx.fillStyle = '#e8e8e8';
    wrctx.fillRect(0, y, 512, 2);
    wrctx.fillRect(jointX, y, 2, plankH);
  }
  const woodColor = finalizeTexture(wc, true, 4, 4, anisotropy);
  const woodBump = finalizeTexture(wbc, false, 4, 4, anisotropy);
  const woodRoughness = finalizeTexture(wrc, false, 4, 4, anisotropy);

  // 2. Dark walnut tabletop wood (albedo + bump + linear roughness)
  const [walC, walCtx] = createCanvas(512, 256);
  const [walBC, walBCtx] = createCanvas(512, 256);
  const [walRC, walRCtx] = createCanvas(512, 256);
  walCtx.fillStyle = '#3b2416';
  walCtx.fillRect(0, 0, 512, 256);
  walBCtx.fillStyle = '#808080';
  walBCtx.fillRect(0, 0, 512, 256);
  walRCtx.fillStyle = '#6c6c6c'; // polished satin walnut ~0.42
  walRCtx.fillRect(0, 0, 512, 256);

  for (let s = 0; s < 160; s++) {
    const sy = rand() * 256;
    const alpha = 0.06 + rand() * 0.14;
    const curve1 = (rand() - 0.5) * 14;
    const curve2 = (rand() - 0.5) * 14;
    const lw = 1 + rand() * 2.2;
    walCtx.strokeStyle =
      rand() > 0.4 ? `rgba(22,12,6,${alpha})` : `rgba(116,74,44,${alpha * 0.8})`;
    walCtx.lineWidth = lw;
    walCtx.beginPath();
    walCtx.moveTo(0, sy);
    walCtx.bezierCurveTo(170, sy + curve1, 340, sy + curve2, 512, sy);
    walCtx.stroke();

    const bv = rand() > 0.45 ? 112 : 148;
    walBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.28)`;
    walBCtx.lineWidth = lw;
    walBCtx.beginPath();
    walBCtx.moveTo(0, sy);
    walBCtx.bezierCurveTo(170, sy + curve1, 340, sy + curve2, 512, sy);
    walBCtx.stroke();

    const rv = rand() > 0.45 ? 88 : 138;
    walRCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.22)`;
    walRCtx.lineWidth = lw;
    walRCtx.beginPath();
    walRCtx.moveTo(0, sy);
    walRCtx.bezierCurveTo(170, sy + curve1, 340, sy + curve2, 512, sy);
    walRCtx.stroke();
  }
  // Micro-surface polish scratches on tabletop
  for (let m = 0; m < 40; m++) {
    const mx = rand() * 512;
    const my = rand() * 256;
    walRCtx.strokeStyle = 'rgba(195,195,195,0.12)';
    walRCtx.lineWidth = 0.8;
    walRCtx.beginPath();
    walRCtx.moveTo(mx, my);
    walRCtx.lineTo(mx + (rand() - 0.5) * 44, my + (rand() - 0.5) * 14);
    walRCtx.stroke();
  }
  const walnutColor = finalizeTexture(walC, true, 1, 1, anisotropy);
  const walnutBump = finalizeTexture(walBC, false, 1, 1, anisotropy);
  const walnutRoughness = finalizeTexture(walRC, false, 1, 1, anisotropy);

  // 3. Fireplace warm brick & mortar (albedo + bump + linear roughness)
  const [bc, bctx] = createCanvas(512, 512);
  const [bbc, bbctx] = createCanvas(512, 512);
  const [brc, brctx] = createCanvas(512, 512);
  bctx.fillStyle = '#6f6255';
  bctx.fillRect(0, 0, 512, 512);
  bbctx.fillStyle = '#2c2c2c';
  bbctx.fillRect(0, 0, 512, 512);
  brctx.fillStyle = '#f2f2f2'; // matte sandy mortar
  brctx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 6;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const mortar = 4;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 1 ? cw / 2 : 0;
    for (let col = -1; col <= cols; col++) {
      const bx = col * cw + offset + mortar / 2;
      const by = row * rh + mortar / 2;
      const bw = cw - mortar;
      const bh = rh - mortar;

      const v = rand();
      const baseR = v < 0.25 ? 108 : v < 0.7 ? 132 : 88;
      const baseG = v < 0.25 ? 58 : v < 0.7 ? 64 : 52;
      const baseB = v < 0.25 ? 44 : v < 0.7 ? 47 : 43;
      const j = Math.round((rand() - 0.5) * 20);

      bctx.fillStyle = `rgb(${baseR + j},${baseG + Math.round(j * 0.6)},${baseB + Math.round(j * 0.5)})`;
      bctx.fillRect(bx, by, bw, bh);

      const bRough = Math.round(205 + (rand() - 0.5) * 34);
      brctx.fillStyle = `rgb(${bRough},${bRough},${bRough})`;
      brctx.fillRect(bx, by, bw, bh);

      // Edge cavity darkening around each brick perimeter
      bctx.strokeStyle = 'rgba(22,14,10,0.28)';
      bctx.lineWidth = 2;
      bctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

      // Brick pitting / soot speckle
      for (let sp = 0; sp < 16; sp++) {
        const sx = bx + rand() * bw;
        const sy = by + rand() * bh;
        const sw = 2 + rand() * 6;
        const sh = 2 + rand() * 4;
        bctx.fillStyle =
          rand() > 0.5
            ? `rgba(34,20,16,${0.12 + rand() * 0.16})`
            : `rgba(176,120,92,${0.08 + rand() * 0.1})`;
        bctx.fillRect(sx, sy, sw, sh);
        brctx.fillStyle = rand() > 0.5 ? 'rgba(245,245,245,0.28)' : 'rgba(175,175,175,0.24)';
        brctx.fillRect(sx, sy, sw, sh);
      }

      const bumpVal = Math.round(184 + (rand() - 0.5) * 40);
      bbctx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bbctx.fillRect(bx, by, bw, bh);
    }
  }
  const brickColor = finalizeTexture(bc, true, 2, 2, anisotropy);
  const brickBump = finalizeTexture(bbc, false, 2, 2, anisotropy);
  const brickRoughness = finalizeTexture(brc, false, 2, 2, anisotropy);

  // 4. Woven holiday cream & burgundy area rug (albedo + weave bump)
  const [rc, rctx] = createCanvas(512, 512);
  const [rbc, rbctx] = createCanvas(512, 512);
  rctx.fillStyle = '#5d2024';
  rctx.fillRect(0, 0, 512, 512);
  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 4) {
    rctx.fillStyle = i % 8 === 0 ? 'rgba(255,235,210,0.04)' : 'rgba(20,8,8,0.08)';
    rctx.fillRect(0, i, 512, 2);
    rctx.fillRect(i, 0, 2, 512);
    rbctx.fillStyle = i % 8 === 0 ? '#a4a4a4' : '#5f5f5f';
    rbctx.fillRect(0, i, 512, 2);
    rbctx.fillRect(i, 0, 2, 512);
  }
  rctx.strokeStyle = '#c89e5c';
  rctx.lineWidth = 10;
  rctx.strokeRect(24, 24, 464, 464);
  rctx.strokeStyle = '#e7d6be';
  rctx.lineWidth = 4;
  rctx.strokeRect(44, 44, 424, 424);
  rctx.fillStyle = '#6f292d';
  rctx.fillRect(62, 62, 388, 388);
  rctx.strokeStyle = 'rgba(218, 178, 112, 0.45)';
  rctx.lineWidth = 3;
  for (let gx = 100; gx <= 412; gx += 78) {
    for (let gy = 100; gy <= 412; gy += 78) {
      rctx.beginPath();
      rctx.moveTo(gx, gy - 24);
      rctx.lineTo(gx + 24, gy);
      rctx.lineTo(gx, gy + 24);
      rctx.lineTo(gx - 24, gy);
      rctx.closePath();
      rctx.stroke();
    }
  }
  rctx.fillStyle = 'rgba(232, 210, 174, 0.16)';
  rctx.beginPath();
  rctx.arc(256, 256, 78, 0, Math.PI * 2);
  rctx.fill();
  rctx.strokeStyle = '#c89e5c';
  rctx.lineWidth = 4;
  rctx.stroke();
  const rugColor = finalizeTexture(rc, true, 1, 1, anisotropy);
  const rugBump = finalizeTexture(rbc, false, 2, 2, anisotropy);

  // 5. Matte linen wrapping paper (bump + linear roughness)
  const [pc, pctx] = createCanvas(256, 256);
  const [prc, prctx] = createCanvas(256, 256);
  pctx.fillStyle = '#808080';
  pctx.fillRect(0, 0, 256, 256);
  prctx.fillStyle = '#c6c6c6'; // matte paper ~0.77
  prctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    pctx.fillStyle = i % 8 === 0 ? '#989898' : '#686868';
    pctx.fillRect(0, i, 256, 2);
    pctx.fillStyle = i % 8 === 0 ? 'rgba(155,155,155,0.4)' : 'rgba(105,105,105,0.4)';
    pctx.fillRect(i, 0, 2, 256);
    prctx.fillStyle = i % 8 === 0 ? '#b6b6b6' : '#dcdcdc';
    prctx.fillRect(0, i, 256, 2);
  }
  const paperBump = finalizeTexture(pc, false, 3, 3, anisotropy);
  const paperRoughness = finalizeTexture(prc, false, 3, 3, anisotropy);

  // 6. Satin ribbon subtle weave bump
  const [ribC, ribCtx] = createCanvas(128, 128);
  ribCtx.fillStyle = '#808080';
  ribCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 2) {
    ribCtx.fillStyle = i % 4 === 0 ? '#989898' : '#686868';
    ribCtx.fillRect(0, i, 128, 1);
  }
  const ribbonBump = finalizeTexture(ribC, false, 6, 1, anisotropy);

  // 7. Brushed metal micro-scratch & anisotropic directionality (bump + linear roughness)
  const [bmc, bmctx] = createCanvas(256, 256);
  const [bmrc, bmrctx] = createCanvas(256, 256);
  bmctx.fillStyle = '#808080';
  bmctx.fillRect(0, 0, 256, 256);
  bmrctx.fillStyle = '#484848'; // metallic satin base ~0.28
  bmrctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const y = rand() * 256;
    const x = rand() * 256;
    const len = 30 + rand() * 140;
    const bv = rand() > 0.5 ? 156 : 102;
    bmctx.strokeStyle = `rgba(${bv},${bv},${bv},${0.18 + rand() * 0.25})`;
    bmctx.lineWidth = 0.7 + rand() * 0.8;
    bmctx.beginPath();
    bmctx.moveTo(x, y);
    bmctx.lineTo(x + len, y + (rand() - 0.5) * 1.2);
    bmctx.stroke();

    const rv = rand() > 0.4 ? 105 : 46;
    bmrctx.strokeStyle = `rgba(${rv},${rv},${rv},${0.2 + rand() * 0.3})`;
    bmrctx.lineWidth = 0.8 + rand() * 0.7;
    bmrctx.beginPath();
    bmrctx.moveTo(x, y);
    bmrctx.lineTo(x + len, y + (rand() - 0.5) * 1.0);
    bmrctx.stroke();
  }
  // Subtle micro diagonal handling scratches
  for (let i = 0; i < 36; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const dx = (rand() - 0.5) * 40;
    const dy = (rand() - 0.5) * 28;
    bmrctx.strokeStyle = 'rgba(135,135,135,0.22)';
    bmrctx.beginPath();
    bmrctx.moveTo(x, y);
    bmrctx.lineTo(x + dx, y + dy);
    bmrctx.stroke();
  }
  const brushedMetalBump = finalizeTexture(bmc, false, 2, 2, anisotropy);
  const brushedMetalRoughness = finalizeTexture(bmrc, false, 2, 2, anisotropy);

  // 8. Fine matte grain / stipple (painted wood, plaster, stone, plush fabric, skin)
  const grainSize = 256;
  const grainBumpData = new Uint8Array(grainSize * grainSize * 4);
  const grainRoughData = new Uint8Array(grainSize * grainSize * 4);
  for (let i = 0; i < grainSize * grainSize; i++) {
    const n = (rand() - 0.5) * 42;
    const bv = Math.max(0, Math.min(255, Math.round(128 + n)));
    const rv = Math.max(0, Math.min(255, Math.round(196 + n * 0.8)));
    const o = i * 4;
    grainBumpData[o] = bv;
    grainBumpData[o + 1] = bv;
    grainBumpData[o + 2] = bv;
    grainBumpData[o + 3] = 255;

    grainRoughData[o] = rv;
    grainRoughData[o + 1] = rv;
    grainRoughData[o + 2] = rv;
    grainRoughData[o + 3] = 255;
  }
  const matteGrainBumpCanvas = document.createElement('canvas');
  matteGrainBumpCanvas.width = grainSize;
  matteGrainBumpCanvas.height = grainSize;
  matteGrainBumpCanvas
    .getContext('2d')!
    .putImageData(new ImageData(new Uint8ClampedArray(grainBumpData), grainSize, grainSize), 0, 0);
  const matteGrainBump = finalizeTexture(matteGrainBumpCanvas, false, 4, 4, anisotropy);

  const matteGrainRoughCanvas = document.createElement('canvas');
  matteGrainRoughCanvas.width = grainSize;
  matteGrainRoughCanvas.height = grainSize;
  matteGrainRoughCanvas
    .getContext('2d')!
    .putImageData(new ImageData(new Uint8ClampedArray(grainRoughData), grainSize, grainSize), 0, 0);
  const matteGrainRoughness = finalizeTexture(matteGrainRoughCanvas, false, 4, 4, anisotropy);

  // 9. Tileable subtle edge-wear / cavity AO darkening map for panels, seams & box walls
  const [aoc, aoctx] = createCanvas(256, 256);
  aoctx.fillStyle = '#ffffff';
  aoctx.fillRect(0, 0, 256, 256);
  const aoGradLeft = aoctx.createLinearGradient(0, 0, 36, 0);
  aoGradLeft.addColorStop(0, 'rgba(0,0,0,0.28)');
  aoGradLeft.addColorStop(1, 'rgba(0,0,0,0)');
  aoctx.fillStyle = aoGradLeft;
  aoctx.fillRect(0, 0, 36, 256);
  const aoGradRight = aoctx.createLinearGradient(256, 0, 220, 0);
  aoGradRight.addColorStop(0, 'rgba(0,0,0,0.28)');
  aoGradRight.addColorStop(1, 'rgba(0,0,0,0)');
  aoctx.fillStyle = aoGradRight;
  aoctx.fillRect(220, 0, 36, 256);
  const aoGradTop = aoctx.createLinearGradient(0, 0, 0, 36);
  aoGradTop.addColorStop(0, 'rgba(0,0,0,0.25)');
  aoGradTop.addColorStop(1, 'rgba(0,0,0,0)');
  aoctx.fillStyle = aoGradTop;
  aoctx.fillRect(0, 0, 256, 36);
  const aoGradBot = aoctx.createLinearGradient(0, 256, 0, 220);
  aoGradBot.addColorStop(0, 'rgba(0,0,0,0.3)');
  aoGradBot.addColorStop(1, 'rgba(0,0,0,0)');
  aoctx.fillStyle = aoGradBot;
  aoctx.fillRect(0, 220, 256, 36);
  const edgeCavityAO = finalizeTexture(aoc, false, 1, 1, 1);

  // 10. Mantlepiece winter forest oil painting
  const [artC, actx] = createCanvas(512, 340);
  const sky = actx.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, '#182436');
  sky.addColorStop(0.55, '#3b495c');
  sky.addColorStop(1, '#c58f68');
  actx.fillStyle = sky;
  actx.fillRect(0, 0, 512, 340);
  const moon = actx.createRadialGradient(365, 92, 6, 365, 92, 85);
  moon.addColorStop(0, 'rgba(255,244,216,0.95)');
  moon.addColorStop(0.3, 'rgba(255,220,170,0.45)');
  moon.addColorStop(1, 'rgba(255,200,140,0)');
  actx.fillStyle = moon;
  actx.fillRect(0, 0, 512, 340);
  actx.fillStyle = '#cfc7bc';
  actx.beginPath();
  actx.moveTo(0, 235);
  actx.quadraticCurveTo(140, 195, 285, 228);
  actx.quadraticCurveTo(420, 255, 512, 212);
  actx.lineTo(512, 340);
  actx.lineTo(0, 340);
  actx.closePath();
  actx.fill();
  for (let i = 0; i < 18; i++) {
    const tx = 18 + i * 28 + (rand() - 0.5) * 10;
    const th = 36 + rand() * 52;
    const ty = 222 + (rand() - 0.5) * 12;
    actx.fillStyle = i % 2 === 0 ? '#1f332c' : '#263f35';
    actx.beginPath();
    actx.moveTo(tx, ty - th);
    actx.lineTo(tx - 14, ty);
    actx.lineTo(tx + 14, ty);
    actx.closePath();
    actx.fill();
  }
  actx.fillStyle = '#4e3222';
  actx.fillRect(190, 212, 68, 42);
  actx.fillStyle = '#ece6dc';
  actx.beginPath();
  actx.moveTo(180, 216);
  actx.lineTo(224, 184);
  actx.lineTo(268, 216);
  actx.closePath();
  actx.fill();
  actx.fillStyle = '#ffbe5c';
  actx.fillRect(204, 226, 14, 14);
  actx.fillRect(230, 226, 14, 14);
  actx.fillStyle = 'rgba(255,250,240,0.65)';
  for (let f = 0; f < 55; f++) {
    actx.beginPath();
    actx.arc(rand() * 512, rand() * 290, 1 + rand() * 2, 0, Math.PI * 2);
    actx.fill();
  }
  const paintingColor = finalizeTexture(artC, true, 1, 1, anisotropy);

  // 11. Soft circular bokeh sprite for falling snow & fairy light halos
  const [sc, sctx] = createCanvas(64, 64);
  const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, 'rgba(255,250,242,1)');
  sg.addColorStop(0.45, 'rgba(255,244,228,0.65)');
  sg.addColorStop(1, 'rgba(255,240,220,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const snowSprite = finalizeTexture(sc, true, 1, 1, 1);

  // 12. Soft radial contact shadow decal
  const [csc, csctx] = createCanvas(128, 128);
  const csg = csctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  csg.addColorStop(0, 'rgba(8,4,2,0.72)');
  csg.addColorStop(0.55, 'rgba(8,4,2,0.32)');
  csg.addColorStop(1, 'rgba(8,4,2,0)');
  csctx.fillStyle = csg;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(csc, true, 1, 1, 1);

  // 13. Fluted kraft cardboard (interior box walls & wrapping paper reverse side)
  const [cbc, cbctx] = createCanvas(256, 256);
  const [cbbc, cbbctx] = createCanvas(256, 256);
  cbctx.fillStyle = '#9c7853';
  cbctx.fillRect(0, 0, 256, 256);
  cbbctx.fillStyle = '#808080';
  cbbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    cbctx.fillStyle = 'rgba(62,40,22,0.14)';
    cbctx.fillRect(0, y, 256, 2);
    cbbctx.fillStyle = '#a0a0a0';
    cbbctx.fillRect(0, y, 256, 3);
    cbbctx.fillStyle = '#606060';
    cbbctx.fillRect(0, y + 3, 256, 3);
  }
  for (let f = 0; f < 320; f++) {
    const fx = rand() * 256;
    const fy = rand() * 256;
    cbctx.fillStyle = rand() > 0.5 ? 'rgba(218,186,144,0.2)' : 'rgba(54,32,16,0.22)';
    cbctx.fillRect(fx, fy, 1 + rand() * 4, 1);
  }
  const cardboardColor = finalizeTexture(cbc, true, 2, 2, anisotropy);
  const cardboardBump = finalizeTexture(cbbc, false, 2, 2, anisotropy);

  // 14. Artist canvas linen weave bump (for customizable chimney painting)
  const [cvc, cvctx] = createCanvas(256, 256);
  cvctx.fillStyle = '#808080';
  cvctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    cvctx.fillStyle = i % 8 === 0 ? '#a2a2a2' : '#646464';
    cvctx.fillRect(0, i, 256, 2);
    cvctx.fillStyle = i % 8 === 0 ? 'rgba(175,175,175,0.45)' : 'rgba(90,90,90,0.45)';
    cvctx.fillRect(i, 0, 2, 256);
  }
  const canvasWeaveBump = finalizeTexture(cvc, false, 4, 4, anisotropy);

  // 15. Layered conifer pine needle cluster card (albedo + alpha cutout)
  const [pnc, pnctx] = createCanvas(256, 256);
  const [pna, pnactx] = createCanvas(256, 256);
  pnctx.clearRect(0, 0, 256, 256);
  pnactx.fillStyle = '#000000';
  pnactx.fillRect(0, 0, 256, 256);

  const drawTwig = (
    sx: number,
    sy: number,
    angle: number,
    length: number,
    needleCount: number,
  ) => {
    const ex = sx + Math.cos(angle) * length;
    const ey = sy + Math.sin(angle) * length;
    pnctx.strokeStyle = '#3c291b';
    pnctx.lineWidth = 4;
    pnctx.beginPath();
    pnctx.moveTo(sx, sy);
    pnctx.lineTo(ex, ey);
    pnctx.stroke();

    pnactx.strokeStyle = '#ffffff';
    pnactx.lineWidth = 5;
    pnactx.beginPath();
    pnactx.moveTo(sx, sy);
    pnactx.lineTo(ex, ey);
    pnactx.stroke();

    for (let i = 0; i < needleCount; i++) {
      const t = i / Math.max(1, needleCount - 1);
      const bx = sx + (ex - sx) * t;
      const by = sy + (ey - sy) * t;
      const nLen = (34 - t * 14) * (0.8 + rand() * 0.4);
      for (const side of [-1, 1]) {
        const na = angle + side * (0.52 + rand() * 0.42);
        const nx = bx + Math.cos(na) * nLen;
        const ny = by + Math.sin(na) * nLen;
        const shade = Math.round(188 + (t * 48) + (rand() - 0.5) * 35);
        const greenTint = Math.round(Math.min(255, shade + 12));
        // Neutral bright tinted so material.color (treeFoliageColor) tints cleanly!
        pnctx.strokeStyle = `rgb(${shade},${greenTint},${shade})`;
        pnctx.lineWidth = 3.2;
        pnctx.beginPath();
        pnctx.moveTo(bx, by);
        pnctx.lineTo(nx, ny);
        pnctx.stroke();

        pnactx.strokeStyle = '#ffffff';
        pnactx.lineWidth = 3.6;
        pnactx.beginPath();
        pnactx.moveTo(bx, by);
        pnactx.lineTo(nx, ny);
        pnactx.stroke();
      }
    }
  };

  // Main central stem + fanned lateral shoots (pointing upward in UV)
  drawTwig(128, 242, -Math.PI / 2, 198, 28);
  drawTwig(128, 212, -Math.PI / 2 - 0.68, 128, 18);
  drawTwig(128, 212, -Math.PI / 2 + 0.68, 128, 18);
  drawTwig(128, 168, -Math.PI / 2 - 0.55, 108, 15);
  drawTwig(128, 168, -Math.PI / 2 + 0.55, 108, 15);
  drawTwig(128, 122, -Math.PI / 2 - 0.44, 78, 12);
  drawTwig(128, 122, -Math.PI / 2 + 0.44, 78, 12);

  const pineNeedleColor = finalizeTexture(pnc, true, 1, 1, anisotropy);
  const pineNeedleAlpha = finalizeTexture(pna, false, 1, 1, 1);

  // 16. Ultra-detailed telescope-grade cratered lunar surface (1024x1024 albedo + bump)
  const [mc, mctx] = createCanvas(1024, 1024);
  const [mbc, mbctx] = createCanvas(1024, 1024);

  // Base silvery-warm highland regolith gradient
  const baseGrad = mctx.createRadialGradient(540, 480, 60, 512, 512, 620);
  baseGrad.addColorStop(0, '#e6e8ec');
  baseGrad.addColorStop(0.55, '#d5d8de');
  baseGrad.addColorStop(1, '#bcc1cb');
  mctx.fillStyle = baseGrad;
  mctx.fillRect(0, 0, 1024, 1024);

  mbctx.fillStyle = '#888888';
  mbctx.fillRect(0, 0, 1024, 1024);

  // Fine multi-scale highland regolith dust & ridges
  for (let g = 0; g < 6500; g++) {
    const gx = rand() * 1024;
    const gy = rand() * 1024;
    const gr = 0.8 + rand() * 3.8;
    const light = rand() > 0.48;
    mctx.fillStyle = light
      ? `rgba(246,247,252,${0.05 + rand() * 0.08})`
      : `rgba(88,94,108,${0.04 + rand() * 0.09})`;
    mctx.beginPath();
    mctx.arc(gx, gy, gr, 0, Math.PI * 2);
    mctx.fill();

    mbctx.fillStyle = light
      ? `rgba(176,176,176,${0.08 + rand() * 0.12})`
      : `rgba(92,92,92,${0.08 + rand() * 0.12})`;
    mbctx.beginPath();
    mbctx.arc(gx, gy, gr * 1.2, 0, Math.PI * 2);
    mbctx.fill();
  }

  // Organic multi-lobed lunar maria basins (dark basalt plains centered on visible hemisphere u~0.42..0.68)
  const drawMare = (cx: number, cy: number, rx: number, ry: number, alpha: number, lobes: number) => {
    for (let l = 0; l < lobes; l++) {
      const ang = (l / lobes) * Math.PI * 2 + rand() * 0.5;
      const dist = (0.18 + rand() * 0.34) * Math.min(rx, ry);
      const lx = cx + Math.cos(ang) * dist;
      const ly = cy + Math.sin(ang) * dist;
      const lr = (0.45 + rand() * 0.42) * ((rx + ry) * 0.5);
      const mg = mctx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
      mg.addColorStop(0, `rgba(62,69,84,${alpha})`);
      mg.addColorStop(0.55, `rgba(76,83,99,${alpha * 0.72})`);
      mg.addColorStop(0.85, `rgba(104,111,126,${alpha * 0.28})`);
      mg.addColorStop(1, 'rgba(120,126,140,0)');
      mctx.fillStyle = mg;
      mctx.beginPath();
      mctx.ellipse(lx, ly, lr * (0.85 + rand() * 0.3), lr * (0.85 + rand() * 0.3), rand() * Math.PI, 0, Math.PI * 2);
      mctx.fill();

      // Slight smooth depression in bump map for basalt plains
      const bg = mbctx.createRadialGradient(lx, ly, lr * 0.1, lx, ly, lr);
      bg.addColorStop(0, 'rgba(98,98,98,0.42)');
      bg.addColorStop(1, 'rgba(136,136,136,0)');
      mbctx.fillStyle = bg;
      mbctx.beginPath();
      mbctx.arc(lx, ly, lr, 0, Math.PI * 2);
      mbctx.fill();
    }
  };

  // Authentic near-side silhouette basins mapped onto sphere center
  drawMare(415, 345, 130, 118, 0.52, 7); // Mare Imbrium
  drawMare(575, 355, 86, 82, 0.48, 6);   // Mare Serenitatis
  drawMare(640, 470, 92, 76, 0.50, 6);   // Mare Tranquillitatis
  drawMare(748, 435, 58, 52, 0.46, 5);   // Mare Crisium
  drawMare(305, 435, 125, 155, 0.44, 8); // Oceanus Procellarum
  drawMare(695, 575, 76, 82, 0.42, 5);   // Mare Fecunditatis
  drawMare(525, 620, 66, 62, 0.34, 5);   // Mare Nubium
  drawMare(135, 390, 92, 85, 0.36, 5);   // Back/limb detail
  drawMare(895, 495, 84, 78, 0.34, 5);   // Limb detail

  // Bright radial ejecta ray systems (Tycho in south & Copernicus west-center)
  const drawRays = (rx: number, ry: number, rayCount: number, maxLen: number, strength: number) => {
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const len = maxLen * (0.35 + rand() * 0.65);
      const ex = rx + Math.cos(a) * len;
      const ey = ry + Math.sin(a) * len;
      const rg = mctx.createLinearGradient(rx, ry, ex, ey);
      rg.addColorStop(0, `rgba(250,252,255,${strength})`);
      rg.addColorStop(0.28, `rgba(238,242,250,${strength * 0.55})`);
      rg.addColorStop(1, 'rgba(235,238,245,0)');
      mctx.strokeStyle = rg;
      mctx.lineWidth = 1.6 + rand() * 5.2;
      mctx.beginPath();
      mctx.moveTo(rx, ry);
      mctx.quadraticCurveTo(
        rx + Math.cos(a + (rand() - 0.5) * 0.12) * len * 0.5,
        ry + Math.sin(a + (rand() - 0.5) * 0.12) * len * 0.5,
        ex,
        ey,
      );
      mctx.stroke();
    }
  };
  drawRays(512, 742, 34, 340, 0.24); // Tycho
  drawRays(392, 468, 20, 175, 0.20); // Copernicus
  drawRays(295, 420, 14, 120, 0.15); // Kepler

  // Multi-scale crisp rim-lit craters with directional sunlight shadow & central peaks
  const drawCrater = (cx: number, cy: number, cr: number, sharp: number) => {
    // Soft raised outer ejecta apron
    const ejecta = mctx.createRadialGradient(cx, cy, cr * 0.78, cx, cy, cr * 1.48);
    ejecta.addColorStop(0, `rgba(242,245,252,${0.22 * sharp})`);
    ejecta.addColorStop(1, 'rgba(230,234,242,0)');
    mctx.fillStyle = ejecta;
    mctx.beginPath();
    mctx.arc(cx, cy, cr * 1.48, 0, Math.PI * 2);
    mctx.fill();

    // Recessed floor shaded by oblique lunar sunlight (upper-right lit, lower-left shadow)
    const floor = mctx.createLinearGradient(cx - cr, cy + cr, cx + cr, cy - cr);
    floor.addColorStop(0, `rgba(222,226,236,${0.28 * sharp})`);
    floor.addColorStop(0.45, `rgba(118,124,138,${0.32 * sharp})`);
    floor.addColorStop(1, `rgba(54,60,72,${0.48 * sharp})`);
    mctx.fillStyle = floor;
    mctx.beginPath();
    mctx.arc(cx, cy, cr * 0.9, 0, Math.PI * 2);
    mctx.fill();

    // Bright sunlit crater rim arc
    mctx.strokeStyle = `rgba(252,253,255,${0.56 * sharp})`;
    mctx.lineWidth = Math.max(1.1, cr * 0.11);
    mctx.beginPath();
    mctx.arc(cx, cy, cr * 0.94, Math.PI * 0.65, Math.PI * 1.78);
    mctx.stroke();

    // Shadowed far rim arc
    mctx.strokeStyle = `rgba(52,58,72,${0.46 * sharp})`;
    mctx.lineWidth = Math.max(1.0, cr * 0.1);
    mctx.beginPath();
    mctx.arc(cx, cy, cr * 0.94, -Math.PI * 0.35, Math.PI * 0.62);
    mctx.stroke();

    // High-relief bump map: dark depressed basin + bright raised collar
    mbctx.fillStyle = '#383838';
    mbctx.beginPath();
    mbctx.arc(cx, cy, cr * 0.84, 0, Math.PI * 2);
    mbctx.fill();
    mbctx.strokeStyle = '#efefef';
    mbctx.lineWidth = Math.max(1.5, cr * 0.18);
    mbctx.beginPath();
    mbctx.arc(cx, cy, cr * 0.98, 0, Math.PI * 2);
    mbctx.stroke();

    // Central rebound peak on larger craters
    if (cr >= 18) {
      mctx.fillStyle = 'rgba(245,248,255,0.65)';
      mctx.beginPath();
      mctx.arc(cx + cr * 0.04, cy - cr * 0.04, cr * 0.13, 0, Math.PI * 2);
      mctx.fill();
      mbctx.fillStyle = '#dcdcdc';
      mbctx.beginPath();
      mbctx.arc(cx, cy, cr * 0.15, 0, Math.PI * 2);
      mbctx.fill();
    }
  };

  // Named hero craters
  drawCrater(512, 742, 34, 1.0);  // Tycho
  drawCrater(392, 468, 28, 0.98); // Copernicus
  drawCrater(295, 420, 18, 0.88); // Kepler
  drawCrater(555, 255, 24, 0.85); // Plato-style dark-floored crater
  drawCrater(468, 290, 20, 0.8);
  drawCrater(640, 615, 26, 0.92);
  drawCrater(410, 675, 38, 0.72); // Clavius-scale walled plain

  // Hundreds of layered medium & micro craters across full globe
  for (let c = 0; c < 360; c++) {
    const cx = rand() * 1024;
    const cy = 60 + rand() * 904;
    const cr = 2.2 + Math.pow(rand(), 2.6) * 26;
    drawCrater(cx, cy, cr, 0.42 + rand() * 0.48);
  }

  // Subtle realistic waxing gibbous terminator shading along outer western limb (keeps 85% crisply visible!)
  const phase = mctx.createLinearGradient(0, 0, 1024, 210);
  phase.addColorStop(0, 'rgba(10,16,28,0.52)');
  phase.addColorStop(0.24, 'rgba(12,18,32,0.18)');
  phase.addColorStop(0.55, 'rgba(255,255,255,0.0)');
  phase.addColorStop(1, 'rgba(255,250,236,0.08)');
  mctx.fillStyle = phase;
  mctx.fillRect(0, 0, 1024, 1024);

  const moonColor = finalizeTexture(mc, true, 1, 1, anisotropy);
  const moonBump = finalizeTexture(mbc, false, 1, 1, anisotropy);

  // 16b. Crisp recessed cat snow paw-print decal (soft cool-blue shadow center + 4 tiny toe beans)
  const [ppc, ppctx] = createCanvas(128, 128);
  ppctx.clearRect(0, 0, 128, 128);
  const drawPrintPad = (px: number, py: number, rx: number, ry: number, rot = 0) => {
    // Faint sunlit snow rim around recessed pad
    ppctx.save();
    ppctx.translate(px, py);
    ppctx.rotate(rot);
    ppctx.fillStyle = 'rgba(244,249,255,0.42)';
    ppctx.beginPath();
    ppctx.ellipse(2.5, 3, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
    ppctx.fill();

    // Recessed cool blue-slate snow impression
    const pg = ppctx.createRadialGradient(-rx * 0.18, -ry * 0.18, 1, 0, 0, Math.max(rx, ry) * 1.08);
    pg.addColorStop(0, 'rgba(78,100,132,0.72)');
    pg.addColorStop(0.65, 'rgba(116,140,174,0.46)');
    pg.addColorStop(1, 'rgba(155,176,204,0)');
    ppctx.fillStyle = pg;
    ppctx.beginPath();
    ppctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ppctx.fill();
    ppctx.restore();
  };
  // Central palmar pad
  drawPrintPad(64, 78, 22, 18, 0);
  // Four delicate toe pads arched toward walking direction (+Y flipped to front in UV)
  drawPrintPad(36, 48, 10, 12, -0.32);
  drawPrintPad(54, 34, 10, 13, -0.1);
  drawPrintPad(74, 34, 10, 13, 0.1);
  drawPrintPad(92, 48, 10, 12, 0.32);
  const pawPrint = finalizeTexture(ppc, true, 1, 1, anisotropy);

  // 17. Weathered cedar outdoor porch wood (albedo + bump)
  const [pwc, pwctx] = createCanvas(512, 512);
  const [pwbc, pwbctx] = createCanvas(512, 512);
  pwctx.fillStyle = '#3a2b22';
  pwctx.fillRect(0, 0, 512, 512);
  pwbctx.fillStyle = '#808080';
  pwbctx.fillRect(0, 0, 512, 512);
  const pPlanks = 6;
  const pH = 512 / pPlanks;
  for (let i = 0; i < pPlanks; i++) {
    const py = i * pH;
    const shift = (rand() - 0.5) * 20;
    pwctx.fillStyle = `rgb(${Math.round(74 + shift)},${Math.round(56 + shift * 0.8)},${Math.round(45 + shift * 0.6)})`;
    pwctx.fillRect(0, py + 3, 512, pH - 5);
    for (let s = 0; s < 30; s++) {
      const sy = py + 5 + rand() * (pH - 10);
      pwctx.strokeStyle =
        rand() > 0.45 ? 'rgba(28,18,12,0.22)' : 'rgba(130,108,92,0.16)';
      pwctx.lineWidth = 1 + rand() * 1.6;
      pwctx.beginPath();
      pwctx.moveTo(0, sy);
      pwctx.lineTo(512, sy);
      pwctx.stroke();

      pwbctx.strokeStyle = rand() > 0.5 ? '#9e9e9e' : '#5e5e5e';
      pwbctx.beginPath();
      pwbctx.moveTo(0, sy);
      pwbctx.lineTo(512, sy);
      pwbctx.stroke();
    }
    pwctx.fillStyle = '#1b1410';
    pwctx.fillRect(0, py, 512, 3);
    pwbctx.fillStyle = '#181818';
    pwbctx.fillRect(0, py, 512, 3);
  }
  const porchWoodColor = finalizeTexture(pwc, true, 3, 3, anisotropy);
  const porchWoodBump = finalizeTexture(pwbc, false, 3, 3, anisotropy);

  // 18. Carved/written "-lloyd was here" porch wood message plaque (albedo + engraved bump)
  const [lmc, lmctx] = createCanvas(640, 220);
  const [lmbc, lmbctx] = createCanvas(640, 220);
  lmctx.fillStyle = '#4f3a2c';
  lmctx.fillRect(0, 0, 640, 220);
  lmbctx.fillStyle = '#8e8e8e';
  lmbctx.fillRect(0, 0, 640, 220);
  // Horizontal weathered cedar wood grain
  for (let i = 0; i < 85; i++) {
    const sy = rand() * 220;
    lmctx.strokeStyle =
      rand() > 0.42 ? `rgba(34,22,14,${0.14 + rand() * 0.14})` : `rgba(116,92,72,${0.12 + rand() * 0.1})`;
    lmctx.lineWidth = 1 + rand() * 2;
    lmctx.beginPath();
    lmctx.moveTo(0, sy);
    lmctx.bezierCurveTo(210, sy + (rand() - 0.5) * 7, 430, sy + (rand() - 0.5) * 7, 640, sy);
    lmctx.stroke();

    lmbctx.strokeStyle = rand() > 0.5 ? '#a2a2a2' : '#707070';
    lmbctx.lineWidth = 1.5;
    lmbctx.beginPath();
    lmbctx.moveTo(0, sy);
    lmbctx.lineTo(640, sy);
    lmbctx.stroke();
  }
  // Subtle frost dust along top edge of plaque
  const frost = lmctx.createLinearGradient(0, 0, 0, 32);
  frost.addColorStop(0, 'rgba(220,235,250,0.28)');
  frost.addColorStop(1, 'rgba(220,235,250,0)');
  lmctx.fillStyle = frost;
  lmctx.fillRect(0, 0, 640, 32);
  // Hand-carved recessed dark shadow & warm chalky highlight so it reads crisply under moonlight & lantern
  lmctx.font = 'italic 600 58px Georgia, serif';
  lmctx.textAlign = 'center';
  lmctx.textBaseline = 'middle';
  lmctx.fillStyle = 'rgba(18,10,6,0.85)';
  lmctx.fillText('-lloyd was here', 322, 113);
  lmctx.fillStyle = 'rgba(222,208,186,0.92)';
  lmctx.fillText('-lloyd was here', 320, 110);

  lmbctx.font = 'italic 600 58px Georgia, serif';
  lmbctx.textAlign = 'center';
  lmbctx.textBaseline = 'middle';
  lmbctx.fillStyle = '#181818';
  lmbctx.fillText('-lloyd was here', 320, 110);

  const lloydMessageColor = finalizeTexture(lmc, true, 1, 1, anisotropy);
  const lloydMessageBump = finalizeTexture(lmbc, false, 1, 1, anisotropy);

  const allTextures: THREE.CanvasTexture[] = [
    woodColor,
    woodBump,
    woodRoughness,
    walnutColor,
    walnutBump,
    walnutRoughness,
    brickColor,
    brickBump,
    brickRoughness,
    rugColor,
    rugBump,
    paperBump,
    paperRoughness,
    ribbonBump,
    brushedMetalBump,
    brushedMetalRoughness,
    matteGrainBump,
    matteGrainRoughness,
    edgeCavityAO,
    paintingColor,
    snowSprite,
    contactShadow,
    cardboardColor,
    cardboardBump,
    canvasWeaveBump,
    pineNeedleColor,
    pineNeedleAlpha,
    moonColor,
    moonBump,
    porchWoodColor,
    porchWoodBump,
    lloydMessageColor,
    lloydMessageBump,
    pawPrint,
  ];

  cachedRoomTextures = {
    woodColor,
    woodBump,
    woodRoughness,
    walnutColor,
    walnutBump,
    walnutRoughness,
    brickColor,
    brickBump,
    brickRoughness,
    rugColor,
    rugBump,
    paperBump,
    paperRoughness,
    ribbonBump,
    brushedMetalBump,
    brushedMetalRoughness,
    matteGrainBump,
    matteGrainRoughness,
    edgeCavityAO,
    paintingColor,
    snowSprite,
    contactShadow,
    cardboardColor,
    cardboardBump,
    canvasWeaveBump,
    pineNeedleColor,
    pineNeedleAlpha,
    moonColor,
    moonBump,
    porchWoodColor,
    porchWoodBump,
    lloydMessageColor,
    lloydMessageBump,
    pawPrint,
    setAnisotropy: (value: number) => {
      const clamped = Math.max(1, value);
      allTextures.forEach((t) => {
        if (t === snowSprite || t === contactShadow || t === edgeCavityAO || t === pineNeedleAlpha || t === pawPrint) {
          return;
        }
        if (t.anisotropy !== clamped) {
          t.anisotropy = clamped;
          t.needsUpdate = true;
        }
      });
    },
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
      cachedRoomTextures = null;
    },
  };

  return cachedRoomTextures;
}

const proceduralPaintingCache = new Map<string, string>();

/**
 * Generates crisp painterly built-in chimney painting artworks (`painting:cabin|aurora|village|starry`).
 * Passes through custom uploaded data URLs or https:// URLs unchanged.
 */
export function resolvePaintingDataUrl(url: string): string {
  if (!url || !url.startsWith('painting:')) return url;
  const cached = proceduralPaintingCache.get(url);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(640, 420);
  const rand = mulberry32(url.length * 919 + 42);
  const preset = url.replace('painting:', '');

  if (preset === 'aurora') {
    const sky = ctx.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#091224');
    sky.addColorStop(0.55, '#132a3e');
    sky.addColorStop(1, '#1c3b36');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 420);
    // Flowing green & violet aurora ribbons
    for (let b = 0; b < 3; b++) {
      const grad = ctx.createLinearGradient(0, 40 + b * 40, 640, 180 + b * 20);
      grad.addColorStop(0, 'rgba(74,222,128,0)');
      grad.addColorStop(0.32, 'rgba(74,222,128,0.42)');
      grad.addColorStop(0.68, 'rgba(168,85,247,0.42)');
      grad.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 170 + b * 18);
      ctx.bezierCurveTo(180, 40 + b * 28, 420, 210 - b * 18, 640, 88 + b * 22);
      ctx.lineTo(640, 210 + b * 18);
      ctx.bezierCurveTo(420, 275 - b * 10, 200, 130 + b * 20, 0, 240);
      ctx.closePath();
      ctx.fill();
    }
    // Stars
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (let i = 0; i < 90; i++) {
      ctx.beginPath();
      ctx.arc(rand() * 640, rand() * 240, 0.8 + rand() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Snowy foreground ridge & evergreens
    ctx.fillStyle = '#c8d6e2';
    ctx.beginPath();
    ctx.moveTo(0, 310);
    ctx.quadraticCurveTo(320, 250, 640, 320);
    ctx.lineTo(640, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 20; i++) {
      const tx = 14 + i * 32 + (rand() - 0.5) * 12;
      const th = 50 + rand() * 75;
      ctx.fillStyle = i % 2 === 0 ? '#112520' : '#19352d';
      ctx.beginPath();
      ctx.moveTo(tx, 312 - th);
      ctx.lineTo(tx - 18, 322);
      ctx.lineTo(tx + 18, 322);
      ctx.closePath();
      ctx.fill();
    }
  } else if (preset === 'village') {
    const sky = ctx.createLinearGradient(0, 0, 0, 280);
    sky.addColorStop(0, '#141e33');
    sky.addColorStop(0.65, '#3b4a63');
    sky.addColorStop(1, '#d19871');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 420);
    // Warm moon
    const mg = ctx.createRadialGradient(480, 96, 8, 480, 96, 75);
    mg.addColorStop(0, 'rgba(255,248,224,0.95)');
    mg.addColorStop(1, 'rgba(255,216,160,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, 640, 420);
    // Hills
    ctx.fillStyle = '#d7d0c7';
    ctx.beginPath();
    ctx.moveTo(0, 280);
    ctx.quadraticCurveTo(220, 220, 460, 265);
    ctx.quadraticCurveTo(560, 285, 640, 250);
    ctx.lineTo(640, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();
    // Glowing village cottages
    const houses = [110, 225, 345, 455];
    houses.forEach((hx, idx) => {
      const hy = 256 + (idx % 2) * 14;
      const hw = 58 + (idx % 3) * 10;
      const hh = 46;
      ctx.fillStyle = idx % 2 === 0 ? '#5c3c2a' : '#4a332b';
      ctx.fillRect(hx, hy, hw, hh);
      ctx.fillStyle = '#eee8df';
      ctx.beginPath();
      ctx.moveTo(hx - 8, hy + 2);
      ctx.lineTo(hx + hw / 2, hy - 34);
      ctx.lineTo(hx + hw + 8, hy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffbe55';
      ctx.fillRect(hx + 14, hy + 14, 14, 16);
      ctx.fillRect(hx + hw - 28, hy + 14, 14, 16);
    });
  } else if (preset === 'starry') {
    const sky = ctx.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, '#070b18');
    sky.addColorStop(0.58, '#171c3a');
    sky.addColorStop(1, '#261b3e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 420);
    // Crescent moon
    ctx.fillStyle = '#eef4ff';
    ctx.beginPath();
    ctx.arc(470, 128, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0e142a';
    ctx.beginPath();
    ctx.arc(488, 118, 36, 0, Math.PI * 2);
    ctx.fill();
    // Constellation lines
    const pts: Array<[number, number]> = [
      [110, 120], [175, 95], [240, 130], [210, 210], [285, 228], [335, 165],
    ];
    ctx.strokeStyle = 'rgba(186,210,255,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    pts.forEach(([x, y]) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    });
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.6})`;
      ctx.beginPath();
      ctx.arc(rand() * 640, rand() * 340, 0.8 + rand() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#141c24';
    ctx.beginPath();
    ctx.moveTo(0, 350);
    ctx.quadraticCurveTo(320, 310, 640, 360);
    ctx.lineTo(640, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();
  } else {
    // Default 'cabin'
    const sky = ctx.createLinearGradient(0, 0, 0, 280);
    sky.addColorStop(0, '#182436');
    sky.addColorStop(0.55, '#3b495c');
    sky.addColorStop(1, '#c58f68');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 420);
    const moon = ctx.createRadialGradient(455, 110, 8, 455, 110, 105);
    moon.addColorStop(0, 'rgba(255,244,216,0.95)');
    moon.addColorStop(0.3, 'rgba(255,220,170,0.45)');
    moon.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, 640, 420);
    ctx.fillStyle = '#cfc7bc';
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.quadraticCurveTo(180, 240, 360, 280);
    ctx.quadraticCurveTo(520, 315, 640, 260);
    ctx.lineTo(640, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 20; i++) {
      const tx = 20 + i * 32 + (rand() - 0.5) * 12;
      const th = 45 + rand() * 68;
      const ty = 278 + (rand() - 0.5) * 14;
      ctx.fillStyle = i % 2 === 0 ? '#1f332c' : '#263f35';
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.lineTo(tx - 16, ty);
      ctx.lineTo(tx + 16, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#4e3222';
    ctx.fillRect(240, 262, 86, 52);
    ctx.fillStyle = '#ece6dc';
    ctx.beginPath();
    ctx.moveTo(226, 266);
    ctx.lineTo(283, 224);
    ctx.lineTo(340, 266);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffbe5c';
    ctx.fillRect(256, 280, 18, 18);
    ctx.fillRect(292, 280, 18, 18);
    ctx.fillStyle = 'rgba(255,250,240,0.68)';
    for (let f = 0; f < 65; f++) {
      ctx.beginPath();
      ctx.arc(rand() * 640, rand() * 360, 1 + rand() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  proceduralPaintingCache.set(url, dataUrl);
  return dataUrl;
}

/**
 * Generates crisp procedural engraved brass plaque texture for the Custom Label gift item.
 */
export function createCustomLabelTexture(text: string, anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#e3be72');
  grad.addColorStop(0.5, '#c6933e');
  grad.addColorStop(1, '#ecd093');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  for (let y = 0; y < 256; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#5f3f13';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 472, 216);
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 452, 196);

  for (const [rx, ry] of [
    [42, 42],
    [470, 42],
    [42, 214],
    [470, 214],
  ]) {
    ctx.fillStyle = '#5f3f13';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#2d1c08';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const clean = (text || 'Merry Christmas').trim().slice(0, 48);
  const fontSize = clean.length > 22 ? 36 : clean.length > 14 ? 44 : 52;
  ctx.font = `600 ${fontSize}px Georgia, serif`;

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > 390 && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineH = fontSize * 1.18;
  const startY = 128 - ((lines.length - 1) * lineH) / 2;
  lines.slice(0, 3).forEach((l, idx) => {
    ctx.fillText(l, 256, startY + idx * lineH);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

const proceduralPolaroidCache = new Map<string, string>();

export function resolvePolaroidDataUrl(url: string): string {
  if (!url.startsWith('procedural:')) return url;
  const cached = proceduralPolaroidCache.get(url);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(480, 480);
  const scene = url.replace('procedural:', '');

  if (scene === 'fireside') {
    const bg = ctx.createLinearGradient(0, 0, 0, 480);
    bg.addColorStop(0, '#1d120e');
    bg.addColorStop(0.55, '#4c2419');
    bg.addColorStop(1, '#26140f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 480, 480);
    const glow = ctx.createRadialGradient(240, 290, 20, 240, 290, 210);
    glow.addColorStop(0, 'rgba(255,190,82,0.95)');
    glow.addColorStop(0.35, 'rgba(235,104,34,0.55)');
    glow.addColorStop(1, 'rgba(80,22,12,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 480, 480);
    ctx.fillStyle = '#f1e5d3';
    ctx.fillRect(175, 255, 130, 125);
    ctx.fillStyle = '#532d1c';
    ctx.fillRect(184, 260, 112, 18);
    ctx.strokeStyle = '#f1e5d3';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(308, 315, 26, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = '#9e1c28';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(270, 270);
    ctx.lineTo(315, 195);
    ctx.stroke();
    ctx.fillStyle = '#fff9f0';
    for (const [mx, my] of [
      [205, 252],
      [230, 248],
      [255, 253],
    ]) {
      ctx.beginPath();
      ctx.roundRect(mx, my, 20, 16, 4);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,244,225,0.42)';
    ctx.lineWidth = 5;
    for (const sx of [210, 245]) {
      ctx.beginPath();
      ctx.moveTo(sx, 232);
      ctx.bezierCurveTo(sx - 18, 195, sx + 18, 165, sx, 130);
      ctx.stroke();
    }
  } else if (scene === 'pines') {
    const sky = ctx.createLinearGradient(0, 0, 0, 480);
    sky.addColorStop(0, '#101d2e');
    sky.addColorStop(0.6, '#233b52');
    sky.addColorStop(1, '#4f6d82');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 480, 480);
    const mg = ctx.createRadialGradient(340, 110, 12, 340, 110, 95);
    mg.addColorStop(0, 'rgba(255,248,225,1)');
    mg.addColorStop(0.35, 'rgba(218,228,242,0.4)');
    mg.addColorStop(1, 'rgba(218,228,242,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, 480, 480);
    ctx.fillStyle = '#d7e0e8';
    ctx.beginPath();
    ctx.moveTo(0, 355);
    ctx.quadraticCurveTo(220, 305, 480, 365);
    ctx.lineTo(480, 480);
    ctx.lineTo(0, 480);
    ctx.closePath();
    ctx.fill();
    const trees: Array<[number, number, number]> = [
      [110, 355, 165],
      [195, 340, 210],
      [285, 348, 150],
      [378, 360, 185],
    ];
    trees.forEach(([x, base, h]) => {
      ctx.fillStyle = '#18332c';
      for (let t = 0; t < 3; t++) {
        const tw = 58 - t * 14;
        const ty = base - t * (h * 0.25);
        ctx.beginPath();
        ctx.moveTo(x, ty - h * 0.45);
        ctx.lineTo(x - tw, ty);
        ctx.lineTo(x + tw, ty);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#204238';
      }
      ctx.fillStyle = 'rgba(235,244,250,0.6)';
      ctx.beginPath();
      ctx.moveTo(x, base - h * 0.95);
      ctx.lineTo(x - 16, base - h * 0.72);
      ctx.lineTo(x + 16, base - h * 0.72);
      ctx.closePath();
      ctx.fill();
    });
    const r = mulberry32(42);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 65; i++) {
      ctx.beginPath();
      ctx.arc(r() * 480, r() * 420, 1.5 + r() * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const bg = ctx.createLinearGradient(0, 0, 480, 480);
    bg.addColorStop(0, '#13241c');
    bg.addColorStop(0.5, '#1b3026');
    bg.addColorStop(1, '#261812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 480, 480);
    const r = mulberry32(99);
    const colors = [
      'rgba(255,214,132,0.78)',
      'rgba(255,178,94,0.62)',
      'rgba(218,74,78,0.58)',
      'rgba(255,244,218,0.65)',
    ];
    for (let i = 0; i < 34; i++) {
      const bx = r() * 480;
      const by = r() * 480;
      const br = 14 + r() * 46;
      const col = colors[Math.floor(r() * colors.length)];
      const bgGrad = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      bgGrad.addColorStop(0, col);
      bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e7be68';
    ctx.beginPath();
    for (let s = 0; s < 10; s++) {
      const angle = (s * Math.PI) / 5 - Math.PI / 2;
      const rad = s % 2 === 0 ? 74 : 30;
      const sx = 240 + Math.cos(angle) * rad;
      const sy = 232 + Math.sin(angle) * rad;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff0c8';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  proceduralPolaroidCache.set(url, dataUrl);
  return dataUrl;
}

export function createFallbackPolaroidCanvasTexture(caption: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(400, 400);
  const grad = ctx.createLinearGradient(0, 0, 400, 400);
  grad.addColorStop(0, '#3a1f24');
  grad.addColorStop(1, '#1e2c25');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 400, 400);
  ctx.strokeStyle = 'rgba(218,178,108,0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 352, 352);
  ctx.fillStyle = '#f2e5d0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText(caption.slice(0, 26) || 'Holiday Memory', 200, 200);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates dynamic weathered cedar wood + engraved bump textures for the customizable outdoor porch sign.
 */
export function createOutdoorSignTextures(
  text: string,
  anisotropy = 4,
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture; dispose: () => void } {
  const rand = mulberry32(4321);
  const [lmc, lmctx] = createCanvas(640, 220);
  const [lmbc, lmbctx] = createCanvas(640, 220);

  lmctx.fillStyle = '#4f3a2c';
  lmctx.fillRect(0, 0, 640, 220);
  lmbctx.fillStyle = '#8e8e8e';
  lmbctx.fillRect(0, 0, 640, 220);

  // Horizontal weathered cedar wood grain
  for (let i = 0; i < 85; i++) {
    const sy = rand() * 220;
    lmctx.strokeStyle =
      rand() > 0.42
        ? `rgba(34,22,14,${0.14 + rand() * 0.14})`
        : `rgba(116,92,72,${0.12 + rand() * 0.1})`;
    lmctx.lineWidth = 1 + rand() * 2;
    lmctx.beginPath();
    lmctx.moveTo(0, sy);
    lmctx.bezierCurveTo(210, sy + (rand() - 0.5) * 7, 430, sy + (rand() - 0.5) * 7, 640, sy);
    lmctx.stroke();

    lmbctx.strokeStyle = rand() > 0.5 ? '#a2a2a2' : '#707070';
    lmbctx.lineWidth = 1.5;
    lmbctx.beginPath();
    lmbctx.moveTo(0, sy);
    lmbctx.lineTo(640, sy);
    lmbctx.stroke();
  }

  // Subtle frost dust along top edge
  const frost = lmctx.createLinearGradient(0, 0, 0, 32);
  frost.addColorStop(0, 'rgba(220,235,250,0.28)');
  frost.addColorStop(1, 'rgba(220,235,250,0)');
  lmctx.fillStyle = frost;
  lmctx.fillRect(0, 0, 640, 32);

  // Auto-scale engraved font so short or long custom messages fit cleanly inside the plaque
  const clean = (text || '-lloyd was here').trim().slice(0, 42);
  let fontSize = clean.length > 26 ? 38 : clean.length > 18 ? 48 : 58;
  lmctx.font = `italic 600 ${fontSize}px Georgia, serif`;
  while (lmctx.measureText(clean).width > 560 && fontSize > 22) {
    fontSize -= 2;
    lmctx.font = `italic 600 ${fontSize}px Georgia, serif`;
  }

  lmctx.textAlign = 'center';
  lmctx.textBaseline = 'middle';
  lmctx.fillStyle = 'rgba(18,10,6,0.88)';
  lmctx.fillText(clean, 322, 113);
  lmctx.fillStyle = 'rgba(232,218,196,0.95)';
  lmctx.fillText(clean, 320, 110);

  lmbctx.font = `italic 600 ${fontSize}px Georgia, serif`;
  lmbctx.textAlign = 'center';
  lmbctx.textBaseline = 'middle';
  lmbctx.fillStyle = '#181818';
  lmbctx.fillText(clean, 320, 110);

  const color = finalizeTexture(lmc, true, 1, 1, anisotropy);
  const bump = finalizeTexture(lmbc, false, 1, 1, anisotropy);

  return {
    color,
    bump,
    dispose: () => {
      color.dispose();
      bump.dispose();
    },
  };
}

