import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildCozyHouse,
  buildFlyingSantaSleigh,
  createWrappedGift,
  SmokePuff,
  BurstSpark,
} from './Christmas3DDecor';

interface Hero3DLogoProps {
  className?: string;
  sceneIndex?: number;
  rotationProgress?: number;
  isWhiteBg?: boolean;
}

export const Hero3DLogo: React.FC<Hero3DLogoProps> = ({
  className = '',
  sceneIndex = 0,
  rotationProgress = 0,
  isWhiteBg = true,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneIndexRef = useRef(sceneIndex);
  const rotationProgressRef = useRef(rotationProgress);

  useEffect(() => {
    sceneIndexRef.current = sceneIndex;
    rotationProgressRef.current = rotationProgress;
  }, [sceneIndex, rotationProgress]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animationFrameId: number;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 550;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 8.6);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    container.appendChild(renderer.domElement);

    // Real studio softbox reflections for haute-horology metal realism
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // 2. Gallery Studio Lighting (Neutral Softbox + Alabaster Fill + Slate Rim)
    const ambientLight = new THREE.AmbientLight(0xfafaf8, isWhiteBg ? 0.92 : 0.65);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 2.4);
    mainLight.position.set(5, 8, 8);
    scene.add(mainLight);

    // Quiet alabaster side fill
    const softFillLight = new THREE.PointLight(0xedeae4, 1.8, 18);
    softFillLight.position.set(-5.5, 1.5, 4.5);
    scene.add(softFillLight);

    // Cool architectural steel-slate rim light for crisp edge separation
    const rimLight = new THREE.PointLight(0xd2dae4, 1.75, 18);
    rimLight.position.set(5, -2.5, -4);
    scene.add(rimLight);

    // Subtle pearl specular gliding across the brushed titanium bezel
    const mouseLight = new THREE.PointLight(0xf5f4f0, 1.35, 12);
    mouseLight.position.set(0, 0, 4.2);
    scene.add(mouseLight);

    // 3. Central 3D Medallion Emblem Logo Group
    const logoGroup = new THREE.Group();
    scene.add(logoGroup);

    // 3.1 Compact Circular 3D Disc — Satin-Brushed Obsidian
    const discRadius = 1.44;
    const discDepth = 0.22;
    const discGeometry = new THREE.CylinderGeometry(discRadius, discRadius, discDepth, 80);

    const chromeMaterial = new THREE.MeshStandardMaterial({
      color: 0x161514,
      metalness: 0.88,
      roughness: 0.22,
    });
    const discMesh = new THREE.Mesh(discGeometry, chromeMaterial);
    discMesh.rotation.x = Math.PI / 2;
    logoGroup.add(discMesh);

    // 3.2 Outer Chamfered Bezel Ring — Brushed Titanium
    const outerRingGeometry = new THREE.TorusGeometry(discRadius + 0.015, 0.04, 24, 128);
    const titaniumRimMaterial = new THREE.MeshStandardMaterial({
      color: 0xc4c1ba,
      metalness: 0.96,
      roughness: 0.2,
    });
    const outerRing = new THREE.Mesh(outerRingGeometry, titaniumRimMaterial);
    logoGroup.add(outerRing);

    // 3.2.1 Front & Back Fine Chamfer Keylines — Machined Pewter
    const bevelRingGeo = new THREE.TorusGeometry(discRadius - 0.02, 0.012, 16, 128);
    const bevelPewterMat = new THREE.MeshStandardMaterial({
      color: 0x6b6862,
      metalness: 0.94,
      roughness: 0.24,
    });
    const frontBevelRing = new THREE.Mesh(bevelRingGeo, bevelPewterMat);
    frontBevelRing.position.z = discDepth / 2;
    logoGroup.add(frontBevelRing);

    const backBevelRing = new THREE.Mesh(bevelRingGeo, bevelPewterMat);
    backBevelRing.position.z = -discDepth / 2;
    logoGroup.add(backBevelRing);

    // 3.3 Authentic KFC Code Chaser Logo Front & Back Plaques on Circular Disc
    const textureLoader = new THREE.TextureLoader();
    const logoTexture = textureLoader.load('/kfc_codechaser_logo.png', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      renderer.render(scene, camera);
    });

    const planeW = discRadius * 1.6;
    const planeH = planeW * (383 / 503);
    const plaqueGeometry = new THREE.PlaneGeometry(planeW, planeH);
    const plaqueMaterial = new THREE.MeshStandardMaterial({
      map: logoTexture,
      metalness: 0.08,
      roughness: 0.26,
      transparent: true,
      alphaTest: 0.05,
    });
    const frontPlaque = new THREE.Mesh(plaqueGeometry, plaqueMaterial);
    frontPlaque.position.z = discDepth / 2 + 0.012;
    logoGroup.add(frontPlaque);

    const backPlaque = new THREE.Mesh(plaqueGeometry, plaqueMaterial);
    backPlaque.position.z = -discDepth / 2 - 0.012;
    backPlaque.rotateY(Math.PI);
    logoGroup.add(backPlaque);

    // 3.4 Watchmaker Tourbillon Gyroscope Ring 1 (Hairline Satin Titanium)
    const gyroRing1Geo = new THREE.TorusGeometry(1.82, 0.01, 16, 128);
    const gyroMat1 = new THREE.MeshStandardMaterial({
      color: 0x9e9b94,
      metalness: 0.95,
      roughness: 0.22,
      transparent: true,
      opacity: 0.62,
    });
    const gyroRing1 = new THREE.Mesh(gyroRing1Geo, gyroMat1);
    gyroRing1.rotation.x = Math.PI / 4;
    gyroRing1.rotation.y = Math.PI / 6;
    scene.add(gyroRing1);

    // 3.5 Counterbalance Gyroscope Ring 2 (Smoked Graphite)
    const gyroRing2Geo = new THREE.TorusGeometry(2.08, 0.0075, 16, 128);
    const gyroMat2 = new THREE.MeshStandardMaterial({
      color: 0x353330,
      metalness: 0.9,
      roughness: 0.28,
      transparent: true,
      opacity: 0.5,
    });
    const gyroRing2 = new THREE.Mesh(gyroRing2Geo, gyroMat2);
    gyroRing2.rotation.x = -Math.PI / 3;
    gyroRing2.rotation.z = Math.PI / 4;
    scene.add(gyroRing2);

    // 3.5.1 Whisper-soft grounded gallery shadow beneath the medallion
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 64;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const sGrad = sCtx.createRadialGradient(128, 32, 8, 128, 32, 124);
      sGrad.addColorStop(0, 'rgba(20, 18, 16, 0.16)');
      sGrad.addColorStop(0.55, 'rgba(20, 18, 16, 0.06)');
      sGrad.addColorStop(1, 'rgba(20, 18, 16, 0)');
      sCtx.fillStyle = sGrad;
      sCtx.fillRect(0, 0, 256, 64);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.65),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.position.set(0, -2.06, -0.2);
    scene.add(shadowPlane);

    // 3.6 Quiet atmospheric dust motes (silver-stone, non-gold)
    const particleCount = 110;
    const particleGeo = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 16;
      particlePositions[i + 1] = (Math.random() - 0.5) * 11;
      particlePositions[i + 2] = (Math.random() - 0.5) * 9 - 2;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

    const particleMat = new THREE.PointsMaterial({
      color: 0x8e8b84,
      size: 0.022,
      transparent: true,
      opacity: 0.24,
    });
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    scene.add(particlePoints);

    // 3.7 Miniature Santa House & Flying Rudolph/Sleigh perched atop the 3D logo crown
    const christmasStorageKey = 'kfc_christmas_enabled';
    let showSantaHouse = true;
    try {
      const saved = localStorage.getItem(christmasStorageKey);
      showSantaHouse = saved === null ? true : saved === '1';
    } catch {
      showSantaHouse = true;
    }

    const diorama = new THREE.Group();
    const HOUSE_SCALE = 0.255;
    diorama.scale.setScalar(HOUSE_SCALE);
    diorama.rotation.set(0.16, -0.26, 0);
    diorama.visible = showSantaHouse;
    scene.add(diorama);

    const {
      root: houseRoot,
      houseBody,
      windowMats,
      chimneyMouthLocal,
    } = buildCozyHouse();
    diorama.add(houseRoot);

    const santaUnit = buildFlyingSantaSleigh();
    const SANTA_SCALE = 0.9;
    santaUnit.root.scale.setScalar(SANTA_SCALE);
    diorama.add(santaUnit.root);

    const giftVariants = [
      createWrappedGift(0.28, 0.24, 0.28, 0xdc2626, 0xfbbf24),
      createWrappedGift(0.26, 0.22, 0.26, 0x059669, 0xf8fafc),
      createWrappedGift(0.28, 0.22, 0.26, 0xf8fafc, 0xdc2626),
      createWrappedGift(0.26, 0.24, 0.26, 0xeab308, 0x991b1b),
    ];
    giftVariants.forEach((g) => {
      g.visible = false;
      diorama.add(g);
    });

    const SMOKE_COUNT = 12;
    const smokeMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xedeae4,
        roughness: 1.0,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
      SMOKE_COUNT
    );
    diorama.add(smokeMesh);

    const smokePuffs: SmokePuff[] = Array.from({ length: SMOKE_COUNT }, (_, i) => ({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: (i / SMOKE_COUNT) * 2.8,
      maxLife: 2.6,
      baseScale: 0.12,
    }));
    let nextSmokeIdx = 0;

    const SPARK_COUNT = 24;
    const sparkMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfffaf2, transparent: true, opacity: 0.88 }),
      SPARK_COUNT
    );
    diorama.add(sparkMesh);

    const sparks: BurstSpark[] = Array.from({ length: SPARK_COUNT }, () => ({
      x: -50,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 10,
      maxLife: 0.65,
      scale: 0.055,
      rot: 0,
      rotSpeed: 4,
    }));
    let nextSparkIdx = 0;

    const emitSparks = (x: number, y: number, z: number, count: number, burstSpeed: number) => {
      for (let i = 0; i < count; i++) {
        const s = sparks[nextSparkIdx];
        nextSparkIdx = (nextSparkIdx + 1) % SPARK_COUNT;
        const a = Math.random() * Math.PI * 2;
        const sp = burstSpeed * (0.5 + Math.random() * 0.9);
        s.x = x;
        s.y = y;
        s.z = z;
        s.vx = Math.cos(a) * sp;
        s.vy = Math.abs(Math.sin(a)) * sp * 1.15 + burstSpeed * 0.35;
        s.vz = (-0.5 + Math.random()) * sp * 0.6;
        s.life = 0;
        s.maxLife = 0.55 + Math.random() * 0.35;
        s.scale = 0.045 + Math.random() * 0.045;
        s.rot = Math.random() * Math.PI;
        s.rotSpeed = 3 + Math.random() * 5;
      }
    };

    const spawnSmoke = (x: number, y: number, z: number, big = false) => {
      const p = smokePuffs[nextSmokeIdx];
      nextSmokeIdx = (nextSmokeIdx + 1) % SMOKE_COUNT;
      p.x = x + (-0.05 + Math.random() * 0.1);
      p.y = y;
      p.z = z + (-0.05 + Math.random() * 0.1);
      p.vx = 0.12 + Math.random() * 0.16;
      p.vy = big ? 0.85 + Math.random() * 0.35 : 0.45 + Math.random() * 0.25;
      p.vz = -0.06 + Math.random() * 0.12;
      p.life = 0;
      p.maxLife = big ? 1.8 : 2.6;
      p.baseScale = big ? 0.18 : 0.11;
    };

    const onChristmasToggle = (e: Event) => {
      const custom = e as CustomEvent<{ enabled?: boolean }>;
      if (typeof custom.detail?.enabled === 'boolean') {
        showSantaHouse = custom.detail.enabled;
        diorama.visible = showSantaHouse;
      }
    };
    window.addEventListener('kfc-christmas-toggle', onChristmasToggle);

    const _dummy = new THREE.Object3D();
    const _giftStart = new THREE.Vector3();
    const _giftTarget = new THREE.Vector3();
    const CYCLE_DURATION = 4.8;
    const DROP_TIME = 1.65;
    const LAND_TIME = 2.68;
    let cycleCount = 0;
    let lastCycleIdx = -1;
    let giftInFlight = false;
    let giftLandedThisCycle = false;
    let houseBounce = 0;
    let houseBounceVel = 0;
    let windowFlare = 0;
    let smokeTimer = 0;
    let trailTimer = 0;
    let decorElapsed = 0.75;
    let lastFrameMs = performance.now();

    // 4. Mouse & Scene Interactive Coordinates
    let targetRotationX = 0;
    let targetRotationY = 0;
    let targetLightX = 0;
    let targetLightY = 0;
    let currentRotationX = 0;
    let currentRotationY = 0;
    let currentSceneRotY = 0;
    let currentScalePulse = 1.0;
    let currentTiltX = 0;
    let currentSpinSpeed = 0.85;
    let currentBasePosY = -0.34;
    let elapsedTime = 0;

    const onPointerMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;

      targetRotationY = relX * 0.82;
      targetRotationX = -relY * 0.62;
      targetLightX = relX * 7.5;
      targetLightY = -relY * 5.5;
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastFrameMs = performance.now();
      }
    };

    window.addEventListener('mousemove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    // 5. Render Loop with Frame-Rate-Independent Exponential Damping
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const nowMs = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;
      elapsedTime += dt;

      // Exponential smoothing independent of 60Hz / 120Hz / 240Hz refresh rates
      const ptrEase = 1 - Math.exp(-3.8 * dt);
      const sceneEase = 1 - Math.exp(-4.0 * dt);
      const kineticEase = 1 - Math.exp(-5.6 * dt);
      const lightEase = 1 - Math.exp(-5.2 * dt);

      currentRotationX += (targetRotationX - currentRotationX) * ptrEase;
      currentRotationY += (targetRotationY - currentRotationY) * ptrEase;

      mouseLight.position.x += (targetLightX - mouseLight.position.x) * lightEase;
      mouseLight.position.y += (targetLightY - mouseLight.position.y) * lightEase;

      const targetSceneRotY = (sceneIndexRef.current || 0) * 0.95 + (rotationProgressRef.current || 0) * 0.75;
      const rotDelta = targetSceneRotY - currentSceneRotY;
      currentSceneRotY += rotDelta * sceneEase;

      // Balanced gallery positioning so medallion + Santa cottage + soaring Rudolph stay well below the navbar
      const bob = Math.sin(elapsedTime * 1.25) * 0.058;
      const targetAnchorY = sceneIndexRef.current === 0 ? -0.34 : -0.44;
      currentBasePosY += (targetAnchorY - currentBasePosY) * sceneEase;
      const basePosY = currentBasePosY + bob;

      logoGroup.position.set(0, basePosY, 0);
      gyroRing1.position.set(0, basePosY, 0);
      gyroRing2.position.set(0, basePosY, 0);
      shadowPlane.position.y = basePosY - 1.72;
      const shadowScale = 1 - bob * 0.85;
      shadowPlane.scale.set(shadowScale, shadowScale, 1);

      // Continuous kinetic damping (eliminates hard pop when scene rotation settles)
      const motionIntensity = THREE.MathUtils.clamp(Math.abs(rotDelta) * 0.9, 0, 1);
      const targetSpinSpeed = 0.72 + motionIntensity * 1.85;
      const targetTiltX = Math.sin(THREE.MathUtils.clamp(rotDelta, -1.6, 1.6)) * 0.14;
      const targetScalePulse = 1.0 + motionIntensity * 0.024;

      currentSpinSpeed += (targetSpinSpeed - currentSpinSpeed) * kineticEase;
      currentTiltX += (targetTiltX - currentTiltX) * kineticEase;
      currentScalePulse += (targetScalePulse - currentScalePulse) * kineticEase;

      logoGroup.rotation.x = currentRotationX + currentTiltX + Math.sin(elapsedTime * 0.72) * 0.03;
      logoGroup.rotation.y = currentSceneRotY + currentRotationY + Math.cos(elapsedTime * 0.52) * 0.045;
      logoGroup.scale.setScalar(currentScalePulse);

      // Frame-rate-independent watchmaker ring rotation
      gyroRing1.rotation.z += 0.22 * dt * currentSpinSpeed;
      gyroRing1.rotation.x += 0.13 * dt * currentSpinSpeed;

      gyroRing2.rotation.y -= 0.25 * dt * currentSpinSpeed;
      gyroRing2.rotation.z -= 0.16 * dt * currentSpinSpeed;

      // Calm atmospheric dust drift
      particlePoints.rotation.y = elapsedTime * 0.008;

      if (showSantaHouse) {
        diorama.position.set(0, basePosY + 1.40, 0.30);
        diorama.rotation.y = -0.26 + currentRotationY * 0.16;

        decorElapsed += dt;
        const cycleIdx = Math.floor(decorElapsed / CYCLE_DURATION);
        const t = decorElapsed - cycleIdx * CYCLE_DURATION;

        if (cycleIdx !== lastCycleIdx) {
          lastCycleIdx = cycleIdx;
          cycleCount += 1;
          giftInFlight = false;
          giftLandedThisCycle = false;
          giftVariants.forEach((g) => (g.visible = false));
        }

        _giftTarget.set(
          chimneyMouthLocal.x,
          chimneyMouthLocal.y + 0.16,
          chimneyMouthLocal.z
        );

        // Smooth wide swooping pass clearly visible above the cottage chimney (below navbar)
        const flyU = t / CYCLE_DURATION;
        const sx = THREE.MathUtils.lerp(-4.2, 4.3, flyU);
        const sy = 2.02 + Math.sin(flyU * Math.PI) * 0.24 + Math.sin(decorElapsed * 3.8) * 0.05;
        const sz = 0.06 + Math.cos(flyU * Math.PI) * 0.12;
        santaUnit.root.position.set(sx, sy, sz);

        const edgeScale =
          THREE.MathUtils.smoothstep(flyU, 0.0, 0.16) *
          (1 - THREE.MathUtils.smoothstep(flyU, 0.84, 1.0));
        santaUnit.root.scale.setScalar(SANTA_SCALE * Math.max(0.001, edgeScale));
        // Gentle flight pitch matching vertical curve slope
        santaUnit.root.rotation.z = Math.cos(flyU * Math.PI) * 0.11;

        const g = decorElapsed * 10.2;
        santaUnit.rudolph.legs[0].rotation.z = Math.sin(g) * 0.56;
        santaUnit.rudolph.legs[1].rotation.z = Math.sin(g + 0.45) * 0.56;
        santaUnit.rudolph.legs[2].rotation.z = -Math.sin(g + 0.35) * 0.54;
        santaUnit.rudolph.legs[3].rotation.z = -Math.sin(g + 0.78) * 0.54;
        santaUnit.rudolph.headPivot.rotation.z = Math.sin(g * 0.5) * 0.07;

        if (t >= DROP_TIME - 0.3 && t <= DROP_TIME + 0.35) {
          const w = (t - (DROP_TIME - 0.3)) / 0.65;
          santaUnit.throwArm.rotation.z = -Math.sin(w * Math.PI) * 1.45;
        } else {
          santaUnit.throwArm.rotation.z = 0.15 + Math.sin(decorElapsed * 3.5) * 0.14;
        }

        trailTimer += dt;
        if (trailTimer > 0.095 && edgeScale > 0.45) {
          trailTimer = 0;
          emitSparks(sx - 0.78 * edgeScale, sy + 0.1, sz, 1, 0.24);
        }

        const activeGift = giftVariants[cycleCount % giftVariants.length];
        if (t >= DROP_TIME && !giftInFlight) {
          giftInFlight = true;
          // Compute true release position from Santa's animated gloved hand in diorama local space
          diorama.updateMatrixWorld(true);
          _giftStart.set(0, 0.24, 0.02);
          santaUnit.throwArm.localToWorld(_giftStart);
          diorama.worldToLocal(_giftStart);
          activeGift.visible = true;
        }

        if (giftInFlight && t >= DROP_TIME && t < LAND_TIME) {
          const gu = (t - DROP_TIME) / (LAND_TIME - DROP_TIME);
          const gx = THREE.MathUtils.lerp(_giftStart.x, _giftTarget.x, gu);
          const gz = THREE.MathUtils.lerp(_giftStart.z, _giftTarget.z, gu);
          const arc = Math.sin(gu * Math.PI) * 0.48;
          const gy = THREE.MathUtils.lerp(_giftStart.y, _giftTarget.y - 0.06, gu * gu) + arc;
          activeGift.position.set(gx, gy, gz);
          activeGift.rotation.set(gu * Math.PI * 2.2, gu * Math.PI * 1.5, gu * 2.0);
          const flueTuck = gu > 0.86 ? 1 - (gu - 0.86) / 0.14 : 1;
          activeGift.scale.setScalar(Math.max(0.05, flueTuck));
        } else if (t >= LAND_TIME && !giftLandedThisCycle) {
          giftLandedThisCycle = true;
          activeGift.visible = false;
          emitSparks(_giftTarget.x, _giftTarget.y + 0.05, _giftTarget.z, 10, 1.15);
          spawnSmoke(_giftTarget.x, _giftTarget.y + 0.04, _giftTarget.z, true);
          spawnSmoke(_giftTarget.x, _giftTarget.y + 0.12, _giftTarget.z, true);
          houseBounceVel = -1.48;
          windowFlare = 1.0;
        }

        houseBounceVel += (-houseBounce * 92 - houseBounceVel * 11) * dt;
        houseBounce += houseBounceVel * dt;
        houseBody.scale.set(1 - houseBounce * 0.45, 1 + houseBounce, 1 - houseBounce * 0.45);

        windowFlare = Math.max(0, windowFlare - dt * 1.15);
        const glowLevel = 0.92 + Math.sin(decorElapsed * 2.6) * 0.12 + windowFlare * 1.1;
        for (let i = 0; i < windowMats.length; i++) {
          windowMats[i].emissiveIntensity = glowLevel;
        }

        smokeTimer += dt;
        if (smokeTimer > 0.44) {
          smokeTimer = 0;
          spawnSmoke(_giftTarget.x, _giftTarget.y + 0.02, _giftTarget.z, false);
        }

        for (let i = 0; i < SMOKE_COUNT; i++) {
          const p = smokePuffs[i];
          p.life += dt;
          const u = p.life / p.maxLife;
          if (u >= 1) {
            _dummy.position.set(-100, -100, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            p.x += (p.vx + Math.sin(decorElapsed * 1.4 + i) * 0.08) * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            const fade = Math.sin(u * Math.PI);
            _dummy.position.set(p.x, p.y, p.z);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(p.baseScale * (0.65 + u * 1.45) * fade);
          }
          _dummy.updateMatrix();
          smokeMesh.setMatrixAt(i, _dummy.matrix);
        }
        smokeMesh.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < SPARK_COUNT; i++) {
          const s = sparks[i];
          s.life += dt;
          const u = s.life / s.maxLife;
          if (u >= 1) {
            _dummy.position.set(-100, -100, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.z += s.vz * dt;
            s.vy -= 2.1 * dt;
            s.rot += s.rotSpeed * dt;
            const fade = 1 - u * u;
            _dummy.position.set(s.x, s.y, s.z);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(s.scale * fade);
          }
          _dummy.updateMatrix();
          sparkMesh.setMatrixAt(i, _dummy.matrix);
        }
        sparkMesh.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    animate();

    // 6. Resize Handling
    const handleResize = () => {
      if (!container) return;
      const newWidth = container.clientWidth || window.innerWidth;
      const newHeight = container.clientHeight || 550;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('kfc-christmas-toggle', onChristmasToggle);

      // Disposal of geometries and materials (including miniature Santa diorama)
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
            disposedGeos.add(mesh.geometry);
            mesh.geometry.dispose();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              const std = m as THREE.MeshStandardMaterial;
              std.map?.dispose();
              m.dispose();
            }
          });
        }
      });

      particleGeo.dispose();
      particleMat.dispose();
      shadowTex.dispose();
      logoTexture.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full pointer-events-none select-none overflow-hidden ${className}`}
      aria-hidden="true"
    />
  );
};
