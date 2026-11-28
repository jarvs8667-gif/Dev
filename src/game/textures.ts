import * as THREE from 'three';

export interface ProceduralTextureSet {
  snowRoad: THREE.CanvasTexture;
  skybridgeDeck: THREE.CanvasTexture;
  iceTunnelFloor: THREE.CanvasTexture;
  boostPad: THREE.CanvasTexture;
  sidewalkSnow: THREE.CanvasTexture;
  templeStone: THREE.CanvasTexture;
  hospitalWall: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  facades: THREE.CanvasTexture[];
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor = true,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(Math.max(1, maxAnisotropy), 8);

  // 1. Snow City + Temple Run Carved Frosted Stone Causeway
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;
  const roadGrad = rctx.createLinearGradient(0, 0, 512, 0);
  roadGrad.addColorStop(0, '#cbd5e1');
  roadGrad.addColorStop(0.08, '#3b4a5e');
  roadGrad.addColorStop(0.5, '#2b394d');
  roadGrad.addColorStop(0.92, '#3b4a5e');
  roadGrad.addColorStop(1, '#cbd5e1');
  rctx.fillStyle = roadGrad;
  rctx.fillRect(0, 0, 512, 512);

  // Carved Temple-Run cobblestone blocks with frosty & mossy mortar seams
  const stoneRows = 8;
  const stoneCols = 6;
  const stoneH = 512 / stoneRows;
  const stoneW = 456 / stoneCols;
  for (let row = 0; row < stoneRows; row++) {
    const offset = (row % 2) * (stoneW * 0.5);
    for (let col = -1; col <= stoneCols; col++) {
      const sx = 28 + col * stoneW + offset;
      const sy = row * stoneH;
      const shade = 40 + ((row * 17 + col * 31) % 24);
      rctx.fillStyle = `rgba(${shade}, ${shade + 16}, ${shade + 36}, 0.45)`;
      rctx.fillRect(sx + 3, sy + 3, stoneW - 6, stoneH - 6);
      rctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      rctx.lineWidth = 2;
      rctx.strokeRect(sx + 2, sy + 2, stoneW - 4, stoneH - 4);
      // Frost / moss speckle inside stone slab
      if ((row + col) % 3 === 0) {
        rctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
        rctx.fillRect(sx + 8, sy + 8, 14, 6);
      }
    }
  }

  // Subtle icy tire tracks & frost flecks
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 1 + Math.random() * 4;
    const h = 4 + Math.random() * 14;
    rctx.fillStyle = Math.random() > 0.45 ? 'rgba(210, 236, 255, 0.12)' : 'rgba(15, 25, 42, 0.14)';
    rctx.fillRect(x, y, w, h);
  }
  // Frosted & golden temple lane dividers at 1/3 and 2/3 across road
  const laneDividers = [174, 338];
  laneDividers.forEach((lx) => {
    for (let y = 16; y < 512; y += 64) {
      rctx.fillStyle = 'rgba(250, 204, 21, 0.58)';
      rctx.fillRect(lx - 5, y, 10, 34);
      rctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
      rctx.fillRect(lx - 2, y + 3, 4, 28);
    }
  });
  // Gilded & icy temple curb trim
  rctx.fillStyle = '#f59e0b';
  rctx.fillRect(26, 0, 8, 512);
  rctx.fillRect(478, 0, 8, 512);
  rctx.fillStyle = '#38bdf8';
  rctx.fillRect(34, 0, 4, 512);
  rctx.fillRect(474, 0, 4, 512);

  const snowRoad = finalizeTexture(roadCanvas, aniso, true, 1, 2);

  // 2. Elevated Skybridge Shortcut Deck
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const sctx = skyCanvas.getContext('2d')!;
  sctx.fillStyle = '#0f2847';
  sctx.fillRect(0, 0, 512, 512);
  // Glass & steel panel grid
  sctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  sctx.lineWidth = 3;
  for (let y = 0; y <= 512; y += 64) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(512, y);
    sctx.stroke();
  }
  // Neon cyan center speed rails & golden side guide strips
  sctx.fillStyle = '#22d3ee';
  sctx.fillRect(16, 0, 14, 512);
  sctx.fillRect(482, 0, 14, 512);
  sctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
  for (let y = 24; y < 512; y += 128) {
    sctx.beginPath();
    sctx.moveTo(256, y);
    sctx.lineTo(316, y + 44);
    sctx.lineTo(292, y + 44);
    sctx.lineTo(256, y + 18);
    sctx.lineTo(220, y + 44);
    sctx.lineTo(196, y + 44);
    sctx.closePath();
    sctx.fill();
  }
  const skybridgeDeck = finalizeTexture(skyCanvas, aniso, true, 1, 2);

  // 3. Ice Tunnel Floor
  const tunCanvas = document.createElement('canvas');
  tunCanvas.width = 512;
  tunCanvas.height = 512;
  const tctx = tunCanvas.getContext('2d')!;
  const tunGrad = tctx.createLinearGradient(0, 0, 512, 0);
  tunGrad.addColorStop(0, '#164e63');
  tunGrad.addColorStop(0.5, '#082f49');
  tunGrad.addColorStop(1, '#164e63');
  tctx.fillStyle = tunGrad;
  tctx.fillRect(0, 0, 512, 512);
  tctx.strokeStyle = 'rgba(103, 232, 249, 0.5)';
  tctx.lineWidth = 4;
  for (let x = 85; x < 512; x += 170) {
    tctx.beginPath();
    tctx.moveTo(x, 0);
    tctx.lineTo(x, 512);
    tctx.stroke();
  }
  for (let y = 0; y < 512; y += 64) {
    tctx.fillStyle = 'rgba(165, 243, 252, 0.22)';
    tctx.fillRect(0, y, 512, 6);
  }
  const iceTunnelFloor = finalizeTexture(tunCanvas, aniso, true, 1, 2);

  // 4. Boost Chevron Pad
  const boostCanvas = document.createElement('canvas');
  boostCanvas.width = 256;
  boostCanvas.height = 256;
  const bctx = boostCanvas.getContext('2d')!;
  bctx.fillStyle = '#082f49';
  bctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#22d3ee';
  [30, 105, 180].forEach((yy) => {
    bctx.beginPath();
    bctx.moveTo(128, yy);
    bctx.lineTo(220, yy + 48);
    bctx.lineTo(188, yy + 48);
    bctx.lineTo(128, yy + 18);
    bctx.lineTo(68, yy + 48);
    bctx.lineTo(36, yy + 48);
    bctx.closePath();
    bctx.fill();
  });
  const boostPad = finalizeTexture(boostCanvas, aniso, true, 1, 1);

  // 5. Snow Sidewalk / Terrain Texture
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const swctx = swCanvas.getContext('2d')!;
  swctx.fillStyle = '#dbeafe';
  swctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    swctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.65)' : 'rgba(147,197,253,0.35)';
    swctx.beginPath();
    swctx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4, 0, Math.PI * 2);
    swctx.fill();
  }
  const sidewalkSnow = finalizeTexture(swCanvas, aniso, true, 2, 4);

  // 6. Soft Radial Contact Shadow
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 128;
  csCanvas.height = 128;
  const csctx = csCanvas.getContext('2d')!;
  const csGrad = csctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(8, 18, 38, 0.65)');
  csGrad.addColorStop(0.55, 'rgba(12, 28, 56, 0.28)');
  csGrad.addColorStop(1, 'rgba(12, 28, 56, 0)');
  csctx.fillStyle = csGrad;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 7. Particle Glow Sprite
  const pgCanvas = document.createElement('canvas');
  pgCanvas.width = 64;
  pgCanvas.height = 64;
  const pgctx = pgCanvas.getContext('2d')!;
  const pgGrad = pgctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pgGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pgGrad.addColorStop(0.4, 'rgba(224, 242, 254, 0.8)');
  pgGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  pgctx.fillStyle = pgGrad;
  pgctx.fillRect(0, 0, 64, 64);
  const particleGlow = new THREE.CanvasTexture(pgCanvas);
  particleGlow.colorSpace = THREE.SRGBColorSpace;
  particleGlow.needsUpdate = true;

  // 8. 3 Building Facade Textures (lit warm/cyan metropolitan skyscraper windows)
  const facadePalettes = [
    { wall: '#1e293b', litA: '#fde68a', litB: '#38bdf8', dark: '#0f172a' },
    { wall: '#273549', litA: '#fbbf24', litB: '#a5f3fc', dark: '#131d2c' },
    { wall: '#312e4a', litA: '#f9a8d4', litB: '#67e8f9', dark: '#18162a' },
  ];
  const facades = facadePalettes.map((pal) => {
    const fc = document.createElement('canvas');
    fc.width = 256;
    fc.height = 512;
    const fctx = fc.getContext('2d')!;
    fctx.fillStyle = pal.wall;
    fctx.fillRect(0, 0, 256, 512);
    const cols = 6;
    const rows = 14;
    const padX = 10;
    const padY = 10;
    const cellW = 256 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Occasional snow sill line
      fctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
      fctx.fillRect(0, r * cellH, 256, 3);
      for (let c = 0; c < cols; c++) {
        const rnd = Math.random();
        fctx.fillStyle = rnd > 0.62 ? pal.litA : rnd > 0.36 ? pal.litB : pal.dark;
        fctx.fillRect(
          c * cellW + padX * 0.5,
          r * cellH + padY * 0.5,
          cellW - padX,
          cellH - padY,
        );
      }
    }
    return finalizeTexture(fc, aniso, true, 1, 1);
  });

  // 9. Ancient Carved Temple Stone Texture
  const tsCanvas = document.createElement('canvas');
  tsCanvas.width = 256;
  tsCanvas.height = 256;
  const tsctx = tsCanvas.getContext('2d')!;
  tsctx.fillStyle = '#475569';
  tsctx.fillRect(0, 0, 256, 256);
  const tRows = 6;
  const tCols = 4;
  const tw = 256 / tCols;
  const th = 256 / tRows;
  for (let r = 0; r < tRows; r++) {
    const off = (r % 2) * (tw * 0.5);
    for (let c = -1; c <= tCols; c++) {
      const bx = c * tw + off;
      const by = r * th;
      const v = 58 + ((r * 23 + c * 41) % 34);
      tsctx.fillStyle = `rgb(${v}, ${v + 10}, ${v + 22})`;
      tsctx.fillRect(bx + 2, by + 2, tw - 4, th - 4);
      tsctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      tsctx.lineWidth = 2;
      tsctx.strokeRect(bx + 2, by + 2, tw - 4, th - 4);
      // Moss & frost highlight flecks
      if ((r + c) % 2 === 0) {
        tsctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
        tsctx.fillRect(bx + 6, by + th - 10, 18, 5);
      }
      if ((r * 3 + c) % 3 === 0) {
        tsctx.fillStyle = 'rgba(224, 242, 254, 0.24)';
        tsctx.fillRect(bx + 8, by + 5, tw - 16, 4);
      }
    }
  }
  // Subtle carved gold temple rune border
  tsctx.strokeStyle = 'rgba(250, 204, 21, 0.38)';
  tsctx.lineWidth = 3;
  tsctx.strokeRect(6, 6, 244, 244);
  const templeStone = finalizeTexture(tsCanvas, aniso, true, 1, 1);

  // 10. Snow City Alpine Hospital Facade
  const hospCanvas = document.createElement('canvas');
  hospCanvas.width = 256;
  hospCanvas.height = 512;
  const hctx = hospCanvas.getContext('2d')!;
  hctx.fillStyle = '#e2e8f0';
  hctx.fillRect(0, 0, 256, 512);
  // Crisp cyan glass band floors
  for (let r = 0; r < 10; r++) {
    const ry = 18 + r * 48;
    hctx.fillStyle = '#0ea5e9';
    hctx.fillRect(16, ry, 224, 26);
    hctx.fillStyle = '#bae6fd';
    hctx.fillRect(22, ry + 4, 212, 8);
  }
  // White banner & red cross emblem near center
  hctx.fillStyle = '#ffffff';
  hctx.fillRect(48, 178, 160, 120);
  hctx.strokeStyle = '#38bdf8';
  hctx.lineWidth = 4;
  hctx.strokeRect(48, 178, 160, 120);
  hctx.fillStyle = '#ef4444';
  hctx.fillRect(114, 196, 28, 84);
  hctx.fillRect(86, 224, 84, 28);
  const hospitalWall = finalizeTexture(hospCanvas, aniso, true, 1, 1);

  return {
    snowRoad,
    skybridgeDeck,
    iceTunnelFloor,
    boostPad,
    sidewalkSnow,
    templeStone,
    hospitalWall,
    contactShadow,
    particleGlow,
    facades,
    dispose: () => {
      snowRoad.dispose();
      skybridgeDeck.dispose();
      iceTunnelFloor.dispose();
      boostPad.dispose();
      sidewalkSnow.dispose();
      templeStone.dispose();
      hospitalWall.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
      facades.forEach((f) => f.dispose());
    },
  };
}
