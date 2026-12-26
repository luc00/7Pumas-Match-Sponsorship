import * as THREE from 'three';
import { SlotId } from '../types/sponsorship';

/**
 * Evaluates a point on the athletic jersey torso surface.
 * v in [0, 1]: 0 = bottom hem, 1 = shoulder/neck seam.
 * theta in [0, 2PI]: 0 = center front (+Z), PI = center back (-Z).
 */
export function evalTorsoPoint(v: number, theta: number, out = new THREE.Vector3()): THREE.Vector3 {
  // Subtle curved athletic shirt profile: tapered waist -> muscular chest -> broad shoulder line
  const y = -0.02 + v * 0.72;

  // Half-width (X) across torso height
  let rx = 0.232;
  if (v < 0.28) {
    rx = THREE.MathUtils.lerp(0.236, 0.224, v / 0.28);
  } else if (v < 0.72) {
    rx = THREE.MathUtils.lerp(0.224, 0.266, Math.pow((v - 0.28) / 0.44, 0.85));
  } else {
    rx = THREE.MathUtils.lerp(0.266, 0.122, Math.pow((v - 0.72) / 0.28, 1.25));
  }

  // Half-depth (Z) chest & back contour
  let rz = 0.122;
  if (v < 0.3) {
    rz = THREE.MathUtils.lerp(0.114, 0.112, v / 0.3);
  } else if (v < 0.72) {
    rz = THREE.MathUtils.lerp(0.112, 0.136, Math.sin(((v - 0.3) / 0.42) * Math.PI * 0.65));
  } else {
    rz = THREE.MathUtils.lerp(0.136, 0.088, Math.pow((v - 0.72) / 0.28, 1.1));
  }

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Subtle squircle cross-section so chest and back look tailored, not tubular
  const superExp = 0.86;
  const x = Math.sign(sinT) * Math.pow(Math.abs(sinT), superExp) * rx;
  let z = Math.sign(cosT) * Math.pow(Math.abs(cosT), superExp) * rz;

  // Slight pectoral relief on upper front, subtle scapula roundness on upper back
  if (cosT > 0) {
    const chestBump = Math.exp(-Math.pow((v - 0.68) / 0.18, 2)) * 0.013 * Math.pow(cosT, 1.4);
    z += chestBump;
  } else {
    const backCurve = Math.exp(-Math.pow((v - 0.74) / 0.2, 2)) * 0.01 * Math.pow(-cosT, 1.3);
    z -= backCurve;
  }

  // Athletic shoulder slope down at sides near top
  const shoulderDrop = v > 0.76 ? Math.pow((v - 0.76) / 0.24, 1.45) * Math.abs(sinT) * 0.056 : 0;
  // Front V-crew scoop slightly lower at center front collar
  const neckScoop = v > 0.84 && cosT > 0.15 ? Math.pow((v - 0.84) / 0.16, 1.45) * Math.pow(cosT, 1.5) * 0.052 : 0;
  // Gentle drape ripple near hem
  const drape = (1 - v) * 0.003 * Math.sin(theta * 6);

  return out.set(x, y - shoulderDrop - neckScoop, z + drape);
}

/**
 * Evaluates a point on a separate front or back panel using normalized panel coords.
 * u in [-1, 1] left-to-right across viewer facing that panel.
 */
function evalPanelPoint(
  side: 'front' | 'back',
  uNorm: number,
  v: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const halfSpan = Math.PI * 0.502;
  const theta = side === 'front' ? uNorm * halfSpan : Math.PI + uNorm * halfSpan;
  return evalTorsoPoint(v, theta, out);
}

/**
 * Builds crisp separated front & back panels of the jersey torso so planar textures
 * (polygonal puma face on front, NAME & number on back) map without UV seam stretching.
 */
export function createTorsoPanelGeometry(
  side: 'front' | 'back',
  uSegs = 40,
  vSegs = 40,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const uNorm = u * 2 - 1;
      evalPanelPoint(side, uNorm, v, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + 1;
      const c = a + (uSegs + 1);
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

/**
 * Builds the sculpted white rib-knit collar ring around the neck opening.
 */
export function createCollarGeometry(): THREE.BufferGeometry {
  const segs = 56;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const p = evalTorsoPoint(0.985, theta, new THREE.Vector3());
    // Subtle raised rib-knit rim on back neck
    if (Math.cos(theta) < 0) p.y += 0.005 * -Math.cos(theta);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, 64, 0.011, 12, true);
}

/**
 * Creates a perfectly symmetric tapered athletic raglan sleeve using an
 * explicit orthonormal basis around the sleeve axis.
 * side = 'left' (+X viewer-right on front) or 'right' (-X viewer-left on front).
 */
export function evalSleevePoint(
  side: 'left' | 'right',
  t: number, // 0 = embedded inside shoulder socket, 1 = cuff end
  angle: number, // 0 = outer upper shoulder line, wraps around arm
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const sign = side === 'left' ? 1 : -1;

  // Straight athletic raglan sleeve axis starting cleanly inside shoulder torso
  const x0 = sign * 0.165;
  const y0 = 0.505;
  const z0 = -0.002;
  const x1 = sign * 0.425;
  const y1 = 0.315;
  const z1 = -0.008;

  const cx = THREE.MathUtils.lerp(x0, x1, t);
  const cy = THREE.MathUtils.lerp(y0, y1, t);
  const cz = THREE.MathUtils.lerp(z0, z1, t);

  // Unit axis direction from shoulder socket to cuff
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;

  // Guaranteed upward-pointing normal in the XY plane perpendicular to sleeve axis
  let ox = -uy * sign;
  let oy = ux * sign;
  if (oy < 0) {
    ox = -ox;
    oy = -oy;
  }

  // Smooth rounded deltoid cap taper: tucks cleanly into torso at t=0, swells gently, then tapers to cuff
  const shoulderCap = t < 0.24 ? Math.sin((t / 0.24) * (Math.PI * 0.5)) * 0.26 + 0.74 : 1;
  const rUp = THREE.MathUtils.lerp(0.106, 0.072, Math.pow(t, 0.9)) * shoulderCap;
  const rZ = THREE.MathUtils.lerp(0.108, 0.075, Math.pow(t, 0.9)) * shoulderCap;

  const cA = Math.cos(angle);
  const sA = Math.sin(angle);

  return out.set(cx + ox * cA * rUp, cy + oy * cA * rUp, cz + sA * rZ);
}

export function createSleeveGeometry(
  side: 'left' | 'right',
  tSegs = 22,
  aSegs = 32,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let it = 0; it <= tSegs; it++) {
    const t = it / tSegs;
    for (let ia = 0; ia <= aSegs; ia++) {
      const a = (ia / aSegs) * Math.PI * 2;
      evalSleevePoint(side, t, a, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(ia / aSegs, 1 - t);
    }
  }

  for (let it = 0; it < tSegs; it++) {
    for (let ia = 0; ia < aSegs; ia++) {
      const a = it * (aSegs + 1) + ia;
      const b = a + 1;
      const c = a + (aSegs + 1);
      const d = c + 1;
      if (side === 'left') {
        indices.push(a, c, d, a, d, b);
      } else {
        indices.push(a, b, d, a, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates a point on one leg of the athletic football shorts.
 * side: 'left' (+X player's left leg / viewer's right) or 'right' (-X player's right leg / viewer's left).
 * v in [0, 1]: 0 = bottom hem, 1 = upper hip joining waistband.
 * theta in [0, 2PI]: 0 = front (+Z), PI = back (-Z).
 */
export function evalShortLegPoint(
  side: 'left' | 'right',
  v: number,
  theta: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const sign = side === 'left' ? 1 : -1;
  const y = -0.58 + v * 0.36; // from -0.58 up to -0.22
  const cx = sign * THREE.MathUtils.lerp(0.145, 0.105, Math.pow(v, 0.9));
  const rx = THREE.MathUtils.lerp(0.118, 0.132, v);
  const rz = THREE.MathUtils.lerp(0.112, 0.124, v);
  const x = cx + Math.sin(theta) * rx;
  const z = Math.cos(theta) * rz;
  return out.set(x, y, z);
}

/**
 * Builds the upper waistband/pelvis volume of the shorts (y = -0.25 to -0.075).
 */
export function createShortsWaistGeometry(): THREE.BufferGeometry {
  const vSegs = 16;
  const aSegs = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const y = -0.25 + v * 0.175;
    const rx = THREE.MathUtils.lerp(0.242, 0.226, v);
    const rz = THREE.MathUtils.lerp(0.128, 0.116, v);
    for (let ia = 0; ia <= aSegs; ia++) {
      const a = (ia / aSegs) * Math.PI * 2;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const x = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.85) * rx;
      const z = Math.sign(cosA) * Math.pow(Math.abs(cosA), 0.85) * rz;
      positions.push(x, y, z);
      uvs.push(ia / aSegs, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let ia = 0; ia < aSegs; ia++) {
      const a = iv * (aSegs + 1) + ia;
      const b = a + 1;
      const c = a + (aSegs + 1);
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

/**
 * Builds one front-mapped or full tubular shorts leg with clean UVs for crest/number.
 */
export function createShortLegGeometry(side: 'left' | 'right'): THREE.BufferGeometry {
  const vSegs = 20;
  const aSegs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let ia = 0; ia <= aSegs; ia++) {
      const frac = ia / aSegs;
      // Theta centered at front (+Z) so crest/number on front side read crisply
      const theta = (frac - 0.5) * Math.PI * 2;
      evalShortLegPoint(side, v, theta, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(frac, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let ia = 0; ia < aSegs; ia++) {
      const a = iv * (aSegs + 1) + ia;
      const b = a + 1;
      const c = a + (aSegs + 1);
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

/**
 * Builds curved front-facing quad for each shorts leg surface graphic (crest / number)
 * hovering cleanly +0.003 above fabric with polygonOffset so zero UV warping occurs.
 */
export function createShortLegGraphicPatch(
  side: 'left' | 'right',
): THREE.BufferGeometry {
  const uSegs = 16;
  const vSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const pU = new THREE.Vector3();
  const pV = new THREE.Vector3();
  const eps = 0.008;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = 0.04 + (iv / vSegs) * 0.92;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = (u - 0.5) * 1.95; // wraps smoothly around front face of leg
      evalShortLegPoint(side, v, theta, p);
      evalShortLegPoint(side, v, theta + eps, pU);
      evalShortLegPoint(side, v + eps, theta, pV);
      n.subVectors(pU, p).cross(pV.clone().sub(p)).normalize();
      p.addScaledVector(n, 0.003);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, iv / vSegs);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + 1;
      const c = a + (uSegs + 1);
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

/**
 * Creates curved surface-conforming sponsor decal patch geometries for all 9 slots.
 * Each patch samples the exact mathematical surface of torso/sleeves/shorts and
 * pushes outward along the unit surface normal by `offset`.
 */
export function createSponsorPatchGeometry(slotId: SlotId): THREE.BufferGeometry {
  const segsU = 14;
  const segsV = 10;
  const offset = 0.0065;

  const evalFn = (u: number, v: number, target: THREE.Vector3) => {
    switch (slotId) {
      case 'petto_centrale': {
        const theta = (u - 0.5) * 1.24;
        const tv = 0.45 + v * 0.16;
        return evalTorsoPoint(tv, theta, target);
      }
      case 'clavicola': {
        // Viewer's right chest (player's left chest, opposite 7Pumas crest)
        const theta = 0.25 + u * 0.52;
        const tv = 0.72 + v * 0.105;
        return evalTorsoPoint(tv, theta, target);
      }
      case 'alto_retro': {
        const theta = Math.PI + (u - 0.5) * 0.86;
        const tv = 0.81 + v * 0.095;
        return evalTorsoPoint(tv, theta, target);
      }
      case 'basso_retro': {
        const theta = Math.PI + (u - 0.5) * 1.38;
        const tv = 0.13 + v * 0.16;
        return evalTorsoPoint(tv, theta, target);
      }
      case 'manica_sx': {
        // Player's left sleeve (+X), outer upper face facing viewer from +X
        // v=0 (bottom of logo) -> lower sleeve (larger t), v=1 (top) -> higher sleeve (smaller t)
        const t = THREE.MathUtils.lerp(0.76, 0.34, v);
        // From +X looking toward origin: viewer's left is +Z (sin > 0), right is -Z (sin < 0)
        const a = THREE.MathUtils.lerp(0.72, -0.72, u);
        return evalSleevePoint('left', t, a, target);
      }
      case 'manica_dx': {
        // Player's right sleeve (-X), outer upper face facing viewer from -X
        const t = THREE.MathUtils.lerp(0.76, 0.34, v);
        // From -X looking toward origin: viewer's left is -Z (sin < 0), right is +Z (sin > 0)
        const a = THREE.MathUtils.lerp(-0.72, 0.72, u);
        return evalSleevePoint('right', t, a, target);
      }
      case 'pantaloncino_fronte_dx': {
        // Player's right leg (-X / viewer's left front) above crest
        const theta = (u - 0.5) * 0.85;
        const lv = 0.46 + v * 0.25;
        return evalShortLegPoint('right', lv, theta, target);
      }
      case 'pantaloncino_fronte_sx': {
        // Player's left leg (+X / viewer's right front) above number
        const theta = (u - 0.5) * 0.85;
        const lv = 0.46 + v * 0.25;
        return evalShortLegPoint('left', lv, theta, target);
      }
      case 'pantaloncino_retro': {
        // Centered on back upper waistband/hips of shorts
        const theta = Math.PI + (u - 0.5) * 1.15;
        const vy = -0.245 + v * 0.125;
        const rx = THREE.MathUtils.lerp(0.242, 0.228, v);
        const rz = THREE.MathUtils.lerp(0.128, 0.118, v);
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const x = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.85) * rx;
        const z = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.85) * rz;
        return target.set(x, vy, z);
      }
    }
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const pU = new THREE.Vector3();
  const pV = new THREE.Vector3();
  const n = new THREE.Vector3();
  const eps = 0.01;

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      evalFn(u, v, p);
      evalFn(Math.min(1, u + eps), v, pU);
      evalFn(u, Math.min(1, v + eps), pV);

      const dU = pU.sub(p);
      const dV = pV.sub(p);
      if (dU.lengthSq() > 1e-8 && dV.lengthSq() > 1e-8) {
        n.crossVectors(dU, dV).normalize();
      } else {
        n.set(0, 0, 1);
      }

      // Ensure outward normal flips away from kit centerline
      if (slotId === 'manica_sx') {
        if (n.x < 0.25) n.set(1, 0.35, 0).normalize();
      } else if (slotId === 'manica_dx') {
        if (n.x > -0.25) n.set(-1, 0.35, 0).normalize();
      } else {
        const refDot = p.x * n.x + p.z * n.z;
        if (refDot < 0) n.negate();
      }

      p.addScaledVector(n, offset);
      positions.push(p.x, p.y, p.z);
      // Mirror horizontal UV if needed so text ALWAYS reads left-to-right from outside
      const mirrorU =
        slotId === 'alto_retro' ||
        slotId === 'basso_retro' ||
        slotId === 'pantaloncino_retro';
      uvs.push(mirrorU ? u : u, v);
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
