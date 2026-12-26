import * as THREE from 'three';
import { LogoColorMode, SlotId } from '../types/sponsorship';

/** Official 7Pumas crest path served from /public/assets/aistudio/ */
export const CLUB_LOGO_URL = '/assets/aistudio/logo_grande_7Pumas_19d4a88e.jpeg';

/**
 * Loads the official 7Pumas crest JPEG and removes the pure-black background
 * via alpha luminance conversion so it prints cleanly onto the jersey and shorts.
 */
export function loadTransparentCrestCanvas(): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, size, size);
      const imageData = ctx.getImageData(0, 0, size, size);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.max(data[i], data[i + 1], data[i + 2]);
        // Smooth threshold around near-black pixels
        const alpha =
          lum < 26 ? 0 : lum > 110 ? 255 : Math.round(((lum - 26) / 84) * 255);
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = alpha;
      }
      ctx.putImageData(imageData, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => {
      // Minimal geometric fallback crest so canvas textures never fail
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(42, 48);
      ctx.lineTo(214, 48);
      ctx.lineTo(96, 214);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('7P', 112, 138);
      resolve(canvas);
    };
    img.src = CLUB_LOGO_URL;
  });
}

/**
 * Draws the subtle athletic micro-perforation fabric bump map + roughness map.
 */
export function createAthleticFabricMaps(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#dcdcdc'; // High matte roughness (~0.86)
  rCtx.fillRect(0, 0, size, size);

  // Athletic honeycomb mesh knit dots
  const step = 8;
  for (let y = 0; y < size; y += step) {
    const offset = (y / step) % 2 === 0 ? 0 : step / 2;
    for (let x = 0; x < size; x += step) {
      bCtx.fillStyle = '#525252';
      bCtx.beginPath();
      bCtx.ellipse(x + offset, y, 1.4, 2.0, 0, 0, Math.PI * 2);
      bCtx.fill();

      rCtx.fillStyle = '#ededed';
      rCtx.beginPath();
      rCtx.ellipse(x + offset, y, 1.5, 2.1, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // Diagonal micro knit grain
  bCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  bCtx.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 4) {
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + size, size);
    bCtx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(10, 12);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(10, 12);
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

/**
 * Draws a crisp outlined athletic jersey number matching the reference kit.
 */
function drawOutlinedNumber(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  fontSize: number,
) {
  ctx.save();
  ctx.font = `800 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, fontSize * 0.085);
  ctx.strokeStyle = '#FFFFFF';
  ctx.strokeText(text, cx, cy);
  ctx.lineWidth = Math.max(2, fontSize * 0.042);
  ctx.strokeStyle = '#09090B';
  ctx.strokeText(text, cx, cy);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, cx, cy);
  ctx.lineWidth = Math.max(1.5, fontSize * 0.025);
  ctx.strokeStyle = '#18181B';
  ctx.strokeText(text, cx, cy);
  ctx.restore();
}

/**
 * Draws the symmetrical low-poly geometric puma face directly inspired by
 * `completo_7Pumas_81a73b02.jpeg` with faceted charcoal/grey fills and white edges.
 */
function drawGeometricPumaFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) {
  const cx = w * 0.5;
  const px = (nx: number) => cx + nx * w * 0.44;
  const py = (ny: number) => h * 0.08 + ny * h * 0.84;

  // Facets defined on the right half (nx >= 0) and mirrored symmetrically
  type Facet = {
    pts: Array<[number, number]>;
    fill: string;
    mirror?: boolean;
  };

  const facets: Facet[] = [
    // Upper forehead crown center
    { pts: [[0, 0.01], [0.16, 0.14], [0, 0.28], [-0.16, 0.14]], fill: '#333338', mirror: false },
    // Forehead inner slopes
    { pts: [[0, 0.01], [0.34, 0.04], [0.16, 0.14]], fill: '#1f1f24', mirror: true },
    { pts: [[0.34, 0.04], [0.62, 0.01], [0.46, 0.18], [0.16, 0.14]], fill: '#45454d', mirror: true },
    { pts: [[0.62, 0.01], [0.88, 0.07], [0.64, 0.24], [0.46, 0.18]], fill: '#222227', mirror: true },
    // Temple angular shards
    { pts: [[0.88, 0.07], [0.99, 0.20], [0.74, 0.34], [0.64, 0.24]], fill: '#18181c', mirror: true },
    { pts: [[0.16, 0.14], [0.46, 0.18], [0.32, 0.34], [0, 0.28]], fill: '#16161a', mirror: true },
    { pts: [[0.46, 0.18], [0.64, 0.24], [0.48, 0.38], [0.32, 0.34]], fill: '#5d5d66', mirror: true },
    { pts: [[0.64, 0.24], [0.74, 0.34], [0.58, 0.44], [0.48, 0.38]], fill: '#323238', mirror: true },
    // Upper brow / eye ridge (iconic feline slant)
    { pts: [[0, 0.28], [0.32, 0.34], [0.22, 0.48], [0, 0.44]], fill: '#52525b', mirror: true },
    { pts: [[0.32, 0.34], [0.48, 0.38], [0.38, 0.49], [0.22, 0.48]], fill: '#7c7c85', mirror: true },
    // Dark puma eye socket triangle
    { pts: [[0.22, 0.48], [0.48, 0.38], [0.58, 0.44], [0.44, 0.54]], fill: '#0b0b0e', mirror: true },
    // Cheekbone radiating facets
    { pts: [[0.58, 0.44], [0.74, 0.34], [0.92, 0.44], [0.68, 0.56]], fill: '#26262b', mirror: true },
    { pts: [[0.74, 0.34], [0.99, 0.20], [0.99, 0.48], [0.92, 0.44]], fill: '#141418', mirror: true },
    { pts: [[0.44, 0.54], [0.68, 0.56], [0.54, 0.70], [0.32, 0.63]], fill: '#43434a', mirror: true },
    { pts: [[0.68, 0.56], [0.92, 0.44], [0.94, 0.68], [0.70, 0.74]], fill: '#1f1f23', mirror: true },
    { pts: [[0.54, 0.70], [0.68, 0.56], [0.70, 0.74]], fill: '#6c6c75', mirror: true },
    // Nose bridge highlight (balanced steel-grey center)
    { pts: [[0, 0.44], [0.22, 0.48], [0.32, 0.63], [0, 0.69]], fill: '#71717a', mirror: true },
    { pts: [[0, 0.44], [0.11, 0.57], [0, 0.69]], fill: '#8a8a93', mirror: false },
    { pts: [[0.22, 0.48], [0.44, 0.54], [0.32, 0.63]], fill: '#333338', mirror: true },
    // Nose tip dark shield
    { pts: [[0, 0.69], [0.21, 0.69], [0.12, 0.79], [0, 0.80]], fill: '#101013', mirror: true },
    // Whisker pads / muzzle
    { pts: [[0.21, 0.69], [0.32, 0.63], [0.54, 0.70], [0.40, 0.82], [0.12, 0.79]], fill: '#3b3b42', mirror: true },
    { pts: [[0, 0.80], [0.12, 0.79], [0.22, 0.90], [0, 0.90]], fill: '#5d5d66', mirror: true },
    { pts: [[0.12, 0.79], [0.40, 0.82], [0.30, 0.94], [0.22, 0.90]], fill: '#222227', mirror: true },
    // Chin & lower jaw
    { pts: [[0, 0.90], [0.22, 0.90], [0.16, 0.99], [0, 1.00]], fill: '#7c7c85', mirror: true },
    { pts: [[0.22, 0.90], [0.30, 0.94], [0.46, 0.98], [0.16, 0.99]], fill: '#19191d', mirror: true },
    { pts: [[0.40, 0.82], [0.54, 0.70], [0.70, 0.74], [0.60, 0.94], [0.46, 0.98], [0.30, 0.94]], fill: '#2c2c32', mirror: true },
    { pts: [[0.70, 0.74], [0.94, 0.68], [0.88, 0.94], [0.60, 0.94]], fill: '#141418', mirror: true },
    // Side vertical angular shadows down to hem
    { pts: [[0.60, 0.94], [0.88, 0.94], [0.72, 1.02], [0.46, 0.98]], fill: '#1f1f24', mirror: true },
  ];

  const drawPoly = (pts: Array<[number, number]>, fill: string, sign: 1 | -1) => {
    ctx.beginPath();
    pts.forEach(([x, y], idx) => {
      const gx = px(x * sign);
      const gy = py(y);
      if (idx === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = 'rgba(228, 228, 231, 0.62)';
    ctx.stroke();
  };

  for (const f of facets) {
    if (f.mirror === false) {
      drawPoly(f.pts, f.fill, 1);
    } else {
      drawPoly(f.pts, f.fill, 1);
      drawPoly(f.pts, f.fill, -1);
    }
  }

  // Subtle vertical vignette fade on left/right edges so jersey wraps seamlessly into black sides
  const leftFade = ctx.createLinearGradient(0, 0, w * 0.16, 0);
  leftFade.addColorStop(0, 'rgba(10,10,12,0.96)');
  leftFade.addColorStop(1, 'rgba(10,10,12,0)');
  ctx.fillStyle = leftFade;
  ctx.fillRect(0, 0, w * 0.16, h);

  const rightFade = ctx.createLinearGradient(w, 0, w * 0.84, 0);
  rightFade.addColorStop(0, 'rgba(10,10,12,0.96)');
  rightFade.addColorStop(1, 'rgba(10,10,12,0)');
  ctx.fillStyle = rightFade;
  ctx.fillRect(w * 0.84, 0, w * 0.16, h);

  // Subtle dark top neckline vignette
  const topFade = ctx.createLinearGradient(0, 0, 0, h * 0.14);
  topFade.addColorStop(0, 'rgba(10,10,12,0.88)');
  topFade.addColorStop(1, 'rgba(10,10,12,0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, w, h * 0.14);

  // Subtle bottom hem shade
  const botFade = ctx.createLinearGradient(0, h * 0.9, 0, h);
  botFade.addColorStop(0, 'rgba(10,10,12,0)');
  botFade.addColorStop(1, 'rgba(10,10,12,0.85)');
  ctx.fillStyle = botFade;
  ctx.fillRect(0, h * 0.9, w, h * 0.1);
}

/**
 * Creates the FRONT jersey torso CanvasTexture matching `completo_7Pumas_81a73b02.jpeg`.
 */
export function buildFrontJerseyCanvas(
  crestCanvas: HTMLCanvasElement,
  playerNumber: string,
  hasMainSponsor: boolean,
): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, w, h);

  drawGeometricPumaFace(ctx, w, h);

  // Subtle white underarm/shoulder accent flashes matching reference photo
  ctx.save();
  ctx.fillStyle = '#f4f4f5';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.08);
  ctx.quadraticCurveTo(w * 0.09, h * 0.21, w * 0.02, h * 0.34);
  ctx.lineTo(0, h * 0.34);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w, h * 0.08);
  ctx.quadraticCurveTo(w * 0.91, h * 0.21, w * 0.98, h * 0.34);
  ctx.lineTo(w, h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Official 7Pumas crest on right chest (viewer's left)
  const crestSize = 112;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 12;
  ctx.drawImage(crestCanvas, w * 0.24 - crestSize / 2, h * 0.22 - crestSize / 2, crestSize, crestSize);
  ctx.restore();

  // Subtle bottom hem seam stitch line
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.96);
  ctx.lineTo(w, h * 0.96);
  ctx.stroke();

  // Outlined front number (shifts slightly up if main sponsor occupies chest center)
  if (hasMainSponsor) {
    drawOutlinedNumber(ctx, playerNumber || '7', w * 0.5, h * 0.62, 118);
  } else {
    drawOutlinedNumber(ctx, playerNumber || '7', w * 0.5, h * 0.36, 128);
  }

  return canvas;
}

/**
 * Creates the BACK jersey torso CanvasTexture matching `completo_7Pumas_81a73b02.jpeg`.
 */
export function buildBackJerseyCanvas(
  playerName: string,
  playerNumber: string,
): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, w, h);

  // Very subtle tonal diagonal fabric sheen on back
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.32, 80, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, 'rgba(255,255,255,0.045)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // White curved underarm/shoulder accent flashes on back edges
  ctx.save();
  ctx.fillStyle = '#f4f4f5';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.12);
  ctx.quadraticCurveTo(w * 0.085, h * 0.23, w * 0.015, h * 0.35);
  ctx.lineTo(0, h * 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w, h * 0.12);
  ctx.quadraticCurveTo(w * 0.915, h * 0.23, w * 0.985, h * 0.35);
  ctx.lineTo(w, h * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Player Name (athletic bold block lettering matching reference)
  const displayName = (playerName || 'PUMAS').toUpperCase();
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 108px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = '6px';
  ctx.fillText(displayName, w * 0.5, h * 0.28);
  ctx.restore();

  // Large double-outlined white jersey number
  drawOutlinedNumber(ctx, playerNumber || '7', w * 0.5, h * 0.52, 290);

  // Subtle bottom hem seam stitch line
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.96);
  ctx.lineTo(w, h * 0.96);
  ctx.stroke();

  return canvas;
}

/**
 * Creates sleeve texture with matte black fabric, subtle grey top shoulder stripe,
 * and white cuff seam trim matching the reference jersey.
 */
export function buildSleeveCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, w, h);

  // Subtle grey shoulder raglan accent strip
  ctx.fillStyle = '#a1a1aa';
  ctx.fillRect(w * 0.44, 0, w * 0.12, h * 0.48);

  // Slight tonal hem finish
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, h * 0.92, w, 4);

  return canvas;
}

/**
 * Creates front shorts leg textures (crest on right leg, number on left leg).
 */
export function buildShortLegCanvas(
  side: 'left' | 'right',
  crestCanvas: HTMLCanvasElement,
  playerNumber: string,
): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b0b0e';
  ctx.fillRect(0, 0, w, h);

  // Subtle light-grey side seam stripe on outer edge
  ctx.fillStyle = '#a1a1aa';
  if (side === 'right') {
    // Viewer's left leg (right leg of player) -> crest
    ctx.fillRect(0, 0, 12, h);
    ctx.drawImage(crestCanvas, w * 0.38 - 64, h * 0.72 - 64, 128, 128);
  } else {
    // Viewer's right leg (left leg of player) -> outlined number
    ctx.fillRect(w - 12, 0, 12, h);
    drawOutlinedNumber(ctx, playerNumber || '7', w * 0.62, h * 0.73, 126);
  }

  // Bottom hem line
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.95);
  ctx.lineTo(w, h * 0.95);
  ctx.stroke();

  return canvas;
}

export interface DecalRenderState {
  slotId: SlotId;
  label: string;
  sizeCm: string;
  status: 'available' | 'in_cart' | 'booked';
  isHovered: boolean;
  isSelected: boolean;
  showGuides: boolean;
  logoDataUrl?: string;
  brandName?: string;
  colorMode?: LogoColorMode;
  logoScale?: number;
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadLogoImage(dataUrl: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(dataUrl)) return imageCache.get(dataUrl)!;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
  imageCache.set(dataUrl, p);
  return p;
}

/**
 * Renders a crisp high-resolution sponsor decal (or interactive slot guide overlay)
 * onto a CanvasTexture. Handles both Original color and Monochrome White conversion.
 */
export async function renderDecalCanvas(
  state: DecalRenderState,
  aspectRatio: number,
): Promise<HTMLCanvasElement> {
  const w = 512;
  const h = Math.max(160, Math.round(w / aspectRatio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const hasLogo = Boolean(state.logoDataUrl);

  // Subtle dashed frame for guides / hover / selection
  if (state.isSelected || state.isHovered || (state.showGuides && !hasLogo)) {
    const accent = state.isSelected
      ? '#38BDF8'
      : state.status === 'booked'
        ? '#A1A1AA'
        : state.status === 'in_cart'
          ? '#F59E0B'
          : '#38BDF8';

    ctx.save();
    ctx.fillStyle = state.isSelected
      ? 'rgba(9, 9, 11, 0.72)'
      : state.isHovered
        ? 'rgba(9, 9, 11, 0.64)'
        : state.status === 'available'
          ? 'rgba(9, 9, 11, 0.42)'
          : 'rgba(24, 24, 27, 0.35)';

    const pad = 8;
    ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

    ctx.strokeStyle = accent;
    ctx.lineWidth = state.isSelected ? 5 : 3;
    ctx.setLineDash(state.isSelected ? [] : [12, 8]);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.restore();
  }

  // Empty slot placeholder text when guide / hover / selected
  if (!hasLogo && (state.showGuides || state.isHovered || state.isSelected)) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    const titleSize = Math.min(36, Math.max(22, Math.round(h * 0.22)));
    ctx.font = `700 ${titleSize}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 6;
    ctx.fillText(state.label.toUpperCase(), w / 2, h * 0.43);

    ctx.fillStyle = state.isSelected ? '#7DD3FC' : '#D4D4D8';
    const subSize = Math.min(19, Math.max(14, Math.round(h * 0.12)));
    ctx.font = `500 ${subSize}px "JetBrains Mono", monospace`;
    ctx.fillText(state.sizeCm, w / 2, h * 0.68);
    ctx.restore();
    return canvas;
  }

  // Render sponsor logo
  if (hasLogo && state.logoDataUrl) {
    const img = await loadLogoImage(state.logoDataUrl);
    if (img) {
      const scale = Math.max(0.65, Math.min(1.25, state.logoScale ?? 1));
      const pad = 22;
      const maxW = (w - pad * 2) * Math.min(scale, 1.15);
      const maxH = (h - pad * 2) * Math.min(scale, 1.15);
      const imgAspect = img.width / Math.max(1, img.height);
      const boxAspect = maxW / maxH;
      let drawW = maxW;
      let drawH = maxH;
      if (imgAspect > boxAspect) {
        drawH = maxW / imgAspect;
      } else {
        drawW = maxH * imgAspect;
      }
      const dx = (w - drawW) / 2;
      const dy = (h - drawH) / 2;

      if (state.colorMode === 'white') {
        const temp = document.createElement('canvas');
        temp.width = w;
        temp.height = h;
        const tCtx = temp.getContext('2d')!;
        tCtx.drawImage(img, dx, dy, drawW, drawH);
        tCtx.globalCompositeOperation = 'source-in';
        tCtx.fillStyle = '#FFFFFF';
        tCtx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 6;
        ctx.drawImage(temp, 0, 0);
        ctx.restore();
      } else {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 6;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();
      }
    } else if (state.brandName) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 40px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.brandName.toUpperCase(), w / 2, h / 2);
    }
  }

  return canvas;
}
