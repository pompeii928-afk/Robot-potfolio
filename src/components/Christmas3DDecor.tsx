import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WIRE_VIEWBOX_W, getWireYSvg } from '../utils/christmasWire';

interface TreeBulbMeta {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  baseScale: number;
  color: THREE.Color;
}

interface SparkParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  rotSpeed: number;
  rot: number;
}

/** Quintic smootherstep (C2 continuous: zero velocity & zero acceleration at endpoints) */
function smootherstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWrappedGift(
  w: number,
  h: number,
  d: number,
  boxColor: number,
  ribbonColor: number
): THREE.Group {
  const gift = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.54,
    metalness: 0.05,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.22,
    metalness: 0.78,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  box.position.y = h / 2;
  gift.add(box);

  const ribbonThick = Math.min(w, d) * 0.2;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, ribbonThick), ribbonMat);
  r1.position.y = h / 2;
  gift.add(r1);

  const r2 = new THREE.Mesh(new THREE.BoxGeometry(ribbonThick, h + 0.03, d + 0.03), ribbonMat);
  r2.position.y = h / 2;
  gift.add(r2);

  const bowGeo = new THREE.TorusGeometry(ribbonThick * 0.85, ribbonThick * 0.26, 8, 14);
  const bowL = new THREE.Mesh(bowGeo, ribbonMat);
  bowL.position.set(-ribbonThick * 0.75, h + ribbonThick * 0.55, 0);
  bowL.rotation.z = 0.55;
  gift.add(bowL);

  const bowR = new THREE.Mesh(bowGeo, ribbonMat);
  bowR.position.set(ribbonThick * 0.75, h + ribbonThick * 0.55, 0);
  bowR.rotation.z = -0.55;
  gift.add(bowR);

  return gift;
}

function buildChristmasTree(): {
  root: THREE.Group;
  bulbMesh: THREE.InstancedMesh;
  bulbMeta: TreeBulbMeta[];
  starMesh: THREE.Mesh;
} {
  const root = new THREE.Group();

  const shadowTex = createSoftShadowTexture();
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 2.7),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = -0.02;
  root.add(shadowDisc);

  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.92,
    metalness: 0.0,
  });
  const baseMound = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.18, 22), snowMat);
  baseMound.position.y = 0.09;
  root.add(baseMound);

  const moundCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    snowMat
  );
  moundCap.scale.y = 0.24;
  moundCap.position.y = 0.12;
  root.add(moundCap);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.21, 0.56, 12),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.9, metalness: 0.0 })
  );
  trunk.position.y = 0.42;
  root.add(trunk);

  const tierDefs = [
    { y: 0.96, r: 0.92, h: 0.92, color: 0x134e2a, segs: 10, rot: 0 },
    { y: 1.56, r: 0.74, h: 0.84, color: 0x196336, segs: 10, rot: 0.35 },
    { y: 2.08, r: 0.55, h: 0.76, color: 0x1e7440, segs: 9, rot: 0.72 },
    { y: 2.54, r: 0.36, h: 0.64, color: 0x248249, segs: 8, rot: 1.1 },
  ];

  const baubleColors = [0xdc2626, 0xfbbf24, 0xe2e8f0, 0x10b981, 0xef4444];
  const baubleTransforms: { pos: THREE.Vector3; scale: number; color: number }[] = [];
  const bulbMeta: TreeBulbMeta[] = [];
  const bulbPalette = [0xfffbeb, 0xfde68a, 0xfca5a5, 0x6ee7b7, 0xfef08a];

  tierDefs.forEach((tier, tIdx) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(tier.r, tier.h, tier.segs),
      new THREE.MeshStandardMaterial({
        color: tier.color,
        roughness: 0.82,
        metalness: 0.02,
        flatShading: true,
      })
    );
    cone.position.y = tier.y;
    cone.rotation.y = tier.rot;
    root.add(cone);

    const rimSnow = new THREE.Mesh(
      new THREE.TorusGeometry(tier.r * 0.86, 0.048 - tIdx * 0.005, 8, tier.segs),
      snowMat
    );
    rimSnow.rotation.x = Math.PI / 2;
    rimSnow.rotation.z = tier.rot;
    rimSnow.position.y = tier.y - tier.h * 0.44;
    root.add(rimSnow);

    const baubleCount = Math.max(3, 7 - tIdx);
    for (let i = 0; i < baubleCount; i++) {
      const a = tier.rot + (i / baubleCount) * Math.PI * 2 + 0.25;
      const frac = 0.26 + ((i + tIdx) % 2) * 0.22;
      const localR = tier.r * (1 - frac) + 0.035;
      const y = tier.y - tier.h / 2 + tier.h * frac;
      baubleTransforms.push({
        pos: new THREE.Vector3(Math.cos(a) * localR, y, Math.sin(a) * localR),
        scale: 0.072 - tIdx * 0.007,
        color: baubleColors[(i + tIdx * 2) % baubleColors.length],
      });
    }
  });

  const spiralPoints: THREE.Vector3[] = [];
  const spiralSteps = 44;
  for (let i = 0; i <= spiralSteps; i++) {
    const u = i / spiralSteps;
    const y = 0.68 + u * 1.98;
    const r = THREE.MathUtils.lerp(0.88, 0.19, u) + 0.055;
    const angle = u * Math.PI * 6.5;
    const px = Math.cos(angle) * r;
    const pz = Math.sin(angle) * r;
    spiralPoints.push(new THREE.Vector3(px, y, pz));

    if (i % 2 === 0) {
      bulbMeta.push({
        x: px * 1.03,
        y,
        z: pz * 1.03,
        phase: i * 0.85,
        speed: 1.8 + (i % 5) * 0.35,
        baseScale: 0.04,
        color: new THREE.Color(bulbPalette[i % bulbPalette.length]),
      });
    }
  }
  const garlandCurve = new THREE.CatmullRomCurve3(spiralPoints);
  root.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(garlandCurve, 64, 0.017, 6, false),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 })
    )
  );

  const baubleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.88 }),
    baubleTransforms.length
  );
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  baubleTransforms.forEach((b, idx) => {
    dummy.position.copy(b.pos);
    dummy.scale.setScalar(b.scale);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    baubleMesh.setMatrixAt(idx, dummy.matrix);
    c.setHex(b.color);
    baubleMesh.setColorAt(idx, c);
  });
  baubleMesh.instanceMatrix.needsUpdate = true;
  if (baubleMesh.instanceColor) baubleMesh.instanceColor.needsUpdate = true;
  root.add(baubleMesh);

  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    bulbMeta.length
  );
  bulbMeta.forEach((b, idx) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.scale.setScalar(b.baseScale);
    dummy.updateMatrix();
    bulbMesh.setMatrixAt(idx, dummy.matrix);
    bulbMesh.setColorAt(idx, b.color);
  });
  bulbMesh.instanceMatrix.needsUpdate = true;
  if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
  root.add(bulbMesh);

  const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.25, 0.105, 5), {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  starGeo.center();
  const starMesh = new THREE.Mesh(
    starGeo,
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.62,
      metalness: 0.92,
      roughness: 0.16,
    })
  );
  starMesh.position.y = 2.98;
  root.add(starMesh);

  const gift1 = createWrappedGift(0.32, 0.24, 0.3, 0xb91c1c, 0xfbbf24);
  gift1.position.set(0.46, 0.14, 0.34);
  gift1.rotation.y = 0.4;
  root.add(gift1);

  const gift2 = createWrappedGift(0.26, 0.2, 0.26, 0x0f766e, 0xf8fafc);
  gift2.position.set(-0.44, 0.14, 0.38);
  gift2.rotation.y = -0.5;
  root.add(gift2);

  const gift3 = createWrappedGift(0.24, 0.18, 0.22, 0xf8fafc, 0xdc2626);
  gift3.position.set(-0.1, 0.14, -0.56);
  gift3.rotation.y = 0.2;
  root.add(gift3);

  return { root, bulbMesh, bulbMeta, starMesh };
}

interface TwoBoneArmRig {
  shoulderCap: THREE.Mesh;
  upperMesh: THREE.Mesh;
  elbowCap: THREE.Mesh;
  foreMesh: THREE.Mesh;
  cuffMesh: THREE.Mesh;
  mittenGroup: THREE.Group;
}

interface ArticulatedLegRig {
  hipPivot: THREE.Group;
  kneePivot: THREE.Group;
}

interface VinylSantaRig {
  bodyRoot: THREE.Group;
  torsoTwist: THREE.Group;
  hatPivot: THREE.Group;
  sackPivot: THREE.Group;
  legL: ArticulatedLegRig;
  legR: ArticulatedLegRig;
  armL: TwoBoneArmRig;
  armR: TwoBoneArmRig;
}

function createTwoBoneArm(
  suitMat: THREE.Material,
  furMat: THREE.Material,
  gloveMat: THREE.Material
): TwoBoneArmRig {
  // Unit-length capsules/cylinders scaled to fixed bone lengths L1/L2 (zero rubber stretching!)
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), suitMat);

  const upperGeo = new THREE.CylinderGeometry(0.105, 0.095, 1, 14);
  upperGeo.translate(0, 0.5, 0);
  const upperMesh = new THREE.Mesh(upperGeo, suitMat);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 10), suitMat);

  const foreGeo = new THREE.CylinderGeometry(0.092, 0.082, 1, 14);
  foreGeo.translate(0, 0.5, 0);
  const foreMesh = new THREE.Mesh(foreGeo, suitMat);

  const cuffMesh = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.042, 10, 16), furMat);
  cuffMesh.rotation.x = Math.PI / 2;

  const mittenGroup = new THREE.Group();
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), gloveMat);
  fist.scale.set(1.05, 0.92, 0.98);
  mittenGroup.add(fist);

  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), gloveMat);
  thumb.position.set(0.08, -0.025, 0.05);
  mittenGroup.add(thumb);

  return { shoulderCap, upperMesh, elbowCap, foreMesh, cuffMesh, mittenGroup };
}

/**
 * Builds a clean, charming vinyl-toy / Nendoroid-style 3D Santa figurine
 * with smooth rounded proportions, clean silhouette, two-bone IK arms,
 * and articulated hip/knee legs (zero noisy micro-details).
 */
function buildVinylSanta(): VinylSantaRig {
  const suitRedMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.28,
    clearcoatRoughness: 0.46,
  });
  const sackMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.86,
    metalness: 0.0,
  });
  const furWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.92,
    metalness: 0.0,
  });
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x18181b,
    roughness: 0.3,
    metalness: 0.1,
    clearcoat: 0.65,
    clearcoatRoughness: 0.24,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.94,
    roughness: 0.16,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf4be98,
    roughness: 0.6,
    metalness: 0.0,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.42,
    metalness: 0.02,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.06,
    metalness: 0.08,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const bodyRoot = new THREE.Group();
  const torsoTwist = new THREE.Group();
  bodyRoot.add(torsoTwist);

  // Cute round plush body (clean vinyl-toy pear silhouette)
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 20), suitRedMat);
  belly.scale.set(1.04, 1.08, 0.96);
  belly.position.set(0, -0.34, 0);
  torsoTwist.add(belly);

  // Soft white vertical coat trim
  const centerTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.42, 6, 10), furWhiteMat);
  centerTrim.position.set(0, -0.27, 0.325);
  torsoTwist.add(centerTrim);

  // Fluffy coat hem ring
  const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.075, 12, 24), furWhiteMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.set(0, -0.62, 0);
  torsoTwist.add(hemTrim);

  // Glossy black leather belt + clean rounded gold buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.368, 0.115, 28), leatherMat);
  belt.position.set(0, -0.4, 0);
  torsoTwist.add(belt);

  const buckleOuter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.145, 0.05), goldMat);
  buckleOuter.position.set(0, -0.4, 0.355);
  torsoTwist.add(buckleOuter);

  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.058), leatherMat);
  buckleInner.position.set(0, -0.4, 0.358);
  torsoTwist.add(buckleInner);

  // Compact swinging gift sack on his back
  const sackPivot = new THREE.Group();
  sackPivot.position.set(0, -0.05, -0.28);
  torsoTwist.add(sackPivot);

  const sackBody = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 16), sackMat);
  sackBody.scale.set(0.95, 1.15, 0.85);
  sackBody.position.set(0, -0.2, -0.08);
  sackPivot.add(sackBody);

  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 8, 16), goldMat);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.set(0, 0.02, -0.08);
  sackPivot.add(sackTie);

  // Plush white shoulder collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.072, 12, 22), furWhiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, -0.02, 0);
  torsoTwist.add(collar);

  // Oversized charming Nendoroid-style round head (reads wonderfully at small top-bar size!)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.275, 24, 20), skinMat);
  head.position.set(0, 0.24, 0.02);
  torsoTwist.add(head);

  // Smooth sculpted cloud-like beard
  const beardMain = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), furWhiteMat);
  beardMain.scale.set(1.08, 0.96, 0.9);
  beardMain.position.set(0, 0.08, 0.145);
  torsoTwist.add(beardMain);

  const beardDrop = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), furWhiteMat);
  beardDrop.scale.set(1.0, 1.12, 0.82);
  beardDrop.position.set(0, -0.06, 0.2);
  torsoTwist.add(beardDrop);

  // Clean handlebar mustache puffs
  [-0.085, 0.085].forEach((mx) => {
    const side = mx > 0 ? 1 : -1;
    const must = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.09, 8, 12), furWhiteMat);
    must.rotation.z = side * -1.18;
    must.position.set(mx, 0.18, 0.27);
    torsoTwist.add(must);
  });

  // Big cheerful rosy nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), noseMat);
  nose.position.set(0, 0.235, 0.305);
  torsoTwist.add(nose);

  // Bright glossy eyes with crisp specular catchlights (no noisy glasses wire)
  [-0.095, 0.095].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), eyeMat);
    eye.position.set(ex, 0.295, 0.255);
    torsoTwist.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), glintMat);
    glint.position.set(ex + 0.014, 0.312, 0.29);
    torsoTwist.add(glint);
  });

  // Smooth spring-damped floppy curved Santa hat
  const hatPivot = new THREE.Group();
  hatPivot.position.set(0, 0.4, 0.02);
  torsoTwist.add(hatPivot);

  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.068, 12, 24), furWhiteMat);
  brim.rotation.x = Math.PI / 2;
  hatPivot.add(brim);

  const hatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.06, -0.02),
    new THREE.Vector3(-0.08, 0.26, -0.08),
    new THREE.Vector3(-0.28, 0.35, -0.15),
    new THREE.Vector3(-0.42, 0.22, -0.2),
  ]);
  const hatBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 18), suitRedMat);
  hatBody.position.set(-0.04, 0.19, -0.02);
  hatBody.rotation.z = 0.3;
  hatBody.rotation.x = -0.15;
  hatPivot.add(hatBody);

  const hatTail = new THREE.Mesh(new THREE.TubeGeometry(hatCurve, 18, 0.085, 12, false), suitRedMat);
  hatPivot.add(hatTail);

  const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 14), furWhiteMat);
  pomPom.position.set(-0.43, 0.19, -0.2);
  hatPivot.add(pomPom);

  // Articulated hip → thigh → knee → calf → glossy boot
  const buildLeg = (xOffset: number): ArticulatedLegRig => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, -0.58, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 8, 12), suitRedMat);
    thigh.position.y = -0.14;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.28, 0);
    hipPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), suitRedMat);
    kneePivot.add(kneeCap);

    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.042, 10, 14), furWhiteMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.08;
    kneePivot.add(bootCuff);

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.098, 0.15, 14), leatherMat);
    bootShaft.position.y = -0.15;
    kneePivot.add(bootShaft);

    const bootFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.13, 8, 12), leatherMat);
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.position.set(0, -0.21, 0.068);
    kneePivot.add(bootFoot);

    return { hipPivot, kneePivot };
  };

  const legL = buildLeg(-0.14);
  const legR = buildLeg(0.14);
  torsoTwist.add(legL.hipPivot);
  torsoTwist.add(legR.hipPivot);

  const armL = createTwoBoneArm(suitRedMat, furWhiteMat, leatherMat);
  const armR = createTwoBoneArm(suitRedMat, furWhiteMat, leatherMat);

  return { bodyRoot, torsoTwist, hatPivot, sackPivot, legL, legR, armL, armR };
}

/**
 * Continuous, zero-snap periodic hand-over-hand brachiation target function.
 * `phase` increases smoothly forever.
 * - local ∈ [0, 0.54]: STANCE (hand stays locked cleanly onto exact 3D cable point)
 * - local ∈ [0.54, 1.0]: SWING (C2 smootherstep arc reaching forward to next cable grip)
 */
function sampleBrachiationHand(
  phase: number,
  stridePx: number,
  swingDipPx: number,
  out: { x: number; ySvgDip: number; zSign: number; inStance: boolean; cycleIdx: number }
): void {
  const twoPi = Math.PI * 2;
  const normalized = phase / twoPi;
  const cycleIdx = Math.floor(normalized);
  const local = normalized - cycleIdx;
  const stanceEnd = 0.54;

  if (local < stanceEnd) {
    out.x = cycleIdx * 2 * stridePx;
    out.ySvgDip = 0;
    out.zSign = 0;
    out.inStance = true;
    out.cycleIdx = cycleIdx;
  } else {
    const t = (local - stanceEnd) / (1 - stanceEnd);
    const e = smootherstep(t);
    out.x = (cycleIdx * 2 + e * 2) * stridePx;
    out.ySvgDip = Math.sin(t * Math.PI) * swingDipPx;
    out.zSign = Math.sin(t * Math.PI);
    out.inStance = false;
    out.cycleIdx = cycleIdx;
  }
}

export const Christmas3DDecor: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let vpW = window.innerWidth;
    let vpH = window.innerHeight;

    let isSoftwareGl = false;
    const testCanvas = document.createElement('canvas');
    const glCtx = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
    if (glCtx) {
      const debugInfo = (glCtx as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const rendererStr = String(
          (glCtx as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
        );
        isSoftwareGl = /swiftshader|llvmpipe|software|mesa|virgl/i.test(rendererStr);
      }
    }

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(vpW, vpH);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const FOV_DEG = 40;
    const CAM_Z = 720;
    const camera = new THREE.PerspectiveCamera(FOV_DEG, vpW / Math.max(1, vpH), 10, 2200);
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);

    let halfH = Math.tan(THREE.MathUtils.degToRad(FOV_DEG / 2)) * CAM_Z;
    let halfW = halfH * (vpW / Math.max(1, vpH));
    const pxToWorldX = (px: number) => (px / Math.max(1, vpW) - 0.5) * 2 * halfW;
    const pxToWorldY = (pyFromBottom: number) => (pyFromBottom / Math.max(1, vpH) - 0.5) * 2 * halfH;
    const pxScale = () => (2 * halfH) / Math.max(1, vpH);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.55);
    keyLight.position.set(280, 460, 500);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x2d323e, 0.96);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 1.35);
    rimLight.position.set(-400, 160, -280);
    scene.add(rimLight);

    // 1. Solid 3D Fairy-Light Cord mesh aligned pixel-exact to SVG bulb wire
    const cordMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.45,
      metalness: 0.35,
    });
    let cordMesh: THREE.Mesh | null = null;
    const rebuildCord = () => {
      if (cordMesh) {
        scene.remove(cordMesh);
        cordMesh.geometry.dispose();
        cordMesh = null;
      }
      const pts: THREE.Vector3[] = [];
      const steps = 72;
      for (let i = 0; i <= steps; i++) {
        const px = (i / steps) * vpW;
        const wireYSvg = getWireYSvg((px / Math.max(1, vpW)) * WIRE_VIEWBOX_W, WIRE_VIEWBOX_W);
        pts.push(new THREE.Vector3(pxToWorldX(px), pxToWorldY(vpH - wireYSvg), 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = Math.max(1.2, 1.55 * pxScale());
      cordMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, radius, 8, false), cordMat);
      scene.add(cordMesh);
    };

    // 2. Composite 3D Christmas Tree (bottom-right above toggle button)
    const { root: treeRoot, bulbMesh, bulbMeta, starMesh } = buildChristmasTree();
    scene.add(treeRoot);

    // 3. Charming Vinyl-Toy 3D Santa with Two-Bone Analytic IK Arms
    const santaRig = buildVinylSanta();
    scene.add(santaRig.bodyRoot);
    const addArm = (arm: TwoBoneArmRig) => {
      scene.add(arm.shoulderCap);
      scene.add(arm.upperMesh);
      scene.add(arm.elbowCap);
      scene.add(arm.foreMesh);
      scene.add(arm.cuffMesh);
      scene.add(arm.mittenGroup);
    };
    addArm(santaRig.armL);
    addArm(santaRig.armR);

    // 4. Instanced subtle golden wire-grab sparkles
    const SPARK_COUNT = 22;
    const sparkMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.8 }),
      SPARK_COUNT
    );
    scene.add(sparkMesh);

    const sparks: SparkParticle[] = Array.from({ length: SPARK_COUNT }, () => ({
      x: -1000,
      y: -1000,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 10,
      maxLife: 0.55,
      scale: 2,
      rotSpeed: 3,
      rot: 0,
    }));
    let nextSparkIdx = 0;

    const emitGrabSparks = (wx: number, wy: number, count = 5) => {
      const ps = pxScale();
      for (let i = 0; i < count; i++) {
        const s = sparks[nextSparkIdx];
        nextSparkIdx = (nextSparkIdx + 1) % SPARK_COUNT;
        const a = Math.random() * Math.PI * 2;
        const sp = (18 + Math.random() * 28) * ps;
        s.x = wx;
        s.y = wy;
        s.z = 5;
        s.vx = Math.cos(a) * sp;
        s.vy = Math.sin(a) * sp - 5 * ps;
        s.vz = (-10 + Math.random() * 20) * ps;
        s.life = 0;
        s.maxLife = 0.42 + Math.random() * 0.28;
        s.scale = (1.7 + Math.random() * 1.5) * ps;
        s.rot = Math.random() * Math.PI;
        s.rotSpeed = 3 + Math.random() * 3;
      }
    };

    let isMobile = vpW < 640;
    let santaScaleWorld = 28;
    let stridePx = 54;
    let swingDipPx = 22;
    let hangDepthPx = 36;
    let wrapOffsetCycles = 0;

    const layoutObjects = () => {
      vpW = window.innerWidth;
      vpH = window.innerHeight;
      isMobile = vpW < 640;

      camera.aspect = vpW / Math.max(1, vpH);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
      renderer.setSize(vpW, vpH);

      halfH = Math.tan(THREE.MathUtils.degToRad(FOV_DEG / 2)) * CAM_Z;
      halfW = halfH * (vpW / Math.max(1, vpH));
      const ps = pxScale();

      rebuildCord();

      const treeScalePx = isMobile ? 30 : 41;
      treeRoot.scale.setScalar(treeScalePx * ps);
      treeRoot.position.set(
        pxToWorldX(vpW - (isMobile ? 48 : 66)),
        pxToWorldY(isMobile ? 64 : 68),
        0
      );
      treeRoot.rotation.x = 0.22;

      santaScaleWorld = (isMobile ? 21 : 27) * ps;
      stridePx = isMobile ? 26 : 34;
      swingDipPx = isMobile ? 12 : 16;
      hangDepthPx = isMobile ? 18 : 24;

      santaRig.bodyRoot.scale.setScalar(santaScaleWorld);
      const scaleArm = (arm: TwoBoneArmRig) => {
        arm.shoulderCap.scale.setScalar(santaScaleWorld);
        arm.elbowCap.scale.setScalar(santaScaleWorld);
        arm.cuffMesh.scale.setScalar(santaScaleWorld);
        arm.mittenGroup.scale.setScalar(santaScaleWorld);
      };
      scaleArm(santaRig.armL);
      scaleArm(santaRig.armR);
    };
    layoutObjects();
    window.addEventListener('resize', layoutObjects);

    // Pre-allocated scratch vectors & quaternions (zero GC inside animation loop!)
    const _dummy = new THREE.Object3D();
    const _color = new THREE.Color();
    const _white = new THREE.Color(0xffffff);
    const _up = new THREE.Vector3(0, 1, 0);
    const _quat = new THREE.Quaternion();
    const _shL = new THREE.Vector3();
    const _shR = new THREE.Vector3();
    const _handVec = new THREE.Vector3();
    const _toHand = new THREE.Vector3();
    const _dir = new THREE.Vector3();
    const _pole = new THREE.Vector3();
    const _bendAxis = new THREE.Vector3();
    const _elbow = new THREE.Vector3();
    const _segDir = new THREE.Vector3();

    const handStateR = { x: 0, ySvgDip: 0, zSign: 0, inStance: true, cycleIdx: 0 };
    const handStateL = { x: 0, ySvgDip: 0, zSign: 0, inStance: false, cycleIdx: 0 };
    let lastCycleR = -999;
    let lastCycleL = -999;

    // Smooth spring state for floppy hat & gift sack secondary motion
    let hatAngle = 0.22;
    let hatVel = 0;
    let sackAngle = 0;
    let sackVel = 0;

    /**
     * Analytic 2-Bone IK solver: fixed upper arm (L1) + fixed forearm (L2).
     * Guarantees zero rubber-noodle stretching and silky natural elbow bending!
     */
    const solveTwoBoneArm = (
      arm: TwoBoneArmRig,
      shoulder: THREE.Vector3,
      targetHand: THREE.Vector3,
      poleHintZ: number
    ) => {
      const L1 = 0.66 * santaScaleWorld;
      const L2 = 0.66 * santaScaleWorld;

      _toHand.subVectors(targetHand, shoulder);
      const rawDist = Math.max(0.001, _toHand.length());
      const maxReach = (L1 + L2) * 0.992;
      const minReach = Math.max(0.12 * santaScaleWorld, Math.abs(L1 - L2) + 0.05 * santaScaleWorld);
      const d = Math.max(minReach, Math.min(maxReach, rawDist));

      _dir.copy(_toHand).multiplyScalar(1 / rawDist);

      // Law of cosines for shoulder angle alpha
      const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

      // Pole direction bends elbows gracefully outward & slightly behind the right-facing chest
      _pole.set(-0.48, -0.22, poleHintZ).normalize();
      _bendAxis.copy(_pole).addScaledVector(_dir, -_pole.dot(_dir));
      if (_bendAxis.lengthSq() < 1e-5) _bendAxis.set(0, 0, poleHintZ >= 0 ? 1 : -1);
      _bendAxis.normalize();

      // Exact elbow world position
      _elbow
        .copy(shoulder)
        .addScaledVector(_dir, L1 * cosA)
        .addScaledVector(_bendAxis, L1 * sinA);

      // Final wrist target (clamped cleanly to maxReach so bone never tears)
      _handVec.copy(shoulder).addScaledVector(_dir, d);

      // Place shoulder cap
      arm.shoulderCap.position.copy(shoulder);

      // Orient & place upper arm (fixed length L1)
      _segDir.subVectors(_elbow, shoulder).normalize();
      _quat.setFromUnitVectors(_up, _segDir);
      arm.upperMesh.position.copy(shoulder);
      arm.upperMesh.quaternion.copy(_quat);
      arm.upperMesh.scale.set(santaScaleWorld, L1, santaScaleWorld);

      // Place elbow joint cap
      arm.elbowCap.position.copy(_elbow);

      // Orient & place forearm (fixed length L2)
      _segDir.subVectors(_handVec, _elbow);
      const actualL2 = Math.max(0.01, _segDir.length());
      _segDir.multiplyScalar(1 / actualL2);
      _quat.setFromUnitVectors(_up, _segDir);
      arm.foreMesh.position.copy(_elbow);
      arm.foreMesh.quaternion.copy(_quat);
      arm.foreMesh.scale.set(santaScaleWorld, actualL2, santaScaleWorld);

      // Fluffy fur cuff just behind gripping mitten
      arm.cuffMesh.position.copy(_handVec).addScaledVector(_segDir, -santaScaleWorld * 0.14);
      arm.cuffMesh.quaternion.copy(_quat);

      arm.mittenGroup.position.copy(_handVec);
      arm.mittenGroup.quaternion.copy(_quat);
    };

    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    // Relaxed, natural climbing tempo (~1.03s per grab)
    const OMEGA = 3.05;
    // Start Santa visibly around 22% across viewport right on load
    const baseStartOffsetPx = vpW * 0.22;

    const tick = (now: number) => {
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // 1. Animate 3D Christmas Tree
      treeRoot.rotation.y = elapsed * 0.52;
      starMesh.rotation.y = Math.sin(elapsed * 1.5) * 0.24;
      (starMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.58 + Math.sin(elapsed * 2.6) * 0.18;

      for (let i = 0; i < bulbMeta.length; i++) {
        const meta = bulbMeta[i];
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * meta.speed + meta.phase);
        _dummy.position.set(meta.x, meta.y, meta.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(meta.baseScale * (0.76 + pulse * 0.52));
        _dummy.updateMatrix();
        bulbMesh.setMatrixAt(i, _dummy.matrix);

        _color.copy(meta.color).lerp(_white, pulse * 0.38);
        bulbMesh.setColorAt(i, _color);
      }
      bulbMesh.instanceMatrix.needsUpdate = true;
      if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;

      // 2. Continuous C2 Silky-Smooth Brachiation Phase (ZERO resets, ZERO teleports!)
      const phiR = elapsed * OMEGA;
      const phiL = phiR + Math.PI; // 180° opposite phase

      // Right hand cycles at even strides (0, 2L, 4L...), left hand offset by +1L (L, 3L, 5L...)
      sampleBrachiationHand(phiR, stridePx, swingDipPx, handStateR);
      sampleBrachiationHand(phiL, stridePx, swingDipPx, handStateL);

      const rawRx = handStateR.x;
      const rawLx = handStateL.x - stridePx;

      // Exact center-of-mass sync: at localR=0.27 (mid-stance of R at 0), avgHandX == 0!
      const avgHandX = ((phiR / (Math.PI * 2)) * 2 - 0.54) * stridePx;

      // Compute clean seamless offscreen wrap offset once entire Santa clears the right edge
      const worldLinearX = baseStartOffsetPx + avgHandX - wrapOffsetCycles * (vpW + 260);
      if (worldLinearX > vpW + 130) {
        // Snap wrap cleanly by an exact multiple of 2*stridePx ONLY while 100% offscreen
        const stepJump = Math.ceil((vpW + 260) / (2 * stridePx)) * (2 * stridePx);
        wrapOffsetCycles += stepJump / (vpW + 260);
        lastCycleR = -999;
        lastCycleL = -999;
      }

      const xShift = baseStartOffsetPx - wrapOffsetCycles * (vpW + 260);
      const rPx = rawRx + xShift;
      const lPx = rawLx + xShift;
      const comPx = avgHandX + xShift;

      // Emit subtle sparkles right when a swinging hand lands onto the wire!
      if (handStateR.inStance && handStateR.cycleIdx !== lastCycleR) {
        if (lastCycleR !== -999 && rPx > 0 && rPx < vpW) {
          emitGrabSparks(pxToWorldX(rPx), pxToWorldY(vpH - getWireYSvg(rPx, vpW)), 5);
        }
        lastCycleR = handStateR.cycleIdx;
      }
      if (handStateL.inStance && handStateL.cycleIdx !== lastCycleL) {
        if (lastCycleL !== -999 && lPx > 0 && lPx < vpW) {
          emitGrabSparks(pxToWorldX(lPx), pxToWorldY(vpH - getWireYSvg(lPx, vpW)), 5);
        }
        lastCycleL = handStateL.cycleIdx;
      }

      const ps = pxScale();
      const comWireY = getWireYSvg(comPx, vpW);
      // Smooth double-frequency vertical bob (dips low between reaches, rises gently under each grab)
      const comYWorld = pxToWorldY(
        vpH - comWireY - hangDepthPx - Math.cos(phiR * 2) * (isMobile ? 3.5 : 5)
      );
      const comXWorld = pxToWorldX(comPx);

      // Natural right-facing (+X) 3/4 view with smooth subtle reach twist & gentle forward lean
      const swayZ = -0.11 - Math.sin(phiR) * 0.13;
      const twistY = 0.72 + Math.sin(phiR) * 0.18;
      const pitchX = 0.04 + Math.sin(phiR * 2) * 0.04;

      santaRig.bodyRoot.position.set(comXWorld, comYWorld, 0);
      santaRig.bodyRoot.rotation.set(pitchX, 0, swayZ);
      santaRig.torsoTwist.rotation.y = twistY;
      santaRig.bodyRoot.updateMatrixWorld(true);

      // Soft plush spring-damper inertia for floppy Santa hat & trailing gift sack
      const hatTarget = 0.18 + swayZ * 0.9 + Math.cos(phiR) * 0.12;
      hatVel += ((hatTarget - hatAngle) * 42 - hatVel * 7.2) * dt;
      hatAngle += hatVel * dt;
      santaRig.hatPivot.rotation.z = hatAngle;
      santaRig.hatPivot.rotation.x = -0.08 + Math.sin(phiR * 2) * 0.07;

      const sackTarget = -swayZ * 0.65;
      sackVel += ((sackTarget - sackAngle) * 34 - sackVel * 6.5) * dt;
      sackAngle += sackVel * dt;
      santaRig.sackPivot.rotation.z = sackAngle;

      // Smooth contralateral hip/knee swing matching natural right-facing stride
      santaRig.legL.hipPivot.rotation.x = Math.sin(phiR) * 0.36 - 0.06;
      santaRig.legR.hipPivot.rotation.x = Math.sin(phiL) * 0.36 - 0.06;
      santaRig.legL.hipPivot.rotation.z = 0.06 + Math.cos(phiR) * 0.08;
      santaRig.legR.hipPivot.rotation.z = -0.06 + Math.cos(phiL) * 0.08;
      santaRig.legL.kneePivot.rotation.x = 0.26 + (0.5 + 0.5 * Math.cos(phiR)) * 0.42;
      santaRig.legR.kneePivot.rotation.x = 0.26 + (0.5 + 0.5 * Math.cos(phiL)) * 0.42;

      // Compute exact 3D world shoulder sockets via matrixWorld
      _shL.set(-0.27, -0.03, 0);
      _shR.set(0.27, -0.03, 0);
      santaRig.torsoTwist.localToWorld(_shL);
      santaRig.torsoTwist.localToWorld(_shR);

      // Right hand target (far shoulder when facing right => pole bends outward away from viewer)
      const rWireY = getWireYSvg(rPx, vpW);
      _handVec.set(
        pxToWorldX(rPx),
        pxToWorldY(vpH - rWireY - handStateR.ySvgDip),
        -0.06 * santaScaleWorld - handStateR.zSign * 0.16 * santaScaleWorld
      );
      solveTwoBoneArm(santaRig.armR, _shR, _handVec, -0.75);

      // Left hand target (near shoulder when facing right => pole bends outward toward viewer)
      const lWireY = getWireYSvg(lPx, vpW);
      _handVec.set(
        pxToWorldX(lPx),
        pxToWorldY(vpH - lWireY - handStateL.ySvgDip),
        0.06 * santaScaleWorld + handStateL.zSign * 0.16 * santaScaleWorld
      );
      solveTwoBoneArm(santaRig.armL, _shL, _handVec, 0.75);

      // 3. Update 3D sparkles
      for (let i = 0; i < SPARK_COUNT; i++) {
        const s = sparks[i];
        s.life += dt;
        const p = s.life / s.maxLife;
        if (p >= 1) {
          _dummy.position.set(-1000, -1000, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          s.vy -= 42 * ps * dt;
          s.rot += s.rotSpeed * dt;
          const fade = 1 - p;
          _dummy.position.set(s.x, s.y, s.z);
          _dummy.rotation.set(s.rot, s.rot * 0.7, 0);
          _dummy.scale.setScalar(s.scale * fade);
        }
        _dummy.updateMatrix();
        sparkMesh.setMatrixAt(i, _dummy.matrix);
      }
      sparkMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, 48);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      window.removeEventListener('resize', layoutObjects);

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

      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-[58]"
      aria-hidden="true"
    />
  );
};
