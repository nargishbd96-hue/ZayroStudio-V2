import * as THREE from 'three';

export interface CodmTextureSet {
  concrete: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  solarCell: THREE.CanvasTexture;
  containerRed: THREE.CanvasTexture;
  containerBlue: THREE.CanvasTexture;
  containerAmber: THREE.CanvasTexture;
  containerOlive: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  metroTile: THREE.CanvasTexture;
  steelGrate: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  sandbag: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeCorrugatedContainerTex(
  baseHex: string,
  darkHex: string,
  stripeHex: string,
  codeText: string,
  maxAniso: number
): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      // Vertical steel corrugation ribs
      for (let x = 0; x < s; x += 16) {
        ctx.fillStyle = darkHex;
        ctx.fillRect(x, 0, 5, s);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 5, 0, 3, s);
      }
      // Top & bottom frame bars
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, 0, s, 14);
      ctx.fillRect(0, s - 14, s, 14);
      // Accent stencil band
      ctx.fillStyle = stripeHex;
      ctx.fillRect(16, 40, 88, 22);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(codeText, 22, 56);
    },
    1,
    1,
    maxAniso
  );
}

export function createCodmTextures(maxAniso = 4): CodmTextureSet {
  const concrete = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, s, s);
      // Subtle grain
      for (let i = 0; i < 1400; i++) {
        const x = (i * 73) % s;
        const y = (i * 139) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.16)' : 'rgba(226,232,240,0.08)';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(15,23,42,0.38)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.stroke();
    },
    3,
    3,
    maxAniso
  );

  const asphalt = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#1e2430';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2200; i++) {
        const x = (i * 53) % s;
        const y = (i * 97) % s;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(2,6,23,0.28)';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(148,163,184,0.1)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, s, s);
    },
    18,
    18,
    maxAniso
  );

  const solarCell = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#0c1f4a';
      ctx.fillRect(0, 0, s, s);
      // Photovoltaic silicon cell grid
      const cols = 4;
      const rows = 8;
      const cw = s / cols;
      const ch = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#102a63' : '#143275';
          ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
        }
      }
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.5;
      for (let c = 1; c < cols; c++) {
        ctx.beginPath();
        ctx.moveTo(c * cw, 0);
        ctx.lineTo(c * cw, s);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(224,242,254,0.35)';
      ctx.lineWidth = 1;
      for (let r = 1; r < rows; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * ch);
        ctx.lineTo(s, r * ch);
        ctx.stroke();
      }
    },
    1,
    1,
    maxAniso
  );

  const containerRed = makeCorrugatedContainerTex('#991b1b', '#5c0f0f', '#fca5a5', 'ZAY-01', maxAniso);
  const containerBlue = makeCorrugatedContainerTex('#1e40af', '#172554', '#93c5fd', 'REAC-4', maxAniso);
  const containerAmber = makeCorrugatedContainerTex('#b45309', '#78350f', '#fde68a', 'DOCK-9', maxAniso);
  const containerOlive = makeCorrugatedContainerTex('#3f6212', '#1a2e05', '#bef264', 'MIL-07', maxAniso);

  const hazardStripe = makeCanvasTex(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#f59e0b';
      for (let i = -s; i < s * 2; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 16, 0);
        ctx.lineTo(i + 16 - s, s);
        ctx.lineTo(i - s, s);
        ctx.closePath();
        ctx.fill();
      }
    },
    4,
    1,
    maxAniso
  );

  const metroTile = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      const step = 32;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          ctx.fillStyle = ((x + y) / step) % 2 === 0 ? '#273244' : '#1e293b';
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        }
      }
    },
    10,
    10,
    maxAniso
  );

  const steelGrate = makeCanvasTex(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#0f172a';
      for (let y = 4; y < s; y += 16) {
        for (let x = 4; x < s; x += 16) {
          ctx.fillRect(x, y, 10, 10);
        }
      }
    },
    3,
    3,
    maxAniso
  );

  const crateWood = makeCanvasTex(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#785233';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#4a301c';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, s - 8, s - 8);
      ctx.beginPath();
      ctx.moveTo(6, 6);
      ctx.lineTo(s - 6, s - 6);
      ctx.moveTo(s - 6, 6);
      ctx.lineTo(6, s - 6);
      ctx.stroke();
    },
    1,
    1,
    maxAniso
  );

  const sandbag = makeCanvasTex(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#8d7b5b';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#5c4f38';
      ctx.lineWidth = 3;
      for (let y = 0; y < s; y += 32) {
        ctx.strokeRect(2, y + 2, s / 2 - 4, 28);
        ctx.strokeRect(s / 2 + 2, y + 2, s / 2 - 4, 28);
      }
    },
    2,
    1,
    maxAniso
  );

  const all = [
    concrete,
    asphalt,
    solarCell,
    containerRed,
    containerBlue,
    containerAmber,
    containerOlive,
    hazardStripe,
    metroTile,
    steelGrate,
    crateWood,
    sandbag,
  ];

  return {
    concrete,
    asphalt,
    solarCell,
    containerRed,
    containerBlue,
    containerAmber,
    containerOlive,
    hazardStripe,
    metroTile,
    steelGrate,
    crateWood,
    sandbag,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
