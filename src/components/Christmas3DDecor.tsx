import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface SmokePuff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

export interface BurstSpark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  rot: number;
  rotSpeed: number;
}

interface ReindeerRig {
  group: THREE.Group;
  legs: THREE.Group[];
  headPivot: THREE.Group;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWrappedGift(
  w: number,
  h: number,
  d: number,
  boxColor: number,
  ribbonColor: number
): THREE.Group {
  const gift = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.48,
    metalness: 0.08,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.22,
    metalness: 0.8,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  gift.add(box);

  const rt = Math.min(w, d) * 0.22;
  gift.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.025, h + 0.025, rt), ribbonMat));
  gift.add(new THREE.Mesh(new THREE.BoxGeometry(rt, h + 0.025, d + 0.025), ribbonMat));

  const bowGeo = new THREE.TorusGeometry(rt * 0.8, rt * 0.25, 8, 12);
  const bowL = new THREE.Mesh(bowGeo, ribbonMat);
  bowL.position.set(-rt * 0.72, h / 2 + rt * 0.42, 0);
  bowL.rotation.z = 0.52;
  gift.add(bowL);

  const bowR = new THREE.Mesh(bowGeo, ribbonMat);
  bowR.position.set(rt * 0.72, h / 2 + rt * 0.42, 0);
  bowR.rotation.z = -0.52;
  gift.add(bowR);

  return gift;
}

function buildMiniPine(scale = 1): THREE.Group {
  const pine = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.94, metalness: 0 });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.085, 0.26, 8),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.9, metalness: 0 })
  );
  trunk.position.y = 0.13;
  pine.add(trunk);

  [
    { y: 0.4, r: 0.34, h: 0.42, c: 0x165b33 },
    { y: 0.68, r: 0.25, h: 0.36, c: 0x1f7543 },
  ].forEach((t) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(t.r, t.h, 8),
      new THREE.MeshStandardMaterial({ color: t.c, roughness: 0.85, flatShading: true })
    );
    cone.position.y = t.y;
    pine.add(cone);

    const snow = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.82, 0.025, 6, 8), snowMat);
    snow.rotation.x = Math.PI / 2;
    snow.position.y = t.y - t.h * 0.42;
    pine.add(snow);
  });

  pine.scale.setScalar(scale);
  return pine;
}

export function buildCozyHouse(): {
  root: THREE.Group;
  houseBody: THREE.Group;
  windowMats: THREE.MeshStandardMaterial[];
  chimneyMouthLocal: THREE.Vector3;
} {
  const root = new THREE.Group();

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.0),
    new THREE.MeshBasicMaterial({
      map: createSoftShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = -0.02;
  root.add(shadowDisc);

  // Soft snowy yard mound
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.94,
    metalness: 0.0,
  });
  const hillBase = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.62, 0.16, 24), snowMat);
  hillBase.position.y = 0.08;
  root.add(hillBase);

  const hillCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
    snowMat
  );
  hillCap.scale.set(1.0, 0.18, 0.92);
  hillCap.position.y = 0.11;
  root.add(hillCap);

  // Main cottage bounce pivot (subtle joyous squash when a gift lands in the chimney!)
  const houseBody = new THREE.Group();
  houseBody.position.y = 0.16;
  root.add(houseBody);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xf3eadb,
    roughness: 0.86,
    metalness: 0.0,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.82,
    metalness: 0.0,
  });
  const roofRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.65,
    metalness: 0.06,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    roughness: 0.88,
    metalness: 0.0,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x71717a,
    roughness: 0.82,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.2,
  });

  // Cottage walls
  const w = 1.56;
  const h = 0.92;
  const d = 1.24;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  walls.position.y = h / 2;
  houseBody.add(walls);

  // Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), stoneMat);
  plinth.position.y = 0.07;
  houseBody.add(plinth);

  // Corner timber beams
  [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, h + 0.02, 0.09), timberMat);
    post.position.set(cx, h / 2, cz);
    houseBody.add(post);
  });

  // Gable roof slopes built as beveled triangular prism
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w * 0.63, 0);
  gableShape.lineTo(0, 0.82);
  gableShape.lineTo(w * 0.63, 0);
  gableShape.closePath();

  const gableFill = new THREE.Mesh(
    new THREE.ExtrudeGeometry(gableShape, { depth: d, bevelEnabled: false }),
    wallMat
  );
  gableFill.scale.set(0.8, 0.92, 1.0);
  gableFill.position.set(0, h, -d / 2);
  houseBody.add(gableFill);

  // Thick pitched roof slabs
  const slopeLen = 1.24;
  const roofThick = 0.11;
  const roofAngle = 0.72;
  [-1, 1].forEach((side) => {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, roofThick, d + 0.3),
      roofRedMat
    );
    slab.position.set(side * 0.45, h + 0.37, 0);
    slab.rotation.z = -side * roofAngle;
    houseBody.add(slab);

    // Thick cozy snow blanket resting on each roof slope
    const snowSlab = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen * 1.02, 0.095, d + 0.34),
      snowMat
    );
    snowSlab.position.set(side * 0.47, h + 0.445, 0);
    snowSlab.rotation.z = -side * roofAngle;
    houseBody.add(snowSlab);
  });

  // Snow ridge beam capping peak
  const ridgeSnow = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, d + 0.22, 8, 12), snowMat);
  ridgeSnow.rotation.x = Math.PI / 2;
  ridgeSnow.position.set(0, h + 0.77, 0);
  houseBody.add(ridgeSnow);

  // Prominent Brick Chimney on right roof slope with hollow dark flue opening
  const chimneyX = 0.48;
  const chimneyY = h + 0.56;
  const chimneyZ = -0.1;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.78, 0.38), brickMat);
  chimney.position.set(chimneyX, chimneyY, chimneyZ);
  houseBody.add(chimney);

  const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.46), stoneMat);
  chimneyRim.position.set(chimneyX, chimneyY + 0.4, chimneyZ);
  houseBody.add(chimneyRim);

  // Cute snow collar around chimney rim
  const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.48), snowMat);
  chimneySnow.position.set(chimneyX, chimneyY + 0.46, chimneyZ);
  houseBody.add(chimneySnow);

  // Dark hollow chimney flue mouth so gifts visibly drop INSIDE!
  const flueHole = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.06, 0.28),
    new THREE.MeshBasicMaterial({ color: 0x09090b })
  );
  flueHole.position.set(chimneyX, chimneyY + 0.462, chimneyZ);
  houseBody.add(flueHole);

  // Warm glowing hearth windows
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const createWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const win = new THREE.Group();
    win.position.set(wx, wy, wz);
    win.rotation.y = rotY;

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.05,
      roughness: 0.2,
    });
    windowMats.push(glassMat);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.04), glassMat);
    win.add(glass);

    // Mullion cross frame
    win.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.06), timberMat));
    win.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.06), timberMat));

    // Snow-dusted sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.055, 0.1), snowMat);
    sill.position.set(0, -0.17, 0.04);
    win.add(sill);

    return win;
  };

  houseBody.add(createWindow(-0.44, 0.5, d / 2 + 0.01));
  houseBody.add(createWindow(0.46, 0.5, d / 2 + 0.01));
  houseBody.add(createWindow(0, 1.24, d / 2 + 0.01));
  houseBody.add(createWindow(w / 2 + 0.01, 0.5, 0.08, Math.PI / 2));

  // Cozy crimson front door with golden knob & mini wreath
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.56, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.58 })
  );
  door.position.set(0, 0.29, d / 2 + 0.01);
  houseBody.add(door);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.04), timberMat);
  doorFrame.position.set(0, 0.3, d / 2);
  houseBody.add(doorFrame);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), goldMat);
  knob.position.set(0.11, 0.29, d / 2 + 0.05);
  houseBody.add(knob);

  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.028, 7, 12),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 })
  );
  wreath.position.set(0, 0.42, d / 2 + 0.05);
  houseBody.add(wreath);

  // Cute snowy mini pine tree right beside the cottage
  const sidePine = buildMiniPine(0.95);
  sidePine.position.set(-1.12, 0.14, 0.22);
  root.add(sidePine);

  // Little porch lantern glow beside door
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    })
  );
  lanternBulb.position.set(0.27, 0.52, d / 2 + 0.06);
  houseBody.add(lanternBulb);

  const chimneyMouthLocal = new THREE.Vector3(chimneyX, chimneyY + 0.48, chimneyZ);
  return { root, houseBody, windowMats, chimneyMouthLocal };
}

function buildFlyingRudolph(): ReindeerRig {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.82 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe7d6c4, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.55 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78 });
  const harnessMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.48, 8, 12), furMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 0.28, 0);
  group.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), creamMat);
  chest.position.set(0.26, 0.3, 0);
  group.add(chest);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 6), creamMat);
  tail.rotation.z = Math.PI * 0.65;
  tail.position.set(-0.4, 0.36, 0);
  group.add(tail);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.028, 7, 14), harnessMat);
  collar.rotation.y = Math.PI / 2;
  collar.position.set(0.24, 0.34, 0);
  group.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), goldMat);
  bell.position.set(0.35, 0.22, 0);
  group.add(bell);

  const headPivot = new THREE.Group();
  headPivot.position.set(0.28, 0.4, 0);
  group.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.3, 10), furMat);
  neck.rotation.z = -0.38;
  neck.position.set(0.07, 0.13, 0);
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.16), furMat);
  head.position.set(0.2, 0.27, 0);
  headPivot.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.115), creamMat);
  snout.position.set(0.34, 0.24, 0);
  headPivot.add(snout);

  // Bright glowing Rudolph nose!
  const redNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xff2233,
      emissive: 0xff1122,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    })
  );
  redNose.position.set(0.43, 0.26, 0);
  headPivot.add(redNose);

  // Eyes & ears
  const eyeGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1 });
  [-0.085, 0.085].forEach((zOff) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(0.25, 0.31, zOff);
    headPivot.add(eye);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 6), furMat);
    ear.position.set(0.11, 0.36, zOff * 1.15);
    ear.rotation.z = 0.6;
    ear.rotation.x = zOff > 0 ? 0.35 : -0.35;
    headPivot.add(ear);

    const side = zOff > 0 ? 1 : -1;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.32, 6), antlerMat);
    stem.position.set(0.13, 0.48, zOff * 1.1);
    stem.rotation.z = 0.2;
    stem.rotation.x = side * 0.42;
    headPivot.add(stem);

    const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.15, 5), antlerMat);
    tine.position.set(0.18, 0.54, zOff * 1.45);
    tine.rotation.z = -0.58;
    tine.rotation.x = side * 0.3;
    headPivot.add(tine);
  });

  // 4 Articulated galloping legs
  const legs: THREE.Group[] = [];
  [
    { x: 0.22, z: 0.095 },
    { x: 0.22, z: -0.095 },
    { x: -0.22, z: 0.095 },
    { x: -0.22, z: -0.095 },
  ].forEach((anchor) => {
    const pivot = new THREE.Group();
    pivot.position.set(anchor.x, 0.2, anchor.z);

    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.24, 6, 8), furMat);
    legMesh.position.y = -0.14;
    pivot.add(legMesh);

    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.055, 0.055), darkMat);
    hoof.position.set(0.01, -0.29, 0);
    pivot.add(hoof);

    group.add(pivot);
    legs.push(pivot);
  });

  return { group, legs, headPivot };
}

export function buildFlyingSantaSleigh(): {
  root: THREE.Group;
  rudolph: ReindeerRig;
  throwArm: THREE.Group;
  santaThrowOriginLocal: THREE.Vector3;
} {
  const root = new THREE.Group();

  const sleighRedMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const suitRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const furWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.94 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.38 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4be98, roughness: 0.66 });

  const sleigh = new THREE.Group();
  sleigh.position.set(-0.52, 0, 0);
  root.add(sleigh);

  // Curved golden runners
  const runnerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.04, 0),
    new THREE.Vector3(0.32, 0.02, 0),
    new THREE.Vector3(0.64, 0.14, 0),
    new THREE.Vector3(0.72, 0.3, 0),
  ]);
  const runnerGeo = new THREE.TubeGeometry(runnerCurve, 22, 0.026, 7, false);
  [-0.24, 0.24].forEach((zOff) => {
    const r = new THREE.Mesh(runnerGeo, goldMat);
    r.position.z = zOff;
    sleigh.add(r);
  });

  // Sculpted sleigh body
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.54, 0.12);
  sideShape.lineTo(0.46, 0.12);
  sideShape.quadraticCurveTo(0.6, 0.22, 0.48, 0.44);
  sideShape.lineTo(0.32, 0.44);
  sideShape.quadraticCurveTo(0.18, 0.3, -0.1, 0.3);
  sideShape.lineTo(-0.36, 0.36);
  sideShape.quadraticCurveTo(-0.56, 0.56, -0.66, 0.6);
  sideShape.quadraticCurveTo(-0.7, 0.32, -0.54, 0.12);
  const sideGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  [-0.26, 0.22].forEach((zOff) => {
    const wall = new THREE.Mesh(sideGeo, sleighRedMat);
    wall.position.z = zOff;
    sleigh.add(wall);
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.07, 0.48), darkMat);
  floor.position.set(-0.04, 0.15, 0);
  sleigh.add(floor);

  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.88 })
  );
  sack.scale.set(0.95, 1.2, 1.0);
  sack.position.set(-0.32, 0.4, 0);
  sleigh.add(sack);

  // Cute Santa sitting in sleigh
  const santa = new THREE.Group();
  santa.position.set(0.08, 0.22, 0);
  sleigh.add(santa);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), suitRedMat);
  torso.scale.set(1, 1.12, 0.95);
  torso.position.y = 0.26;
  santa.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.07, 14), darkMat);
  belt.position.y = 0.22;
  santa.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.09), goldMat);
  buckle.position.set(0.185, 0.22, 0);
  santa.add(buckle);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
  head.position.set(0.02, 0.56, 0);
  santa.add(head);

  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), furWhiteMat);
  beard.position.set(0.09, 0.48, 0);
  santa.add(beard);

  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 8, 14), furWhiteMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.set(0, 0.66, 0);
  santa.add(hatBrim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.3, 12), suitRedMat);
  hatCone.position.set(-0.07, 0.8, 0);
  hatCone.rotation.z = 0.48;
  santa.add(hatCone);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), furWhiteMat);
  pom.position.set(-0.18, 0.91, 0);
  santa.add(pom);

  // Articulated throwing arm on viewer side!
  const throwArm = new THREE.Group();
  throwArm.position.set(0.02, 0.4, 0.17);
  const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 6, 8), suitRedMat);
  sleeve.position.set(0, 0.11, 0.02);
  throwArm.add(sleeve);

  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), darkMat);
  glove.position.set(0, 0.24, 0.02);
  throwArm.add(glove);
  santa.add(throwArm);

  // Galloping Rudolph pulling ahead!
  const rudolph = buildFlyingRudolph();
  rudolph.group.position.set(0.86, 0.12, 0);
  root.add(rudolph.group);

  // Curved golden reins connecting sleigh front to Rudolph's collar
  [-0.14, 0.14].forEach((zOff) => {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.46, zOff),
      new THREE.Vector3(0.32, 0.32, zOff * 0.6),
      new THREE.Vector3(1.08, 0.46, zOff * 0.25),
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 16, 0.011, 5, false), goldMat));
  });

  const santaThrowOriginLocal = new THREE.Vector3(-0.42, 0.72, 0.15);
  return { root, rudolph, throwArm, santaThrowOriginLocal };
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

    const FOV_DEG = 38;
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

    const keyLight = new THREE.DirectionalLight(0xfff3dc, 2.45);
    keyLight.position.set(280, 460, 500);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x2a2f3d, 0.96);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 1.3);
    rimLight.position.set(-400, 140, -260);
    scene.add(rimLight);

    // Diorama root anchored neatly above the bottom-right snow toggle button
    const diorama = new THREE.Group();
    diorama.rotation.set(0.2, -0.32, 0);
    scene.add(diorama);

    // 1. Cozy Snowy 3D House with Brick Chimney & Glowing Windows
    const { root: houseRoot, houseBody, windowMats, chimneyMouthLocal } = buildCozyHouse();
    diorama.add(houseRoot);

    // 2. Flying 3D Rudolph + Sleigh + Santa sweeping over the roof & dropping gifts
    const santaUnit = buildFlyingSantaSleigh();
    santaUnit.root.scale.setScalar(0.76);
    diorama.add(santaUnit.root);

    // 3. Rotating pool of colorful wrapped gift boxes tossed right into the chimney!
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

    // 4. Instanced gentle chimney smoke puffs
    const SMOKE_COUNT = 12;
    const smokeMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 1.0,
        transparent: true,
        opacity: 0.56,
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
      life: (i / SMOKE_COUNT) * 3.0,
      maxLife: 2.8,
      baseScale: 0.12,
    }));
    let nextSmokeIdx = 0;

    // 5. Instanced golden celebration sparkles (pop at chimney impact + faint sleigh trail!)
    const SPARK_COUNT = 26;
    const sparkMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.88 }),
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
      scale: 0.06,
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

    const layoutObjects = () => {
      vpW = window.innerWidth;
      vpH = window.innerHeight;
      const isMobile = vpW < 640;

      camera.aspect = vpW / Math.max(1, vpH);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
      renderer.setSize(vpW, vpH);

      halfH = Math.tan(THREE.MathUtils.degToRad(FOV_DEG / 2)) * CAM_Z;
      halfW = halfH * (vpW / Math.max(1, vpH));
      const ps = pxScale();

      const dioramaScale = (isMobile ? 28 : 39) * ps;
      diorama.scale.setScalar(dioramaScale);
      diorama.position.set(
        pxToWorldX(vpW - (isMobile ? 82 : 122)),
        pxToWorldY(isMobile ? 128 : 148),
        0
      );
    };
    layoutObjects();
    window.addEventListener('resize', layoutObjects);

    // Pre-allocated scratch helpers
    const _dummy = new THREE.Object3D();
    const _giftStart = new THREE.Vector3();
    const _giftTarget = new THREE.Vector3();

    // Animation loop cycle state (4.8s smooth gift-delivery loop!)
    const CYCLE_DURATION = 4.8;
    const DROP_TIME = 1.65; // moment Santa tosses gift toward chimney
    const LAND_TIME = 2.68; // moment gift drops neatly INSIDE chimney mouth!
    let cycleCount = 0;
    let lastCycleIdx = -1;
    let giftInFlight = false;
    let giftLandedThisCycle = false;
    let houseBounce = 0;
    let houseBounceVel = 0;
    let windowFlare = 0;
    let smokeTimer = 0;
    let trailTimer = 0;

    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    let lastTime = performance.now();
    // Start slightly into first pass so Santa & Rudolph are visibly approaching immediately!
    let elapsed = 0.75;

    const tick = (now: number) => {
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const cycleIdx = Math.floor(elapsed / CYCLE_DURATION);
      const t = elapsed - cycleIdx * CYCLE_DURATION;

      if (cycleIdx !== lastCycleIdx) {
        lastCycleIdx = cycleIdx;
        cycleCount += 1;
        giftInFlight = false;
        giftLandedThisCycle = false;
        giftVariants.forEach((g) => (g.visible = false));
      }

      // Chimney mouth coordinate in diorama local space (includes houseBody y offset!)
      _giftTarget.set(
        chimneyMouthLocal.x,
        chimneyMouthLocal.y + 0.16,
        chimneyMouthLocal.z
      );

      // 1. Fly Rudolph + Santa smoothly left → right over the cottage chimney!
      const flyU = t / CYCLE_DURATION;
      const sx = THREE.MathUtils.lerp(-2.85, 2.95, flyU);
      const sy = 2.72 + Math.sin(flyU * Math.PI) * 0.28 + Math.sin(elapsed * 4.0) * 0.08;
      const sz = -0.08 + Math.cos(flyU * Math.PI) * 0.14;
      santaUnit.root.position.set(sx, sy, sz);

      // Smooth fade-in/fade-out scale envelope near diorama edges so passes feel seamless
      const edgeScale =
        THREE.MathUtils.smoothstep(flyU, 0.0, 0.12) *
        (1 - THREE.MathUtils.smoothstep(flyU, 0.86, 1.0));
      santaUnit.root.scale.setScalar(0.76 * Math.max(0.001, edgeScale));
      santaUnit.root.rotation.z = Math.cos(flyU * Math.PI) * 0.1;

      // Galloping Rudolph leg animation
      const g = elapsed * 10.5;
      santaUnit.rudolph.legs[0].rotation.z = Math.sin(g) * 0.56;
      santaUnit.rudolph.legs[1].rotation.z = Math.sin(g + 0.45) * 0.56;
      santaUnit.rudolph.legs[2].rotation.z = -Math.sin(g + 0.35) * 0.54;
      santaUnit.rudolph.legs[3].rotation.z = -Math.sin(g + 0.78) * 0.54;
      santaUnit.rudolph.headPivot.rotation.z = Math.sin(g * 0.5) * 0.07;

      // Santa throwing arm motion right around DROP_TIME!
      if (t >= DROP_TIME - 0.3 && t <= DROP_TIME + 0.35) {
        const w = (t - (DROP_TIME - 0.3)) / 0.65;
        santaUnit.throwArm.rotation.z = -Math.sin(w * Math.PI) * 1.45;
      } else {
        santaUnit.throwArm.rotation.z = 0.15 + Math.sin(elapsed * 3.5) * 0.14;
      }

      // Faint magical golden sleigh trail while visible
      trailTimer += dt;
      if (trailTimer > 0.09 && edgeScale > 0.4) {
        trailTimer = 0;
        emitSparks(sx - 0.75 * edgeScale, sy + 0.08, sz, 1, 0.35);
      }

      // 2. Toss present from Santa's hand in a crisp parabolic arc right INTO the chimney!
      const activeGift = giftVariants[cycleCount % giftVariants.length];
      if (t >= DROP_TIME && !giftInFlight) {
        giftInFlight = true;
        _giftStart.set(sx - 0.28, sy + 0.42, sz + 0.12);
        activeGift.visible = true;
      }

      if (giftInFlight && t >= DROP_TIME && t < LAND_TIME) {
        const gu = (t - DROP_TIME) / (LAND_TIME - DROP_TIME);
        const gx = THREE.MathUtils.lerp(_giftStart.x, _giftTarget.x, gu);
        const gz = THREE.MathUtils.lerp(_giftStart.z, _giftTarget.z, gu);
        const arc = Math.sin(gu * Math.PI) * 0.68;
        const gy = THREE.MathUtils.lerp(_giftStart.y, _giftTarget.y - 0.06, gu * gu) + arc;
        activeGift.position.set(gx, gy, gz);
        activeGift.rotation.set(gu * Math.PI * 2.4, gu * Math.PI * 1.6, gu * 2.2);
        // Shrink neatly inside final 14% as it slips down into the hollow brick flue!
        const flueTuck = gu > 0.86 ? 1 - (gu - 0.86) / 0.14 : 1;
        activeGift.scale.setScalar(Math.max(0.05, flueTuck));
      } else if (t >= LAND_TIME && !giftLandedThisCycle) {
        giftLandedThisCycle = true;
        activeGift.visible = false;
        // Celebratory chimney pop, golden sparkles, warm hearth window flare & playful bounce!
        emitSparks(_giftTarget.x, _giftTarget.y + 0.05, _giftTarget.z, 12, 1.35);
        spawnSmoke(_giftTarget.x, _giftTarget.y + 0.04, _giftTarget.z, true);
        spawnSmoke(_giftTarget.x, _giftTarget.y + 0.12, _giftTarget.z, true);
        houseBounceVel = -1.65;
        windowFlare = 1.0;
      }

      // 3. Spring-damped cozy house squash & warm glowing window flare
      houseBounceVel += (-houseBounce * 92 - houseBounceVel * 11) * dt;
      houseBounce += houseBounceVel * dt;
      houseBody.scale.set(1 - houseBounce * 0.45, 1 + houseBounce, 1 - houseBounce * 0.45);

      windowFlare = Math.max(0, windowFlare - dt * 1.15);
      const glowLevel = 0.95 + Math.sin(elapsed * 2.8) * 0.14 + windowFlare * 1.15;
      for (let i = 0; i < windowMats.length; i++) {
        windowMats[i].emissiveIntensity = glowLevel;
      }

      // 4. Gentle rising chimney smoke puffs
      smokeTimer += dt;
      if (smokeTimer > 0.42) {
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
          p.x += p.vx * dt;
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

      // 5. Update golden sparkles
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
          s.vy -= 2.2 * dt;
          s.rot += s.rotSpeed * dt;
          const fade = 1 - u;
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
