import * as THREE from 'three';
import { ZonePalette } from '../types/curriculum';

export interface ZoneTextureBundle {
  groundMap: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  plazaMap: THREE.CanvasTexture;
  plazaBump: THREE.CanvasTexture;
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededNoise(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates all procedural surface textures for a zone offline via HTML5 Canvas.
 * Zero external image requests.
 */
export function createZoneTextures(
  palette: ZonePalette,
  maxAnisotropy = 4
): ZoneTextureBundle {
  const rand = seededNoise(4219);
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1) Ground warm earth & grass speckling
  const [gCanvas, gCtx] = makeCanvas(256);
  gCtx.fillStyle = palette.groundBase;
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 2 + rand() * 14;
    gCtx.globalAlpha = 0.08 + rand() * 0.14;
    gCtx.fillStyle = rand() > 0.45 ? palette.groundAccent : palette.pathColor;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  gCtx.globalAlpha = 1;
  const groundMap = configureTexture(gCanvas, 18, 18, true, aniso);

  const [gbCanvas, gbCtx] = makeCanvas(256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const shade = Math.floor(105 + rand() * 55);
    gbCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    gbCtx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 5, 3 + rand() * 5);
  }
  const groundBump = configureTexture(gbCanvas, 18, 18, false, aniso);

  // 2) Limestone cobblestone courtyard plaza
  const [pCanvas, pCtx] = makeCanvas(256);
  const [pbCanvas, pbCtx] = makeCanvas(256);
  pCtx.fillStyle = '#9e8d72';
  pCtx.fillRect(0, 0, 256, 256);
  pbCtx.fillStyle = '#383838';
  pbCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 8;
  const cellW = 256 / cols;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 2;
      const y = r * cellH + 2;
      const w = cellW - 4;
      const h = cellH - 4;
      const tone = 0.92 + rand() * 0.14;
      const baseCol = new THREE.Color(palette.pathColor).multiplyScalar(tone);
      pCtx.fillStyle = `#${baseCol.getHexString()}`;
      pCtx.fillRect(x, y, w, h);
      const bTone = Math.floor(180 + rand() * 50);
      pbCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
      pbCtx.fillRect(x, y, w, h);
    }
  }
  const plazaMap = configureTexture(pCanvas, 8, 8, true, aniso);
  const plazaBump = configureTexture(pbCanvas, 8, 8, false, aniso);

  // 3) Stucco plaster wall
  const [wCanvas, wCtx] = makeCanvas(256);
  const [wbCanvas, wbCtx] = makeCanvas(256);
  wCtx.fillStyle = palette.wallPrimary;
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    wCtx.globalAlpha = 0.05 + rand() * 0.07;
    wCtx.fillStyle = rand() > 0.5 ? palette.wallSecondary : '#fff8ec';
    wCtx.fillRect(x, y, 8 + rand() * 26, 4 + rand() * 14);
    const s = Math.floor(110 + rand() * 40);
    wbCtx.fillStyle = `rgb(${s},${s},${s})`;
    wbCtx.fillRect(x, y, 6 + rand() * 12, 4 + rand() * 8);
  }
  wCtx.globalAlpha = 0.14;
  wCtx.fillStyle = palette.wallSecondary;
  for (let y = 0; y < 256; y += 64) {
    wCtx.fillRect(0, y, 256, 2);
  }
  wCtx.globalAlpha = 1;
  const wallMap = configureTexture(wCanvas, 2, 2, true, aniso);
  const wallBump = configureTexture(wbCanvas, 2, 2, false, aniso);

  // 4) Terracotta roof tiles
  const [rCanvas, rCtx] = makeCanvas(256);
  rCtx.fillStyle = palette.roofColor;
  rCtx.fillRect(0, 0, 256, 256);
  const tileW = 32;
  const tileH = 32;
  for (let y = 0; y < 256; y += tileH) {
    for (let x = 0; x < 256; x += tileW) {
      const shade = 0.88 + rand() * 0.22;
      const col = new THREE.Color(palette.roofColor).multiplyScalar(shade);
      rCtx.fillStyle = `#${col.getHexString()}`;
      rCtx.beginPath();
      rCtx.arc(x + tileW * 0.5, y + tileH * 0.5, tileW * 0.48, 0, Math.PI, false);
      rCtx.fill();
      rCtx.strokeStyle = 'rgba(30,15,8,0.28)';
      rCtx.lineWidth = 2;
      rCtx.stroke();
    }
  }
  const roofMap = configureTexture(rCanvas, 2, 2, true, aniso);

  // 5) Soft radial contact shadow disc
  const [csCanvas, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(20, 16, 12, 0.58)');
  grad.addColorStop(0.55, 'rgba(20, 16, 12, 0.28)');
  grad.addColorStop(1, 'rgba(20, 16, 12, 0.0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 6) Sky dome vertical gradient
  const [sCanvas, sCtx] = makeCanvas(512);
  const sGrad = sCtx.createLinearGradient(0, 0, 0, 512);
  sGrad.addColorStop(0.0, palette.skyTop);
  sGrad.addColorStop(0.42, palette.skyHorizon);
  sGrad.addColorStop(0.55, palette.fogColor);
  sGrad.addColorStop(1.0, palette.groundBase);
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 512, 512);
  // Subtle wispy sunlit clouds near horizon band
  sCtx.globalAlpha = 0.22;
  sCtx.fillStyle = '#fff9ee';
  for (let i = 0; i < 18; i++) {
    const cx = rand() * 512;
    const cy = 140 + rand() * 90;
    const rx = 28 + rand() * 58;
    const ry = 6 + rand() * 12;
    sCtx.beginPath();
    sCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    sCtx.fill();
  }
  sCtx.globalAlpha = 1;
  const skyMap = new THREE.CanvasTexture(sCanvas);
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.needsUpdate = true;

  const all = [
    groundMap,
    groundBump,
    plazaMap,
    plazaBump,
    wallMap,
    wallBump,
    roofMap,
    contactShadow,
    skyMap,
  ];

  return {
    groundMap,
    groundBump,
    plazaMap,
    plazaBump,
    wallMap,
    wallBump,
    roofMap,
    contactShadow,
    skyMap,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
