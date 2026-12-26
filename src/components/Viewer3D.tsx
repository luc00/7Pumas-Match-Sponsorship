import {
  ChevronDown,
  ChevronUp,
  Grid2x2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SLOT_DEFINITIONS, SLOT_MAP } from '../data/slots';
import { CLUB_LOGO_URL, renderDecalCanvas } from '../three/kitTextures';
import {
  buildVolumetricPhotoKitGroup,
  createPhotoSponsorPatch,
  getPhotoSlotAspect,
  loadReferenceKitAssets,
  REFERENCE_KIT_URL,
} from '../three/photoKitBuilder';
import {
  CameraPreset,
  LogoColorMode,
  SlotId,
  SlotStatus,
} from '../types/sponsorship';

export interface ActiveSlotVisual {
  status: SlotStatus;
  brandName?: string;
  logoDataUrl?: string;
  colorMode?: LogoColorMode;
  logoScale?: number;
}

interface Viewer3DProps {
  slotVisuals: Record<SlotId, ActiveSlotVisual>;
  selectedSlotId: SlotId | null;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  previewPlayerName?: string;
  previewPlayerNumber?: string;
  onSelectSlot: (slotId: SlotId) => void;
  onPresetChange: (preset: CameraPreset) => void;
}

const CAMERA_PRESETS: Array<{
  id: CameraPreset;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}> = [
  { id: 'full', label: 'Vista Completa', position: [0.22, 0.04, 3.28], target: [0, -0.05, 0] },
  { id: 'front', label: 'Fronte', position: [0, 0.14, 2.52], target: [0, 0.08, 0] },
  { id: 'back', label: 'Retro', position: [0, 0.12, -2.58], target: [0, 0.06, 0] },
  { id: 'left', label: 'Lato SX', position: [1.92, 0.18, 1.62], target: [0, 0.04, 0] },
  { id: 'right', label: 'Lato DX', position: [-1.92, 0.18, 1.62], target: [0, 0.04, 0] },
  { id: 'shorts', label: 'Pantaloncino', position: [0.08, -0.36, 1.72], target: [0, -0.44, 0] },
];

// Reusable scratch math objects (zero GC in render loop)
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function Viewer3D({
  slotVisuals,
  selectedSlotId,
  cameraPreset,
  cameraTrigger,
  onSelectSlot,
  onPresetChange,
}: Viewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [kitLoaded, setKitLoaded] = useState(false);
  const [hoveredSlotId, setHoveredSlotId] = useState<SlotId | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);

  const onSelectSlotRef = useRef(onSelectSlot);
  onSelectSlotRef.current = onSelectSlot;

  const slotVisualsRef = useRef(slotVisuals);
  slotVisualsRef.current = slotVisuals;

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    decalMeshes: Partial<Record<SlotId, THREE.Mesh>>;
    decalArray: THREE.Mesh[];
    maxAnisotropy: number;
    requestRender: () => void;
    transitioning: boolean;
    desiredPos: THREE.Vector3;
    desiredTarget: THREE.Vector3;
    autoRotate: boolean;
    isSoftwareGl: boolean;
  } | null>(null);

  const refreshDecals = async (
    currentVisuals: Record<SlotId, ActiveSlotVisual>,
    hovered: SlotId | null,
    selected: SlotId | null,
    guides: boolean,
  ) => {
    const refs = sceneRefs.current;
    if (!refs || refs.decalArray.length === 0) return;
    const results = await Promise.all(
      SLOT_DEFINITIONS.map(async (def) => {
        const vis = currentVisuals[def.id];
        const canvas = await renderDecalCanvas(
          {
            slotId: def.id,
            label: def.shortLabel,
            sizeCm: def.recommendedSizeCm,
            status: vis.status,
            isHovered: hovered === def.id,
            isSelected: selected === def.id,
            showGuides: guides,
            logoDataUrl: vis.logoDataUrl,
            brandName: vis.brandName,
            colorMode: vis.colorMode,
            logoScale: vis.logoScale,
          },
          getPhotoSlotAspect(def.id),
        );
        return { id: def.id, canvas };
      }),
    );

    if (!sceneRefs.current) return;
    for (const { id, canvas } of results) {
      const mesh = refs.decalMeshes[id];
      if (!mesh) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = refs.maxAnisotropy;
      mat.map?.dispose();
      mat.map = tex;
      mat.needsUpdate = true;
    }
    refs.requestRender();
  };

  // Mount Three.js scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('data-testid', 'viewer3d-canvas');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => setWebglFailed(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09090b');
    scene.fog = new THREE.FogExp2('#09090b', 0.12);

    // Studio environment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Camera framing the full exact kit + plinth
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0.34, 0.04, 2.95);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.05;
    controls.maxDistance = 4.4;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.6;
    controls.update();

    // Balanced studio lighting preserving original photo contrast & white details
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x18181b, 1.45);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(1.8, 2.5, 3.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 10;
      keyLight.shadow.camera.left = -1.5;
      keyLight.shadow.camera.right = 1.5;
      keyLight.shadow.camera.top = 1.5;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const backKeyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    backKeyLight.position.set(-1.4, 2.2, -3.2);
    scene.add(backKeyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-2.4, 1.2, 0.8);
    scene.add(rimLight);

    // Subtle dark stadium plinth pedestal beneath the kit
    const stageGroup = new THREE.Group();
    const plinthMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.72, 0.045, 64),
      new THREE.MeshStandardMaterial({
        color: 0x121216,
        roughness: 0.42,
        metalness: 0.58,
      }),
    );
    plinthMesh.position.y = -0.84;
    plinthMesh.receiveShadow = true;
    stageGroup.add(plinthMesh);

    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.682, 0.0055, 12, 80),
      new THREE.MeshStandardMaterial({
        color: 0x71717a,
        roughness: 0.22,
        metalness: 0.92,
      }),
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = -0.818;
    stageGroup.add(ringMesh);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.0025, 8, 72),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
      }),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.814;
    stageGroup.add(innerRing);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(128, 128, 18, 128, 128, 122);
    sGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
    sGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    sGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 40),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.812;
    stageGroup.add(shadowDisc);
    scene.add(stageGroup);

    const rootKitHolder = new THREE.Group();
    rootKitHolder.position.set(0, 0.04, 0);
    scene.add(rootKitHolder);

    // Render scheduler with software-WebGL afterDraw fence guard
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const refs = sceneRefs.current;
        let keepAnimating = false;

        if (refs && refs.transitioning) {
          const factor = refs.isSoftwareGl ? 1 : 1 - Math.exp(-7.5 * dt);
          camera.position.lerp(refs.desiredPos, factor);
          controls.target.lerp(refs.desiredTarget, factor);
          if (
            camera.position.distanceTo(refs.desiredPos) < 0.01 &&
            controls.target.distanceTo(refs.desiredTarget) < 0.01
          ) {
            camera.position.copy(refs.desiredPos);
            controls.target.copy(refs.desiredTarget);
            refs.transitioning = false;
          } else {
            keepAnimating = true;
          }
        }

        if (refs && refs.autoRotate && !refs.isSoftwareGl) {
          keepAnimating = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || keepAnimating)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      if (sceneRefs.current) sceneRefs.current.transitioning = false;
    });

    const decalMeshes: Partial<Record<SlotId, THREE.Mesh>> = {};
    const decalArray: THREE.Mesh[] = [];

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      decalMeshes,
      decalArray,
      maxAnisotropy,
      requestRender,
      transitioning: false,
      desiredPos: new THREE.Vector3(0.34, 0.04, 2.95),
      desiredTarget: new THREE.Vector3(0, 0, 0),
      autoRotate: false,
      isSoftwareGl,
    };

    // Build exact photo-sculpted 3D kit and surface-conforming sponsor decals
    loadReferenceKitAssets(maxAnisotropy)
      .then((assets) => {
        if (disposed || !sceneRefs.current) return;
        const kitGroup = buildVolumetricPhotoKitGroup(assets);
        rootKitHolder.add(kitGroup);

        for (const def of SLOT_DEFINITIONS) {
          const geo = createPhotoSponsorPatch(assets, def.id);
          const mat = new THREE.MeshStandardMaterial({
            transparent: true,
            opacity: 1,
            roughness: 0.55,
            metalness: 0.04,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            side: THREE.FrontSide,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.userData = { slotId: def.id };
          mesh.renderOrder = 3;
          decalMeshes[def.id] = mesh;
          decalArray.push(mesh);
          rootKitHolder.add(mesh);
        }

        setKitLoaded(true);
        refreshDecals(slotVisualsRef.current, null, null, true);
        requestRender();
      })
      .catch(() => {
        setWebglFailed(true);
      });

    // Raycasting for direct click/hover on the 9 sponsor decal slots
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const getHitSlot = (clientX: number, clientY: number): SlotId | null => {
      if (decalArray.length === 0) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(decalArray, false);
      if (hits.length > 0) {
        return hits[0].object.userData.slotId as SlotId;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      const hit = getHitSlot(e.clientX, e.clientY);
      setHoveredSlotId((prev) => (prev === hit ? prev : hit));
      if (hit) {
        const rect = container.getBoundingClientRect();
        setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setTooltipPos(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };
    const onPointerLeave = () => {
      setHoveredSlotId(null);
      setTooltipPos(null);
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (dist > 6) return;
      const hit = getHitSlot(e.clientX, e.clientY);
      if (hit) onSelectSlotRef.current(hit);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envTarget.dispose();
      shadowTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
      sceneRefs.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render sponsor decals whenever state/hover/selection/guides change
  useEffect(() => {
    if (!kitLoaded) return;
    refreshDecals(slotVisuals, hoveredSlotId, selectedSlotId, showGuides);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kitLoaded, slotVisuals, hoveredSlotId, selectedSlotId, showGuides]);

  // Smooth camera transitions
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const preset =
      CAMERA_PRESETS.find((p) => p.id === cameraPreset) ?? CAMERA_PRESETS[0];
    _targetCamPos.set(...preset.position);
    _targetLook.set(...preset.target);
    refs.desiredPos.copy(_targetCamPos);
    refs.desiredTarget.copy(_targetLook);
    refs.transitioning = true;
    refs.requestRender();
  }, [cameraPreset, cameraTrigger]);

  // Sync auto-rotate
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.autoRotate = autoRotate;
    refs.controls.autoRotate = autoRotate && !refs.isSoftwareGl;
    refs.requestRender();
  }, [autoRotate]);

  const hoveredDef = hoveredSlotId ? SLOT_MAP[hoveredSlotId] : null;
  const hoveredVis = hoveredSlotId ? slotVisuals[hoveredSlotId] : null;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#09090B] select-none"
      data-selected-slot={selectedSlotId ?? ''}
      data-camera-preset={cameraPreset}
    >
      {/* Subtle radial studio spotlight framing the exact kit */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(63,63,70,0.34) 0%, rgba(9,9,11,0.95) 70%)',
        }}
      />

      {!webglFailed ? (
        <div
          ref={mountRef}
          className="relative h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Visualizzatore 3D interattivo del completo ufficiale 7Pumas"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
          <img
            src={REFERENCE_KIT_URL}
            alt="Completo ufficiale 7Pumas"
            referrerPolicy="no-referrer"
            className="max-h-[420px] w-auto rounded-lg border border-zinc-800 bg-white/95 object-contain p-3"
          />
          <p className="mt-4 text-sm text-zinc-400">
            Visualizzazione 2D attiva. Usa la lista slot a destra per
            configurare il tuo spazio sponsor.
          </p>
        </div>
      )}

      {!kitLoaded && !webglFailed && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <span className="text-xs font-medium tracking-wide text-zinc-400">
            Caricamento completo ufficiale 3D...
          </span>
        </div>
      )}

      <div className="pointer-events-none absolute top-4 left-4 z-10 hidden items-center gap-2.5 sm:flex">
        <img
          src={CLUB_LOGO_URL}
          alt=""
          referrerPolicy="no-referrer"
          className="h-7 w-7 rounded object-contain mix-blend-screen opacity-80"
        />
        <span className="text-xs font-medium tracking-wide text-zinc-400">
          Trascina per ruotare a 360° · Scorri per zoom
        </span>
      </div>

      {hoveredDef && hoveredVis && tooltipPos && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[115%] rounded-md border border-zinc-700 bg-[#111114]/95 px-3 py-2 shadow-xl"
          style={{
            left: Math.min(Math.max(tooltipPos.x, 90), 900),
            top: Math.max(tooltipPos.y, 64),
          }}
        >
          <p className="whitespace-nowrap text-xs font-semibold text-white">
            {hoveredDef.shortLabel}
          </p>
          <p className="mt-0.5 whitespace-nowrap text-[11px] text-zinc-400">
            {hoveredVis.status === 'booked'
              ? `Prenotato · ${hoveredVis.brandName}`
              : hoveredVis.status === 'in_cart'
                ? `In carrello · ${hoveredVis.brandName}`
                : `Disponibile · ${hoveredDef.recommendedSizeCm}`}
          </p>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-md border border-b-0 border-zinc-800 bg-[#111114]/95 px-3 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:text-white"
          aria-expanded={dockOpen}
          aria-label={dockOpen ? 'Nascondi controlli camera' : 'Mostra controlli camera'}
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span className="whitespace-nowrap">
            {dockOpen ? 'Nascondi controlli' : 'Mostra controlli'}
          </span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-zinc-800 bg-[#111114]/95 p-1.5 shadow-2xl">
            <div className="flex items-center gap-1" role="group" aria-label="Angolazioni camera">
              {CAMERA_PRESETS.map((preset) => {
                const active = cameraPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onPresetChange(preset.id)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="mx-1 h-5 w-px shrink-0 bg-zinc-800" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              aria-pressed={autoRotate}
              title="Auto-rotazione 360°"
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                autoRotate
                  ? 'border border-sky-500/40 bg-sky-500/20 text-sky-300'
                  : 'border border-transparent text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">Auto-Ruota</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              aria-pressed={showGuides}
              title="Mostra o nascondi griglia slot"
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                showGuides
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Griglia</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoRotate(false);
                onPresetChange('full');
              }}
              aria-label="Ripristina vista iniziale"
              title="Reset camera"
              className="flex shrink-0 items-center rounded-md px-2 py-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
