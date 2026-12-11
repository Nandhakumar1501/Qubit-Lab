import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BlochCoords,
  GateOp,
  getGateRotationSpec,
  rotateBlochVector,
} from '../quantum/engine';
import { ResolvedTheme } from '../types/appearance';
import { buildBlochTrajectoryArc, quantumToThree } from './blochMapping';

export interface GateTransition {
  from: BlochCoords;
  to: BlochCoords;
  gate?: GateOp;
  nonce: number;
}

export type CameraPresetId = 'iso' | 'top' | 'front-x' | 'side-y';

export interface CameraRequest {
  preset: CameraPresetId;
  nonce: number;
}

export interface BlochSphere3DProps {
  vector: BlochCoords;
  startBloch: BlochCoords;
  gates: readonly GateOp[];
  selectedStep: number;
  transition: GateTransition | null;
  previewArc?: BlochCoords[];
  previewTarget?: BlochCoords | null;
  previewAxis?: BlochCoords | null;
  reducedMotion: boolean;
  resolvedTheme: ResolvedTheme;
  cameraRequest: CameraRequest;
  onWebGLUnavailable: (reason: string) => void;
}

interface ThemePalette {
  bg: string;
  sphere: string;
  grid: string;
  axisX: string;
  axisY: string;
  axisZ: string;
  vector: string;
  trail: string;
  preview: string;
  text: string;
  panel: string;
  border: string;
}

function readThemePalette(): ThemePalette {
  const cs = getComputedStyle(document.documentElement);
  const get = (v: string, fallback: string) => cs.getPropertyValue(v).trim() || fallback;
  return {
    bg: get('--bg-panel-subtle', '#f3f5f9'),
    sphere: get('--bloch-sphere-stroke', '#8c9bb3'),
    grid: get('--bloch-grid', '#b6c2d4'),
    axisX: get('--bloch-axis-x', '#b91c1c'),
    axisY: get('--bloch-axis-y', '#0f766e'),
    axisZ: get('--bloch-axis-z', '#1749c6'),
    vector: get('--bloch-vector', '#1749c6'),
    trail: get('--bloch-trail', '#5b82e6'),
    preview: get('--accent-secondary', '#0f766e'),
    text: get('--text-primary', '#0f2342'),
    panel: get('--bg-panel', '#ffffff'),
    border: get('--border-subtle', '#cfd6e3'),
  };
}

function createTextSprite(
  label: string,
  color: string,
  bgColor: string,
  borderColor: string,
  dotColor: string
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 34px ui-monospace, Consolas, monospace';
    const metrics = ctx.measureText(label);
    const padX = 22;
    const dotSpace = 18;
    const boxW = Math.min(canvas.width - 10, metrics.width + padX * 2 + dotSpace);
    const boxH = 54;
    const bx = (canvas.width - boxW) / 2;
    const by = (canvas.height - boxH) / 2;

    ctx.fillStyle = bgColor;
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 14);
    ctx.fill();

    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(bx + 18, canvas.height / 2, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 32, canvas.height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.54, 0.202, 1);
  sprite.renderOrder = 12;
  return sprite;
}

const CAMERA_PRESETS: Record<CameraPresetId, THREE.Vector3> = {
  iso: new THREE.Vector3(2.38, 1.48, 2.58),
  top: new THREE.Vector3(0.01, 3.65, 0.45),
  'front-x': new THREE.Vector3(0.02, 0.35, 3.65),
  'side-y': new THREE.Vector3(3.65, 0.35, 0.02),
};

export const BlochSphere3D: React.FC<BlochSphere3DProps> = ({
  vector,
  startBloch,
  gates,
  selectedStep,
  transition,
  previewArc = [],
  previewTarget = null,
  previewAxis = null,
  reducedMotion,
  resolvedTheme,
  cameraRequest,
  onWebGLUnavailable,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    sphereMesh: THREE.Mesh;
    innerGlowSphere: THREE.Mesh;
    equatorTorus: THREE.Mesh;
    gridLines: THREE.LineLoop[];
    axisLineX: THREE.Line;
    axisLineY: THREE.Line;
    axisLineZ: THREE.Line;
    cardinalDots: Array<{ mesh: THREE.Mesh; axis: 'x' | 'y' | 'z' }>;
    hubMesh: THREE.Mesh;
    hubRing: THREE.Mesh;
    shaftMesh: THREE.Mesh;
    collarMesh: THREE.Mesh;
    headMesh: THREE.Mesh;
    tipGlow: THREE.Mesh;
    tipHalo: THREE.Mesh;
    pulseRing: THREE.Mesh;
    trailMesh: THREE.Mesh;
    waypointGroup: THREE.Group;
    previewLine: THREE.Line;
    previewGhost: THREE.Mesh;
    previewAxisLine: THREE.Line;
    labelSprites: Array<{
      sprite: THREE.Sprite;
      text: string;
      pos: [number, number, number];
      axis: 'x' | 'y' | 'z';
    }>;
    requestRender: () => void;
    currentVisualVec: BlochCoords;
    animState: {
      active: boolean;
      startTime: number;
      durationMs: number;
      from: BlochCoords;
      to: BlochCoords;
      axis: BlochCoords;
      angleRad: number;
    };
    pulseState: {
      active: boolean;
      startTime: number;
      durationMs: number;
      target: BlochCoords;
    };
    cameraAnim: {
      active: boolean;
      startTime: number;
      durationMs: number;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
    };
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      onWebGLUnavailable('WebGL initialization failed. Switched to accessible 2D projections.');
      return;
    }

    const palette = readThemePalette();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 360, container.clientHeight || 340);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D Bloch sphere. Drag to orbit, scroll or pinch to zoom.'
    );
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const width = container.clientWidth || 360;
    const height = container.clientHeight || 340;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 20);
    camera.position.copy(CAMERA_PRESETS.iso);

    const hemiLight = new THREE.HemisphereLight('#ffffff', '#64748b', 0.95);
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.35);
    keyLight.position.set(3.5, 4.5, 4.0);
    const rimLight = new THREE.DirectionalLight('#dbeafe', 0.7);
    rimLight.position.set(-4.0, -2.0, -3.5);
    scene.add(hemiLight, keyLight, rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.7;
    controls.maxDistance = 4.8;
    controls.target.set(0, 0, 0);
    controls.update();

    const sphereGeo = new THREE.SphereGeometry(1, 48, 36);
    const sphereMat = new THREE.MeshPhysicalMaterial({
      color: palette.sphere,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      reflectivity: 0.85,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    sphereMesh.renderOrder = 2;
    scene.add(sphereMesh);

    const innerGeo = new THREE.SphereGeometry(0.992, 32, 24);
    const innerMat = new THREE.MeshBasicMaterial({
      color: palette.sphere,
      transparent: true,
      opacity: 0.045,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const innerGlowSphere = new THREE.Mesh(innerGeo, innerMat);
    innerGlowSphere.renderOrder = 1;
    scene.add(innerGlowSphere);

    const eqTorusGeo = new THREE.TorusGeometry(1.001, 0.0065, 10, 96);
    eqTorusGeo.rotateX(Math.PI / 2);
    const eqTorusMat = new THREE.MeshStandardMaterial({
      color: palette.grid,
      roughness: 0.35,
      metalness: 0.25,
      transparent: true,
      opacity: 0.65,
    });
    const equatorTorus = new THREE.Mesh(eqTorusGeo, eqTorusMat);
    scene.add(equatorTorus);

    const makeCircleLoop = (
      pointsFn: (angle: number) => [number, number, number],
      color: string,
      opacity: number
    ) => {
      const pts: THREE.Vector3[] = [];
      const segments = 72;
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const [tx, ty, tz] = pointsFn(a);
        pts.push(new THREE.Vector3(tx, ty, tz));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
      return new THREE.LineLoop(geo, mat);
    };

    const lat45R = Math.SQRT1_2;
    const gridLines: THREE.LineLoop[] = [
      makeCircleLoop(
        (a) => quantumToThree({ x: Math.cos(a), y: 0, z: Math.sin(a) }),
        palette.grid,
        0.48
      ),
      makeCircleLoop(
        (a) => quantumToThree({ x: 0, y: Math.cos(a), z: Math.sin(a) }),
        palette.grid,
        0.48
      ),
      makeCircleLoop(
        (a) => quantumToThree({ x: lat45R * Math.cos(a), y: lat45R * Math.sin(a), z: lat45R }),
        palette.grid,
        0.24
      ),
      makeCircleLoop(
        (a) => quantumToThree({ x: lat45R * Math.cos(a), y: lat45R * Math.sin(a), z: -lat45R }),
        palette.grid,
        0.24
      ),
    ];
    gridLines.forEach((l) => scene.add(l));

    const makeAxisLine = (a: BlochCoords, b: BlochCoords, color: string) => {
      const [ax, ay, az] = quantumToThree(a);
      const [bx, by, bz] = quantumToThree(b);
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ax, ay, az),
        new THREE.Vector3(bx, by, bz),
      ]);
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
      return new THREE.Line(geo, mat);
    };

    const axisLineX = makeAxisLine({ x: -1.12, y: 0, z: 0 }, { x: 1.12, y: 0, z: 0 }, palette.axisX);
    const axisLineY = makeAxisLine({ x: 0, y: -1.12, z: 0 }, { x: 0, y: 1.12, z: 0 }, palette.axisY);
    const axisLineZ = makeAxisLine({ x: 0, y: 0, z: -1.12 }, { x: 0, y: 0, z: 1.12 }, palette.axisZ);
    scene.add(axisLineX, axisLineY, axisLineZ);

    const cardinalDefs: Array<{ q: BlochCoords; axis: 'x' | 'y' | 'z'; color: string }> = [
      { q: { x: 1, y: 0, z: 0 }, axis: 'x', color: palette.axisX },
      { q: { x: -1, y: 0, z: 0 }, axis: 'x', color: palette.axisX },
      { q: { x: 0, y: 1, z: 0 }, axis: 'y', color: palette.axisY },
      { q: { x: 0, y: -1, z: 0 }, axis: 'y', color: palette.axisY },
      { q: { x: 0, y: 0, z: 1 }, axis: 'z', color: palette.axisZ },
      { q: { x: 0, y: 0, z: -1 }, axis: 'z', color: palette.axisZ },
    ];
    const cardinalGeo = new THREE.SphereGeometry(0.025, 14, 14);
    const cardinalDots = cardinalDefs.map((d) => {
      const mat = new THREE.MeshStandardMaterial({
        color: d.color,
        roughness: 0.35,
        metalness: 0.2,
      });
      const mesh = new THREE.Mesh(cardinalGeo, mat);
      const [tx, ty, tz] = quantumToThree(d.q);
      mesh.position.set(tx, ty, tz);
      scene.add(mesh);
      return { mesh, axis: d.axis };
    });

    const hubMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 20, 20),
      new THREE.MeshStandardMaterial({ color: palette.sphere, roughness: 0.25, metalness: 0.45 })
    );
    const hubRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.008, 10, 32),
      new THREE.MeshStandardMaterial({ color: palette.grid, roughness: 0.3, metalness: 0.5 })
    );
    hubRing.rotation.x = Math.PI / 2;
    scene.add(hubMesh, hubRing);

    const vectorMat = new THREE.MeshStandardMaterial({
      color: palette.vector,
      roughness: 0.22,
      metalness: 0.22,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.021, 0.026, 1, 18);
    shaftGeo.translate(0, 0.5, 0);
    const shaftMesh = new THREE.Mesh(shaftGeo, vectorMat);

    const collarGeo = new THREE.CylinderGeometry(0.04, 0.03, 0.032, 18);
    const collarMesh = new THREE.Mesh(collarGeo, vectorMat);

    const headGeo = new THREE.ConeGeometry(0.068, 0.175, 22);
    headGeo.translate(0, -0.0875, 0);
    const headMesh = new THREE.Mesh(headGeo, vectorMat);

    const tipGeo = new THREE.SphereGeometry(0.042, 18, 18);
    const tipGlow = new THREE.Mesh(tipGeo, vectorMat);

    const haloGeo = new THREE.RingGeometry(0.056, 0.078, 32);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: palette.vector,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const tipHalo = new THREE.Mesh(haloGeo, haloMat);

    // Transient completion pulse ring (hidden when idle)
    const pulseGeo = new THREE.RingGeometry(0.06, 0.095, 36);
    pulseGeo.rotateX(-Math.PI / 2);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: palette.vector,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
    pulseRing.visible = false;

    scene.add(shaftMesh, collarMesh, headMesh, tipGlow, tipHalo, pulseRing);

    const trailMat = new THREE.MeshStandardMaterial({
      color: palette.trail,
      roughness: 0.3,
      metalness: 0.15,
      transparent: true,
      opacity: 0.9,
    });
    const trailMesh = new THREE.Mesh(new THREE.BufferGeometry(), trailMat);
    const waypointGroup = new THREE.Group();
    scene.add(trailMesh, waypointGroup);

    // Interactive Gate Hover/Focus Preview visuals
    const previewLineMat = new THREE.LineDashedMaterial({
      color: palette.preview,
      dashSize: 0.08,
      gapSize: 0.05,
      transparent: true,
      opacity: 0.92,
    });
    const previewLine = new THREE.Line(new THREE.BufferGeometry(), previewLineMat);
    previewLine.visible = false;

    const previewGhost = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 16, 16),
      new THREE.MeshBasicMaterial({
        color: palette.preview,
        transparent: true,
        opacity: 0.78,
      })
    );
    previewGhost.visible = false;

    const previewAxisMat = new THREE.LineDashedMaterial({
      color: palette.preview,
      dashSize: 0.06,
      gapSize: 0.06,
      transparent: true,
      opacity: 0.65,
    });
    const previewAxisLine = new THREE.Line(new THREE.BufferGeometry(), previewAxisMat);
    previewAxisLine.visible = false;

    scene.add(previewLine, previewGhost, previewAxisLine);

    const labelDefs: Array<{ text: string; q: BlochCoords; axis: 'x' | 'y' | 'z' }> = [
      { text: 'z |0⟩', q: { x: 0, y: 0, z: 1.2 }, axis: 'z' },
      { text: '−z |1⟩', q: { x: 0, y: 0, z: -1.2 }, axis: 'z' },
      { text: 'x |+⟩', q: { x: 1.24, y: 0, z: 0 }, axis: 'x' },
      { text: '−x |−⟩', q: { x: -1.24, y: 0, z: 0 }, axis: 'x' },
      { text: 'y |+i⟩', q: { x: 0, y: 1.24, z: 0 }, axis: 'y' },
      { text: '−y |−i⟩', q: { x: 0, y: -1.24, z: 0 }, axis: 'y' },
    ];

    const axisColorMap = { x: palette.axisX, y: palette.axisY, z: palette.axisZ };
    const labelSprites = labelDefs.map((def) => {
      const pos = quantumToThree(def.q);
      const sprite = createTextSprite(
        def.text,
        palette.text,
        palette.panel,
        palette.border,
        axisColorMap[def.axis]
      );
      sprite.position.set(pos[0], pos[1], pos[2]);
      scene.add(sprite);
      return { sprite, text: def.text, pos, axis: def.axis };
    });

    const orientArrow = (q: BlochCoords) => {
      const [tx, ty, tz] = quantumToThree(q);
      const dir = new THREE.Vector3(tx, ty, tz);
      const len = dir.length();
      if (len < 1e-6) return;
      dir.normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

      const shaftLen = Math.max(0.05, len - 0.165);
      shaftMesh.quaternion.copy(quat);
      shaftMesh.scale.set(1, shaftLen, 1);

      collarMesh.position.copy(dir.clone().multiplyScalar(Math.max(0.05, len - 0.175)));
      collarMesh.quaternion.copy(quat);

      headMesh.position.copy(dir.clone().multiplyScalar(len));
      headMesh.quaternion.copy(quat);

      tipGlow.position.copy(dir.clone().multiplyScalar(len));

      tipHalo.position.copy(dir.clone().multiplyScalar(len + 0.005));
      tipHalo.quaternion.copy(quat);
    };

    orientArrow(vector);

    let rafId = 0;
    let disposed = false;

    const renderLoop = (now: number) => {
      if (disposed) return;
      rafId = 0;

      const s = sceneRef.current;
      if (!s) return;

      let needsNextFrame = false;

      if (s.animState.active) {
        const elapsed = now - s.animState.startTime;
        const rawT = Math.min(1, elapsed / s.animState.durationMs);
        const eased = 1 - Math.pow(1 - rawT, 3);
        const interp = rotateBlochVector(
          s.animState.from,
          s.animState.axis,
          s.animState.angleRad * eased
        );
        s.currentVisualVec = interp;
        orientArrow(interp);

        if (rawT >= 1) {
          s.animState.active = false;
          s.currentVisualVec = s.animState.to;
          orientArrow(s.animState.to);
          // Trigger completion pulse at landed tip
          s.pulseState = {
            active: true,
            startTime: now,
            durationMs: 460,
            target: s.animState.to,
          };
          needsNextFrame = true;
        } else {
          needsNextFrame = true;
        }
      }

      if (s.pulseState.active) {
        const pElapsed = now - s.pulseState.startTime;
        const pt = Math.min(1, pElapsed / s.pulseState.durationMs);
        const [px, py, pz] = quantumToThree(s.pulseState.target);
        const dir = new THREE.Vector3(px, py, pz).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        s.pulseRing.visible = true;
        s.pulseRing.position.copy(dir.clone().multiplyScalar(1.007));
        s.pulseRing.quaternion.copy(quat);
        const scale = 1 + pt * 1.9;
        s.pulseRing.scale.set(scale, 1, scale);
        (s.pulseRing.material as THREE.MeshBasicMaterial).opacity = (1 - pt) * 0.72;

        if (pt >= 1) {
          s.pulseState.active = false;
          s.pulseRing.visible = false;
        } else {
          needsNextFrame = true;
        }
      }

      if (s.cameraAnim.active) {
        const cElapsed = now - s.cameraAnim.startTime;
        const ct = Math.min(1, cElapsed / s.cameraAnim.durationMs);
        const ce = 1 - Math.pow(1 - ct, 3);
        // Spherical slerp around origin so camera stays smoothly orbited
        const fromLen = s.cameraAnim.fromPos.length();
        const toLen = s.cameraAnim.toPos.length();
        const fromDir = s.cameraAnim.fromPos.clone().normalize();
        const toDir = s.cameraAnim.toPos.clone().normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(fromDir, toDir);
        const interpQuat = new THREE.Quaternion().slerpQuaternions(
          new THREE.Quaternion(),
          q,
          ce
        );
        const interpDir = fromDir.applyQuaternion(interpQuat);
        const interpLen = fromLen + (toLen - fromLen) * ce;
        camera.position.copy(interpDir.multiplyScalar(interpLen));
        controls.update();

        if (ct >= 1) {
          s.cameraAnim.active = false;
          camera.position.copy(s.cameraAnim.toPos);
          controls.update();
        } else {
          needsNextFrame = true;
        }
      }

      if (controls.enableDamping) {
        const moved = controls.update();
        if (moved) needsNextFrame = true;
      }

      renderer.render(scene, camera);

      if (needsNextFrame) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (!rafId) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onWebGLUnavailable('WebGL graphics context was lost. Switched to 2D projections.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    sceneRef.current = {
      renderer,
      scene,
      camera,
      controls,
      sphereMesh,
      innerGlowSphere,
      equatorTorus,
      gridLines,
      axisLineX,
      axisLineY,
      axisLineZ,
      cardinalDots,
      hubMesh,
      hubRing,
      shaftMesh,
      collarMesh,
      headMesh,
      tipGlow,
      tipHalo,
      pulseRing,
      trailMesh,
      waypointGroup,
      previewLine,
      previewGhost,
      previewAxisLine,
      labelSprites,
      requestRender,
      currentVisualVec: vector,
      animState: {
        active: false,
        startTime: 0,
        durationMs: 360,
        from: vector,
        to: vector,
        axis: { x: 0, y: 0, z: 1 },
        angleRad: 0,
      },
      pulseState: {
        active: false,
        startTime: 0,
        durationMs: 460,
        target: vector,
      },
      cameraAnim: {
        active: false,
        startTime: 0,
        durationMs: 360,
        fromPos: CAMERA_PRESETS.iso.clone(),
        toPos: CAMERA_PRESETS.iso.clone(),
      },
    };

    requestRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineLoop) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Update vector + accurate gate rotation transition
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;

    const snapTo = (target: BlochCoords) => {
      s.animState.active = false;
      s.pulseState.active = false;
      s.pulseRing.visible = false;
      s.currentVisualVec = target;
      const [tx, ty, tz] = quantumToThree(target);
      const dir = new THREE.Vector3(tx, ty, tz);
      const len = dir.length();
      if (len >= 1e-6) {
        dir.normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        s.shaftMesh.quaternion.copy(quat);
        s.shaftMesh.scale.set(1, Math.max(0.05, len - 0.165), 1);
        s.collarMesh.position.copy(dir.clone().multiplyScalar(Math.max(0.05, len - 0.175)));
        s.collarMesh.quaternion.copy(quat);
        s.headMesh.position.copy(dir.clone().multiplyScalar(len));
        s.headMesh.quaternion.copy(quat);
        s.tipGlow.position.copy(dir.clone().multiplyScalar(len));
        s.tipHalo.position.copy(dir.clone().multiplyScalar(len + 0.005));
        s.tipHalo.quaternion.copy(quat);
      }
      s.requestRender();
    };

    if (!reducedMotion && transition && transition.gate) {
      const spec = getGateRotationSpec(transition.gate);
      if (Math.abs(spec.angleRad) > 1e-5) {
        s.animState = {
          active: true,
          startTime: performance.now(),
          durationMs: 360,
          from: transition.from,
          to: transition.to,
          axis: spec.axis,
          angleRad: spec.angleRad,
        };
        s.requestRender();
        return;
      }
    }

    snapTo(vector);
  }, [vector, transition, reducedMotion]);

  // Update 3D surface tube trajectory arc
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;

    const arc = buildBlochTrajectoryArc(startBloch, gates, selectedStep, 20);
    s.trailMesh.geometry.dispose();

    while (s.waypointGroup.children.length > 0) {
      const child = s.waypointGroup.children[0];
      s.waypointGroup.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    }

    if (arc.length >= 2) {
      const pts = arc.map((p) => {
        const [tx, ty, tz] = quantumToThree(p);
        return new THREE.Vector3(tx, ty, tz).multiplyScalar(1.004);
      });
      const curvePath = new THREE.CurvePath<THREE.Vector3>();
      let addedSegments = 0;
      for (let i = 1; i < pts.length; i++) {
        if (pts[i - 1].distanceToSquared(pts[i]) > 1e-8) {
          curvePath.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
          addedSegments++;
        }
      }
      if (addedSegments > 0) {
        s.trailMesh.geometry = new THREE.TubeGeometry(
          curvePath,
          Math.min(240, addedSegments * 2),
          0.011,
          8,
          false
        );

        const palette = readThemePalette();
        const wpGeo = new THREE.SphereGeometry(0.022, 10, 10);
        const wpMat = new THREE.MeshStandardMaterial({
          color: palette.trail,
          roughness: 0.25,
          metalness: 0.2,
        });
        const startMesh = new THREE.Mesh(wpGeo, wpMat);
        startMesh.position.copy(pts[0]);
        s.waypointGroup.add(startMesh);
      } else {
        s.trailMesh.geometry = new THREE.BufferGeometry();
      }
    } else {
      s.trailMesh.geometry = new THREE.BufferGeometry();
    }

    s.requestRender();
  }, [startBloch, gates, selectedStep]);

  // Update interactive gate hover/focus preview
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;

    if (previewArc.length >= 2 && previewTarget) {
      const pts = previewArc.map((p) => {
        const [tx, ty, tz] = quantumToThree(p);
        return new THREE.Vector3(tx, ty, tz).multiplyScalar(1.012);
      });
      s.previewLine.geometry.dispose();
      s.previewLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
      s.previewLine.computeLineDistances();
      s.previewLine.visible = true;

      const [gx, gy, gz] = quantumToThree(previewTarget);
      s.previewGhost.position.set(gx, gy, gz).multiplyScalar(1.008);
      s.previewGhost.visible = true;
    } else {
      s.previewLine.visible = false;
      s.previewGhost.visible = false;
    }

    if (previewAxis) {
      const [ax, ay, az] = quantumToThree(previewAxis);
      const axisVec = new THREE.Vector3(ax, ay, az).normalize();
      s.previewAxisLine.geometry.dispose();
      s.previewAxisLine.geometry = new THREE.BufferGeometry().setFromPoints([
        axisVec.clone().multiplyScalar(-1.14),
        axisVec.clone().multiplyScalar(1.14),
      ]);
      s.previewAxisLine.computeLineDistances();
      s.previewAxisLine.visible = true;
    } else {
      s.previewAxisLine.visible = false;
    }

    s.requestRender();
  }, [previewArc, previewTarget, previewAxis]);

  // Sync theme palette and reduced motion settings
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    const palette = readThemePalette();

    (s.sphereMesh.material as THREE.MeshPhysicalMaterial).color.set(palette.sphere);
    (s.innerGlowSphere.material as THREE.MeshBasicMaterial).color.set(palette.sphere);
    (s.equatorTorus.material as THREE.MeshStandardMaterial).color.set(palette.grid);
    s.gridLines.forEach((l) => (l.material as THREE.LineBasicMaterial).color.set(palette.grid));
    (s.axisLineX.material as THREE.LineBasicMaterial).color.set(palette.axisX);
    (s.axisLineY.material as THREE.LineBasicMaterial).color.set(palette.axisY);
    (s.axisLineZ.material as THREE.LineBasicMaterial).color.set(palette.axisZ);

    const axisColorMap = { x: palette.axisX, y: palette.axisY, z: palette.axisZ };
    s.cardinalDots.forEach((d) =>
      (d.mesh.material as THREE.MeshStandardMaterial).color.set(axisColorMap[d.axis])
    );

    (s.hubMesh.material as THREE.MeshStandardMaterial).color.set(palette.sphere);
    (s.hubRing.material as THREE.MeshStandardMaterial).color.set(palette.grid);
    (s.shaftMesh.material as THREE.MeshStandardMaterial).color.set(palette.vector);
    (s.tipHalo.material as THREE.MeshBasicMaterial).color.set(palette.vector);
    (s.pulseRing.material as THREE.MeshBasicMaterial).color.set(palette.vector);
    (s.trailMesh.material as THREE.MeshStandardMaterial).color.set(palette.trail);
    (s.previewLine.material as THREE.LineDashedMaterial).color.set(palette.preview);
    (s.previewGhost.material as THREE.MeshBasicMaterial).color.set(palette.preview);
    (s.previewAxisLine.material as THREE.LineDashedMaterial).color.set(palette.preview);

    s.labelSprites.forEach((entry) => {
      s.scene.remove(entry.sprite);
      entry.sprite.material.map?.dispose();
      entry.sprite.material.dispose();
      const next = createTextSprite(
        entry.text,
        palette.text,
        palette.panel,
        palette.border,
        axisColorMap[entry.axis]
      );
      next.position.set(entry.pos[0], entry.pos[1], entry.pos[2]);
      s.scene.add(next);
      entry.sprite = next;
    });

    s.controls.enableDamping = !reducedMotion;
    s.requestRender();
  }, [resolvedTheme, reducedMotion]);

  // Smooth camera preset / reset glide without changing quantum state
  useEffect(() => {
    if (cameraRequest.nonce === 0) return;
    const s = sceneRef.current;
    if (!s) return;
    const targetPos = CAMERA_PRESETS[cameraRequest.preset];
    s.controls.target.set(0, 0, 0);

    if (reducedMotion) {
      s.cameraAnim.active = false;
      s.camera.position.copy(targetPos);
      s.controls.update();
      s.requestRender();
      return;
    }

    s.cameraAnim = {
      active: true,
      startTime: performance.now(),
      durationMs: 360,
      fromPos: s.camera.position.clone(),
      toPos: targetPos.clone(),
    };
    s.requestRender();
  }, [cameraRequest, reducedMotion]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '340px', maxHeight: '46vh', minHeight: '240px' }}
    />
  );
};

export default BlochSphere3D;
