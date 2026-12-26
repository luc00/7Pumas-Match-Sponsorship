import * as THREE from 'three';
import { SlotId } from '../types/sponsorship';

export const REFERENCE_KIT_URL = '/assets/aistudio/completo_7Pumas_81a73b02.jpeg';

// Normalized canvas dimensions for both front & back kit cutouts
export const KIT_TEX_W = 512;
export const KIT_TEX_H = 880;
// Physical 3D dimensions of the full kit (jersey + shorts) in Three.js units
export const KIT_WORLD_W = 0.88;
export const KIT_WORLD_H = (KIT_TEX_H / KIT_TEX_W) * KIT_WORLD_W; // ~1.512
export const KIT_MAX_HALF_DEPTH = 0.145;

// Exact measured bounding boxes inside the 1024x1024 reference JPEG
// Front spans x: 62..481 (w=420), Back spans x: 566..967 (w=402)
// Scaling BACK_CROP width to 432 matches front & back silhouettes proportionally pixel-for-pixel.
const FRONT_CROP = { x: 46, y: 138, w: 452, h: 764 }; // center X = 272
const BACK_CROP = { x: 550.5, y: 138, w: 432, h: 764 }; // center X = 766.5

export interface KitPhotoAssets {
  frontCanvas: HTMLCanvasElement;
  backCanvas: HTMLCanvasElement;
  frontTexture: THREE.CanvasTexture;
  backTexture: THREE.CanvasTexture;
  /** Normalized depth field [0..1] on grid (gridW x gridH), row-major top-to-bottom */
  gridW: number;
  gridH: number;
  depthFront: Float32Array;
  depthBack: Float32Array;
  alphaMask: Uint8Array;
}

/**
 * Flood-fills connected white/near-white background pixels starting from image borders
 * and the lower shorts leg gap, preserving interior whites (collar, puma lines, crests,
 * Name, 0, underarm panels) 100% intact.
 */
function removeConnectedWhiteBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  extraSeeds: Array<[number, number]>,
): Uint8Array {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);

  const isNearWhite = (idx4: number) => {
    const r = d[idx4];
    const g = d[idx4 + 1];
    const b = d[idx4 + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return minC > 228 && maxC - minC < 26;
  };

  // BFS queue using typed array for speed
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const push = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    if (!isNearWhite(p * 4)) return;
    visited[p] = 1;
    isBg[p] = 1;
    queue[tail++] = p;
  };

  // Seed all 4 edges
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  // Seed interior leg-gap & sleeve-gap pockets
  for (const [sx, sy] of extraSeeds) {
    push(Math.round(sx * w), Math.round(sy * h));
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }

  // Zero alpha on background and soften/de-fringe 1-2px border pixels
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (isBg[p]) {
      d[i + 3] = 0;
    } else {
      const x = p % w;
      const y = (p - x) / w;
      let bgNeighbors = 0;
      if (x > 0 && isBg[p - 1]) bgNeighbors++;
      if (x < w - 1 && isBg[p + 1]) bgNeighbors++;
      if (y > 0 && isBg[p - w]) bgNeighbors++;
      if (y < h - 1 && isBg[p + w]) bgNeighbors++;

      if (bgNeighbors > 0) {
        const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
        // Eliminate faint JPEG white halo around dark cloth edges
        if (lum > 185) {
          d[i + 3] = 0;
          isBg[p] = 1;
        } else if (lum > 125) {
          d[i] = Math.round(d[i] * 0.4);
          d[i + 1] = Math.round(d[i + 1] * 0.4);
          d[i + 2] = Math.round(d[i + 2] * 0.4);
          d[i + 3] = 190;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const mask = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    mask[p] = d[p * 4 + 3] > 64 ? 1 : 0;
  }
  return mask;
}

/**
 * Downsamples silhouette mask and computes a smooth 3D thickness profile
 * (distance-from-edge + subtle anatomical chest/sleeve/shorts shaping).
 */
function buildDepthField(
  frontMask: Uint8Array,
  backMask: Uint8Array,
  srcW: number,
  srcH: number,
  gridW: number,
  gridH: number,
): {
  depthFront: Float32Array;
  depthBack: Float32Array;
  alphaMask: Uint8Array;
} {
  const n = gridW * gridH;
  const alphaMask = new Uint8Array(n);
  const fDist = new Float32Array(n);
  const bDist = new Float32Array(n);

  // Sample both masks separately and take intersection (with 1px tolerance fallback)
  // so front/back silhouette edges meet seamlessly without dark teeth poking outside.
  for (let gy = 0; gy < gridH; gy++) {
    const sy = Math.min(srcH - 1, Math.round((gy / (gridH - 1)) * (srcH - 1)));
    for (let gx = 0; gx < gridW; gx++) {
      const sx = Math.min(srcW - 1, Math.round((gx / (gridW - 1)) * (srcW - 1)));
      const p = sy * srcW + sx;
      const gf = frontMask[p];
      const gb = backMask[(srcW - 1 - sx) + sy * srcW]; // mirrored back X alignment
      const idx = gy * gridW + gx;
      alphaMask[idx] = gf && gb ? 1 : 0;
    }
  }

  // Approximate Euclidean distance transform (2-pass chamfer)
  const computeDist = (mask: Uint8Array, out: Float32Array) => {
    const INF = 1e6;
    for (let i = 0; i < n; i++) {
      out[i] = mask[i] ? INF : 0;
    }
    // Forward pass
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const i = y * gridW + x;
        if (out[i] === 0) continue;
        let v = out[i];
        if (x > 0) v = Math.min(v, out[i - 1] + 1);
        if (y > 0) v = Math.min(v, out[i - gridW] + 1);
        if (x > 0 && y > 0) v = Math.min(v, out[i - gridW - 1] + 1.414);
        if (x < gridW - 1 && y > 0) v = Math.min(v, out[i - gridW + 1] + 1.414);
        out[i] = v;
      }
    }
    // Backward pass
    for (let y = gridH - 1; y >= 0; y--) {
      for (let x = gridW - 1; x >= 0; x--) {
        const i = y * gridW + x;
        if (out[i] === 0) continue;
        let v = out[i];
        if (x < gridW - 1) v = Math.min(v, out[i + 1] + 1);
        if (y < gridH - 1) v = Math.min(v, out[i + gridW] + 1);
        if (x < gridW - 1 && y < gridH - 1) v = Math.min(v, out[i + gridW + 1] + 1.414);
        if (x > 0 && y < gridH - 1) v = Math.min(v, out[i + gridW - 1] + 1.414);
        out[i] = v;
      }
    }
  };

  computeDist(alphaMask, fDist);

  // Smooth the distance field (3 separable box-blur passes) for buttery cloth curvature
  const temp = new Float32Array(n);
  const smooth = (arr: Float32Array) => {
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < gridH; y++) {
        for (let x = 0; x < gridW; x++) {
          let sum = 0;
          let count = 0;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx >= 0 && nx < gridW) {
              sum += arr[y * gridW + nx];
              count++;
            }
          }
          temp[y * gridW + x] = sum / count;
        }
      }
      for (let y = 0; y < gridH; y++) {
        for (let x = 0; x < gridW; x++) {
          let sum = 0;
          let count = 0;
          for (let dy = -2; dy <= 2; dy++) {
            const ny = y + dy;
            if (ny >= 0 && ny < gridH) {
              sum += temp[ny * gridW + x];
              count++;
            }
          }
          arr[y * gridW + x] = sum / count;
        }
      }
    }
  };

  smooth(fDist);

  let maxD = 1;
  for (let i = 0; i < n; i++) {
    if (fDist[i] > maxD) maxD = fDist[i];
  }

  for (let y = 0; y < gridH; y++) {
    const vNorm = y / (gridH - 1); // 0 top, 1 bottom
    // Subtle athletic profile: chest & upper back fullest, sleeves & legs slightly slimmer
    const zoneScale =
      vNorm < 0.14
        ? THREE.MathUtils.lerp(0.68, 0.94, vNorm / 0.14)
        : vNorm < 0.56
          ? 1.0
          : vNorm < 0.68
            ? 0.88
            : THREE.MathUtils.lerp(0.84, 0.72, (vNorm - 0.68) / 0.32);

    for (let x = 0; x < gridW; x++) {
      const i = y * gridW + x;
      if (!alphaMask[i]) {
        fDist[i] = 0;
        bDist[i] = 0;
        continue;
      }
      const norm = Math.min(1, fDist[i] / (maxD * 0.86));
      // Rounded pillow-dome cross-section matching real ghost-mannequin kit volume
      const rounded = Math.pow(norm, 0.56) * zoneScale;
      // Front slightly fuller at chest, back slightly fuller at shoulder blades
      const chestRelief = vNorm > 0.14 && vNorm < 0.42 ? 0.08 * Math.sin(((vNorm - 0.14) / 0.28) * Math.PI) : 0;
      fDist[i] = Math.min(1.08, rounded + chestRelief * norm);
      bDist[i] = Math.min(1.04, rounded * 0.96);
    }
  }

  return { depthFront: fDist, depthBack: bDist, alphaMask };
}

/**
 * Loads the exact user-attached reference photo (`completo_7Pumas_81a73b02.jpeg`),
 * isolates the front and back kits cleanly, and builds synchronized textures + 3D volume field.
 */
export async function loadReferenceKitAssets(
  maxAnisotropy: number,
): Promise<KitPhotoAssets> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Impossibile caricare immagine kit di riferimento'));
    img.src = REFERENCE_KIT_URL;
  });

  // Extract FRONT
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = KIT_TEX_W;
  frontCanvas.height = KIT_TEX_H;
  const fCtx = frontCanvas.getContext('2d')!;
  fCtx.clearRect(0, 0, KIT_TEX_W, KIT_TEX_H);
  fCtx.drawImage(
    img,
    FRONT_CROP.x,
    FRONT_CROP.y,
    FRONT_CROP.w,
    FRONT_CROP.h,
    0,
    0,
    KIT_TEX_W,
    KIT_TEX_H,
  );
  const frontMask = removeConnectedWhiteBackground(fCtx, KIT_TEX_W, KIT_TEX_H, [
    [0.5, 0.94], // gap between shorts legs
    [0.5, 0.85],
  ]);

  // Extract BACK
  const backCanvas = document.createElement('canvas');
  backCanvas.width = KIT_TEX_W;
  backCanvas.height = KIT_TEX_H;
  const bCtx = backCanvas.getContext('2d')!;
  bCtx.clearRect(0, 0, KIT_TEX_W, KIT_TEX_H);
  bCtx.drawImage(
    img,
    BACK_CROP.x,
    BACK_CROP.y,
    BACK_CROP.w,
    BACK_CROP.h,
    0,
    0,
    KIT_TEX_W,
    KIT_TEX_H,
  );
  const backMask = removeConnectedWhiteBackground(bCtx, KIT_TEX_W, KIT_TEX_H, [
    [0.5, 0.94],
    [0.5, 0.85],
  ]);

  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.anisotropy = maxAnisotropy;
  frontTexture.minFilter = THREE.LinearMipmapLinearFilter;
  frontTexture.magFilter = THREE.LinearFilter;

  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.anisotropy = maxAnisotropy;
  backTexture.minFilter = THREE.LinearMipmapLinearFilter;
  backTexture.magFilter = THREE.LinearFilter;

  const gridW = 112;
  const gridH = 190;
  const { depthFront, depthBack, alphaMask } = buildDepthField(
    frontMask,
    backMask,
    KIT_TEX_W,
    KIT_TEX_H,
    gridW,
    gridH,
  );

  return {
    frontCanvas,
    backCanvas,
    frontTexture,
    backTexture,
    gridW,
    gridH,
    depthFront,
    depthBack,
    alphaMask,
  };
}

/**
 * Samples interpolated depth [0..1] from the heightfield at photo UV (u in [0..1] left->right, v in [0..1] top->bottom).
 */
export function sampleKitDepth(
  assets: KitPhotoAssets,
  side: 'front' | 'back',
  u: number,
  v: number,
): number {
  const { gridW, gridH } = assets;
  const field = side === 'front' ? assets.depthFront : assets.depthBack;
  // For back side, convert back-photo horizontal coord u to world-aligned grid gx
  const gxF = (side === 'front' ? u : 1 - u) * (gridW - 1);
  const gyF = v * (gridH - 1);
  const x0 = Math.max(0, Math.min(gridW - 1, Math.floor(gxF)));
  const y0 = Math.max(0, Math.min(gridH - 1, Math.floor(gyF)));
  const x1 = Math.min(gridW - 1, x0 + 1);
  const y1 = Math.min(gridH - 1, y0 + 1);
  const fx = gxF - x0;
  const fy = gyF - y0;

  const d00 = field[y0 * gridW + x0];
  const d10 = field[y0 * gridW + x1];
  const d01 = field[y1 * gridW + x0];
  const d11 = field[y1 * gridW + x1];

  const top = d00 * (1 - fx) + d10 * fx;
  const bot = d01 * (1 - fx) + d11 * fx;
  return top * (1 - fy) + bot * fy;
}

/**
 * Builds the solid, dual-sided volumetric 3D garment group (front sculpted photo mesh +
 * back sculpted photo mesh + matte black stitched side walls sealing every border edge).
 */
export function buildVolumetricPhotoKitGroup(assets: KitPhotoAssets): THREE.Group {
  const { gridW, gridH, depthFront, depthBack, alphaMask } = assets;
  const group = new THREE.Group();

  // Build FRONT sculpted mesh
  const buildShell = (side: 'front' | 'back', tex: THREE.CanvasTexture) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const depthArr = side === 'front' ? depthFront : depthBack;
    const zSign = side === 'front' ? 1 : -1;

    for (let gy = 0; gy < gridH; gy++) {
      const vTop = gy / (gridH - 1);
      const y = (0.5 - vTop) * KIT_WORLD_H;
      for (let gx = 0; gx < gridW; gx++) {
        const uWorld = gx / (gridW - 1);
        const x = (uWorld - 0.5) * KIT_WORLD_W;
        const z = depthArr[gy * gridW + gx] * KIT_MAX_HALF_DEPTH * zSign;
        positions.push(x, y, z);
        // Front UV matches photo left-to-right; Back UV mirrored so facing -Z reads left-to-right
        uvs.push(side === 'front' ? uWorld : 1 - uWorld, 1 - vTop);
      }
    }

    for (let gy = 0; gy < gridH - 1; gy++) {
      for (let gx = 0; gx < gridW - 1; gx++) {
        const a = gy * gridW + gx;
        const b = a + 1;
        const c = a + gridW;
        const d = c + 1;
        if (!alphaMask[a] && !alphaMask[b] && !alphaMask[c] && !alphaMask[d]) {
          continue;
        }
        if (side === 'front') {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
      transparent: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  group.add(buildShell('front', assets.frontTexture));
  group.add(buildShell('back', assets.backTexture));

  // Build smooth diagonal side-seam gusset walls via Marching Squares on a blurred
  // float silhouette field — completely eliminates jagged stair-step teeth on shoulders & sleeves.
  const n = gridW * gridH;
  const smoothMask = new Float32Array(n);
  const tmpMask = new Float32Array(n);
  for (let i = 0; i < n; i++) smoothMask[i] = alphaMask[i];

  // 2 separable blur passes for silky-smooth contour interpolation
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx >= 0 && nx < gridW) {
            sum += smoothMask[y * gridW + nx];
            cnt++;
          }
        }
        tmpMask[y * gridW + x] = sum / cnt;
      }
    }
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny >= 0 && ny < gridH) {
            sum += tmpMask[ny * gridW + x];
            cnt++;
          }
        }
        smoothMask[y * gridW + x] = sum / cnt;
      }
    }
  }

  const sampleSmooth = (arr: Float32Array, gxF: number, gyF: number) => {
    const x0 = Math.max(0, Math.min(gridW - 1, Math.floor(gxF)));
    const y0 = Math.max(0, Math.min(gridH - 1, Math.floor(gyF)));
    const x1 = Math.min(gridW - 1, x0 + 1);
    const y1 = Math.min(gridH - 1, y0 + 1);
    const fx = gxF - x0;
    const fy = gyF - y0;
    const top = arr[y0 * gridW + x0] * (1 - fx) + arr[y0 * gridW + x1] * fx;
    const bot = arr[y1 * gridW + x0] * (1 - fx) + arr[y1 * gridW + x1] * fx;
    return top * (1 - fy) + bot * fy;
  };

  const seamPositions: number[] = [];
  const iso = 0.58; // Slight inset so seam walls stay cleanly inside anti-aliased opaque texture

  const interpPt = (
    x1: number, y1: number, v1: number,
    x2: number, y2: number, v2: number,
  ): [number, number] => {
    const denom = v2 - v1;
    const t = Math.abs(denom) < 1e-5 ? 0.5 : THREE.MathUtils.clamp((iso - v1) / denom, 0, 1);
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  };

  const pushContourWall = (a: [number, number], b: [number, number]) => {
    const x1 = (a[0] / (gridW - 1) - 0.5) * KIT_WORLD_W;
    const y1 = (0.5 - a[1] / (gridH - 1)) * KIT_WORLD_H;
    const z1f = sampleSmooth(depthFront, a[0], a[1]) * KIT_MAX_HALF_DEPTH * 0.92;
    const z1b = -sampleSmooth(depthBack, a[0], a[1]) * KIT_MAX_HALF_DEPTH * 0.92;

    const x2 = (b[0] / (gridW - 1) - 0.5) * KIT_WORLD_W;
    const y2 = (0.5 - b[1] / (gridH - 1)) * KIT_WORLD_H;
    const z2f = sampleSmooth(depthFront, b[0], b[1]) * KIT_MAX_HALF_DEPTH * 0.92;
    const z2b = -sampleSmooth(depthBack, b[0], b[1]) * KIT_MAX_HALF_DEPTH * 0.92;

    seamPositions.push(
      x1, y1, z1f,
      x2, y2, z2f,
      x2, y2, z2b,
      x1, y1, z1f,
      x2, y2, z2b,
      x1, y1, z1b,
    );
  };

  // Marching Squares lookup table (edge indices: 0=top, 1=right, 2=bottom, 3=left)
  const MS_TABLE: number[][][] = [
    [],
    [[3, 2]],
    [[2, 1]],
    [[3, 1]],
    [[0, 1]],
    [[3, 0], [2, 1]],
    [[0, 2]],
    [[3, 0]],
    [[0, 3]],
    [[0, 2]],
    [[0, 1], [3, 2]],
    [[0, 1]],
    [[1, 3]],
    [[1, 2]],
    [[2, 3]],
    [],
  ];

  for (let gy = 0; gy < gridH - 1; gy++) {
    for (let gx = 0; gx < gridW - 1; gx++) {
      const v0 = smoothMask[gy * gridW + gx];         // top-left (bit 8)
      const v1 = smoothMask[gy * gridW + gx + 1];     // top-right (bit 4)
      const v2 = smoothMask[(gy + 1) * gridW + gx + 1]; // bottom-right (bit 2)
      const v3 = smoothMask[(gy + 1) * gridW + gx];   // bottom-left (bit 1)
      let code = 0;
      if (v0 >= iso) code |= 8;
      if (v1 >= iso) code |= 4;
      if (v2 >= iso) code |= 2;
      if (v3 >= iso) code |= 1;
      const segs = MS_TABLE[code];
      if (!segs.length) continue;

      const edgePt = (edge: number): [number, number] => {
        if (edge === 0) return interpPt(gx, gy, v0, gx + 1, gy, v1);
        if (edge === 1) return interpPt(gx + 1, gy, v1, gx + 1, gy + 1, v2);
        if (edge === 2) return interpPt(gx, gy + 1, v3, gx + 1, gy + 1, v2);
        return interpPt(gx, gy, v0, gx, gy + 1, v3);
      };

      for (const [eA, eB] of segs) {
        pushContourWall(edgePt(eA), edgePt(eB));
      }
    }
  }

  const seamGeo = new THREE.BufferGeometry();
  seamGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(seamPositions, 3),
  );
  seamGeo.computeVertexNormals();
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(seamGeo, seamMat));

  return group;
}

export interface PhotoSlotRect {
  side: 'front' | 'back';
  u0: number;
  u1: number;
  vTop: number; // 0 = top of cropped kit image
  vBot: number; // 1 = bottom of cropped kit image
}

/**
 * Exact sponsor decal UV regions mapped onto `completo_7Pumas_81a73b02.jpeg` front & back cutouts.
 */
export const PHOTO_SLOT_RECTS: Record<SlotId, PhotoSlotRect> = {
  petto_centrale: { side: 'front', u0: 0.29, u1: 0.71, vTop: 0.245, vBot: 0.375 },
  clavicola: { side: 'front', u0: 0.54, u1: 0.74, vTop: 0.135, vBot: 0.205 },
  manica_dx: { side: 'front', u0: 0.075, u1: 0.215, vTop: 0.15, vBot: 0.228 },
  manica_sx: { side: 'front', u0: 0.785, u1: 0.925, vTop: 0.15, vBot: 0.228 },
  alto_retro: { side: 'back', u0: 0.33, u1: 0.67, vTop: 0.048, vBot: 0.115 },
  basso_retro: { side: 'back', u0: 0.25, u1: 0.75, vTop: 0.435, vBot: 0.56 },
  pantaloncino_fronte_dx: { side: 'front', u0: 0.20, u1: 0.41, vTop: 0.695, vBot: 0.785 },
  pantaloncino_fronte_sx: { side: 'front', u0: 0.59, u1: 0.80, vTop: 0.695, vBot: 0.785 },
  pantaloncino_retro: { side: 'back', u0: 0.28, u1: 0.72, vTop: 0.675, vBot: 0.785 },
};

/**
 * Returns the true world-space width/height aspect ratio of the decal patch for `slotId`,
 * ensuring crisp unstretched typography and sponsor logos.
 */
export function getPhotoSlotAspect(slotId: SlotId): number {
  const rect = PHOTO_SLOT_RECTS[slotId];
  const w = (rect.u1 - rect.u0) * KIT_WORLD_W;
  const h = (rect.vBot - rect.vTop) * KIT_WORLD_H;
  return w / Math.max(1e-4, h);
}

/**
 * Generates a curved surface-conforming sponsor decal patch that hugs the EXACT
 * sculpted 3D surface depth of the real kit photo at `slotId`.
 */
export function createPhotoSponsorPatch(
  assets: KitPhotoAssets,
  slotId: SlotId,
): THREE.BufferGeometry {
  const rect = PHOTO_SLOT_RECTS[slotId];
  const segsU = 16;
  const segsV = 10;
  const offset = 0.011;
  const zSign = rect.side === 'front' ? 1 : -1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const vTex = iv / segsV; // 0 = bottom of logo texture, 1 = top
    const vPhoto = THREE.MathUtils.lerp(rect.vBot, rect.vTop, vTex);
    const y = (0.5 - vPhoto) * KIT_WORLD_H;

    for (let iu = 0; iu <= segsU; iu++) {
      const uTex = iu / segsU; // 0 = left of logo texture, 1 = right
      const uPhoto = THREE.MathUtils.lerp(rect.u0, rect.u1, uTex);
      const xWorld =
        rect.side === 'front'
          ? (uPhoto - 0.5) * KIT_WORLD_W
          : (0.5 - uPhoto) * KIT_WORLD_W;
      const d = sampleKitDepth(assets, rect.side, uPhoto, vPhoto);
      const z = (d * KIT_MAX_HALF_DEPTH + offset) * zSign;
      positions.push(xWorld, y, z);
      uvs.push(uTex, vTex);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = a + (segsU + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
