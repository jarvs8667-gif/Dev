import * as THREE from 'three';
import {
  CHARACTERS,
  CharacterId,
  OutfitId,
  OUTFITS,
  PetId,
  PETS,
  PowerUpType,
  SKATEBOARDS,
  SkateboardId,
  VEHICLES,
  VehicleId,
} from './types';
import { ProceduralTextureSet } from './textures';

export interface PlayerVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarfSegments: THREE.Mesh[];
  boardGroup: THREE.Group;
  vehicleGroup: THREE.Group;
  petGroup: THREE.Group;
  shieldMesh: THREE.Mesh;
  jetpackGroup: THREE.Group;
  auraRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

function createRoundedBoardShape(width: number, length: number): THREE.Shape {
  const hw = width * 0.5;
  const hl = length * 0.5;
  const r = hw;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hl + r);
  s.absarc(0, -hl + r, r, Math.PI, Math.PI * 2, false);
  s.lineTo(hw, hl - r);
  s.absarc(0, hl - r, r, 0, Math.PI, false);
  s.closePath();
  return s;
}

export function buildSkateboardMesh(boardId: SkateboardId): THREE.Group {
  const def = SKATEBOARDS.find((b) => b.id === boardId) || SKATEBOARDS[0];
  const group = new THREE.Group();

  // 1. Primary beveled deck
  const deckShape = createRoundedBoardShape(0.46, 1.55);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  deckGeo.rotateX(Math.PI * 0.5);
  deckGeo.center();

  const deckMat = new THREE.MeshPhysicalMaterial({
    color: def.deckColor,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.14;
  deck.castShadow = true;
  group.add(deck);

  // 2. Grip tape top accent
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.05,
  });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 1.12), gripMat);
  grip.position.y = 0.18;
  group.add(grip);

  // 3. Glowing neon under-rails
  const glowMat = new THREE.MeshStandardMaterial({
    color: def.glowColor,
    emissive: def.glowColor,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.1,
  });
  [-0.2, 0.2].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 1.18), glowMat);
    rail.position.set(rx, 0.11, 0);
    group.add(rail);
  });

  if (def.isHover) {
    // Twin mag-lev hover pods
    const podMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.22,
    });
    [-0.45, 0.45].forEach((pz) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.07, 16), podMat);
      pod.position.set(0, 0.08, pz);
      group.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 18), glowMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, 0.05, pz);
      group.add(ring);
    });
  } else {
    // Twin metallic trucks + 4 ice-carving wheels
    const truckMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.22,
    });
    const wheelMat = new THREE.MeshStandardMaterial({
      color: def.glowColor,
      emissive: def.glowColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.15,
    });
    [-0.44, 0.44].forEach((tz) => {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 10), truckMat);
      axle.rotation.z = Math.PI * 0.5;
      axle.position.set(0, 0.08, tz);
      group.add(axle);

      [-0.23, 0.23].forEach((wx) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.055, 14), wheelMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(wx, 0.068, tz);
        wheel.castShadow = true;
        group.add(wheel);
      });
    });
  }

  return group;
}

export function buildVehicleMesh(vehicleId: VehicleId): THREE.Group {
  const def = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: def.bodyColor,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.2,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    emissive: def.accentColor,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });

  if (vehicleId === 'snowmobile') {
    // Rear tread track
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 1.55), darkMat);
    track.position.set(0, 0.17, 0.38);
    track.castShadow = true;
    group.add(track);

    // Twin front steering skis
    [-0.56, 0.56].forEach((sx) => {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.15), chromeMat);
      ski.position.set(sx, 0.03, -0.82);
      ski.castShadow = true;
      group.add(ski);

      const skiTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.28), bodyMat);
      skiTip.rotation.x = -0.55;
      skiTip.position.set(sx, 0.09, -1.44);
      group.add(skiTip);

      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 8), chromeMat);
      strut.rotation.z = sx > 0 ? 0.25 : -0.25;
      strut.position.set(sx * 0.76, 0.26, -0.78);
      group.add(strut);
    });

    // Main sculpted hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 2.05), bodyMat);
    hull.position.set(0, 0.52, -0.1);
    hull.castShadow = true;
    group.add(hull);

    // Tapered nose hood
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.3, 0.75), bodyMat);
    nose.rotation.x = 0.25;
    nose.position.set(0, 0.48, -1.15);
    nose.castShadow = true;
    group.add(nose);

    // Tinted windshield
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.08), glassMat);
    shield.rotation.x = -0.62;
    shield.position.set(0, 0.85, -0.66);
    group.add(shield);

    // Handlebars + twin headlights + neon trim
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.76, 8), chromeMat);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 0.88, -0.45);
    group.add(bar);

    [-0.22, 0.22].forEach((hx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), glowMat);
      lamp.position.set(hx, 0.54, -1.46);
      group.add(lamp);
    });
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.24, 10), glowMat);
    exhaust.rotation.x = Math.PI * 0.5;
    exhaust.position.set(0, 0.48, 1.02);
    group.add(exhaust);
  } else if (vehicleId === 'icebuggy') {
    // 4 Knobby off-road wheels
    const wheelOffsets: [number, number][] = [
      [-0.72, -0.82],
      [0.72, -0.82],
      [-0.76, 0.78],
      [0.76, 0.78],
    ];
    wheelOffsets.forEach(([wx, wz]) => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 16), darkMat);
      tire.rotation.z = Math.PI * 0.5;
      tire.position.set(wx, 0.28, wz);
      tire.castShadow = true;
      group.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.26, 12), glowMat);
      rim.rotation.z = Math.PI * 0.5;
      rim.position.set(wx, 0.28, wz);
      group.add(rim);
    });

    // Lower chassis & body shell
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 2.25), bodyMat);
    chassis.position.set(0, 0.34, 0);
    chassis.castShadow = true;
    group.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.85), bodyMat);
    hood.rotation.x = 0.16;
    hood.position.set(0, 0.48, -0.75);
    group.add(hood);

    // Roll-cage bars
    [-0.44, 0.44].forEach((rx) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 8), chromeMat);
      pillar.rotation.x = -0.25;
      pillar.position.set(rx, 0.82, -0.25);
      group.add(pillar);

      const rearBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.88, 8), chromeMat);
      rearBar.rotation.x = 0.55;
      rearBar.position.set(rx, 0.82, 0.45);
      group.add(rearBar);
    });

    // Roof LED lightbar + rear spoiler
    const lightbar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.1), glowMat);
    lightbar.position.set(0, 1.18, -0.14);
    group.add(lightbar);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.28), bodyMat);
    wing.position.set(0, 0.92, 1.02);
    group.add(wing);
  } else {
    // Cryo-Jet Hover Sled
    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 2.45), bodyMat);
    mainHull.position.set(0, 0.42, 0);
    mainHull.castShadow = true;
    group.add(mainHull);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 6), bodyMat);
    noseCone.rotation.x = -Math.PI * 0.5;
    noseCone.position.set(0, 0.42, -1.55);
    noseCone.castShadow = true;
    group.add(noseCone);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 1.05), glassMat);
    canopy.position.set(0, 0.68, -0.22);
    group.add(canopy);

    // Twin side turbine nacelles
    [-0.64, 0.64].forEach((nx) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.55, 14), chromeMat);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(nx, 0.36, 0.22);
      pod.castShadow = true;
      group.add(pod);

      const intake = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.032, 8, 18), glowMat);
      intake.position.set(nx, 0.36, -0.56);
      group.add(intake);

      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 12), glowMat);
      thruster.rotation.x = Math.PI * 0.5;
      thruster.position.set(nx, 0.36, 1.04);
      group.add(thruster);
    });
  }

  return group;
}

export function buildPetMesh(petId: PetId): THREE.Group {
  const pDef = PETS.find((p) => p.id === petId) || PETS[0];
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: pDef.bodyColor,
    roughness: 0.45,
    metalness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pDef.accentColor,
    emissive: pDef.accentColor,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
  });

  if (petId === 'wolf') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.66), bodyMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.3), bodyMat);
    head.position.set(0, 0.44, -0.34);
    g.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.18), whiteMat);
    snout.position.set(0, 0.4, -0.52);
    g.add(snout);

    [-0.09, 0.09].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), accentMat);
      ear.position.set(ex, 0.62, -0.28);
      g.add(ear);
    });

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 6), accentMat);
    tail.rotation.x = 0.9;
    tail.position.set(0, 0.36, 0.42);
    g.add(tail);

    [
      [-0.12, -0.22],
      [0.12, -0.22],
      [-0.12, 0.22],
      [0.12, 0.22],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.09), whiteMat);
      leg.position.set(lx, 0.1, lz);
      g.add(leg);
    });
  } else if (petId === 'penguin') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.56, 12), bodyMat);
    body.position.y = 0.3;
    body.castShadow = true;
    g.add(body);

    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.4, 0.12), whiteMat);
    belly.position.set(0, 0.28, -0.18);
    g.add(belly);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.14), accentMat);
    visor.position.set(0, 0.48, -0.16);
    g.add(visor);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), accentMat);
    beak.rotation.x = -Math.PI * 0.5;
    beak.position.set(0, 0.4, -0.28);
    g.add(beak);

    [-0.24, 0.24].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.16), bodyMat);
      wing.rotation.z = wx > 0 ? -0.35 : 0.35;
      wing.position.set(wx, 0.32, 0);
      g.add(wing);
    });
  } else {
    // Blizzard Dragon
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.68), bodyMat);
    body.position.y = 0.52;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.32), bodyMat);
    head.position.set(0, 0.68, -0.38);
    g.add(head);

    [-0.1, 0.1].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 5), accentMat);
      horn.rotation.x = 0.35;
      horn.position.set(hx, 0.84, -0.3);
      g.add(horn);
    });

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.34), accentMat);
      wing.rotation.z = side * 0.28;
      wing.position.set(side * 0.42, 0.62, 0.04);
      g.add(wing);
    });

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 6), bodyMat);
    tail.rotation.x = 1.25;
    tail.position.set(0, 0.5, 0.48);
    g.add(tail);
  }

  return g;
}

export type EnemyPetId = 'golem' | 'lynx' | 'yeti';

export function buildEnemyPetMesh(enemyId: EnemyPetId): THREE.Group {
  const g = new THREE.Group();

  if (enemyId === 'golem') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.25,
      metalness: 0.2,
      clearcoat: 0.85,
    });
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.45,
      metalness: 0.1,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.68), iceMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    g.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
    core.position.set(0, 1.08, -0.34);
    g.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.48), frostMat);
    head.position.set(0, 1.72, -0.06);
    head.castShadow = true;
    g.add(head);

    [-0.14, 0.14].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.06), coreMat);
      eye.position.set(ex, 1.74, -0.31);
      g.add(eye);
    });

    [-0.72, 0.72].forEach((ax) => {
      const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 5), frostMat);
      pauldron.position.set(ax, 1.48, 0);
      g.add(pauldron);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.36), iceMat);
      fist.position.set(ax * 1.02, 0.86, -0.18);
      fist.castShadow = true;
      g.add(fist);
    });

    [-0.28, 0.28].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.36), iceMat);
      leg.position.set(lx, 0.29, 0);
      leg.castShadow = true;
      g.add(leg);
    });
  } else if (enemyId === 'lynx') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b0764,
      roughness: 0.38,
      metalness: 0.35,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.2,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 1.24), bodyMat);
    torso.position.y = 0.62;
    torso.castShadow = true;
    g.add(torso);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.96), trimMat);
    spine.position.set(0, 0.88, 0.05);
    g.add(spine);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.52), bodyMat);
    head.position.set(0, 0.88, -0.68);
    head.castShadow = true;
    g.add(head);

    [-0.16, 0.16].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 4), trimMat);
      ear.position.set(ex, 1.22, -0.58);
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.06), trimMat);
      eye.position.set(ex * 0.78, 0.92, -0.94);
      g.add(eye);
    });

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.78, 6), trimMat);
    tail.rotation.x = 1.15;
    tail.position.set(0, 0.8, 0.84);
    g.add(tail);

    [
      [-0.24, -0.42],
      [0.24, -0.42],
      [-0.24, 0.42],
      [0.24, 0.42],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.18), bodyMat);
      leg.position.set(lx, 0.22, lz);
      leg.castShadow = true;
      g.add(leg);
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.24), clawMat);
      paw.position.set(lx, 0.04, lz - 0.05);
      g.add(paw);
    });
  } else {
    // Mecha Yeti
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.72,
      metalness: 0.08,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.82,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.05, 0.78), furMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    g.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.84), armorMat);
    chestPlate.position.set(0, 1.14, 0);
    g.add(chestPlate);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.56), furMat);
    head.position.set(0, 1.84, -0.06);
    head.castShadow = true;
    g.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.14), goldMat);
    visor.position.set(0, 1.86, -0.32);
    g.add(visor);

    [-0.78, 0.78].forEach((sx) => {
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.62, 10), armorMat);
      cannon.rotation.x = Math.PI * 0.5;
      cannon.position.set(sx, 1.66, -0.1);
      g.add(cannon);

      const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 14), goldMat);
      muzzle.position.set(sx, 1.66, -0.42);
      g.add(muzzle);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.36), furMat);
      arm.position.set(sx * 1.02, 0.96, -0.12);
      arm.castShadow = true;
      g.add(arm);
    });

    [-0.32, 0.32].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.4), armorMat);
      leg.position.set(lx, 0.28, 0);
      leg.castShadow = true;
      g.add(leg);
    });
  }

  return g;
}

export function buildPlayerRig(
  charId: CharacterId,
  boardId: SkateboardId,
  vehicleId: VehicleId,
  outfitId: OutfitId,
  petId: PetId,
  textures: ProceduralTextureSet,
): PlayerVisualRig {
  const cDef = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
  const oDef = OUTFITS.find((o) => o.id === outfitId) || OUTFITS[0];

  const useCharColors = outfitId === 'parka';
  const jacketCol = useCharColors ? cDef.jacketColor : oDef.primaryColor;
  const trimCol = useCharColors ? cDef.accentColor : oDef.trimColor;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft contact shadow grounded at y=0.02
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.2), shadowMat);
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Skateboard & Vehicle slots
  const boardGroup = buildSkateboardMesh(boardId);
  bodyGroup.add(boardGroup);

  const vehicleGroup = buildVehicleMesh(vehicleId);
  vehicleGroup.visible = false;
  bodyGroup.add(vehicleGroup);

  // Companion Pet beside player
  const petGroup = buildPetMesh(petId);
  petGroup.position.set(-1.18, 0.16, 0.62);
  root.add(petGroup);

  // Articulated Character with Dress/Outfit Styling
  const jacketMat = new THREE.MeshStandardMaterial({
    color: jacketCol,
    roughness: outfitId === 'temple_gold' ? 0.28 : 0.42,
    metalness: outfitId === 'temple_gold' ? 0.55 : 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: outfitId === 'medic' ? 0xcbd5e1 : 0x0f172a,
    roughness: 0.72,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: outfitId === 'temple_gold' ? 0xfacc15 : 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.25,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfbd3b6,
    roughness: 0.65,
    metalness: 0.02,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: outfitId === 'parka' ? cDef.visorColor : trimCol,
    emissive: outfitId === 'parka' ? cDef.visorColor : trimCol,
    emissiveIntensity: 1.4,
    roughness: 0.12,
    metalness: 0.8,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: outfitId === 'parka' ? cDef.scarfColor : trimCol,
    emissive: outfitId === 'parka' ? cDef.scarfColor : trimCol,
    emissiveIntensity: 0.35,
    roughness: 0.55,
  });

  // Torso group (pivoted around hips at y = 0.78 above board)
  const torso = new THREE.Group();
  torso.position.set(0, 0.78, 0);
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.28), jacketMat);
  chest.position.y = 0.26;
  chest.castShadow = true;
  torso.add(chest);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.1, 0.3),
    new THREE.MeshStandardMaterial({
      color: trimCol,
      emissive: trimCol,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    }),
  );
  stripe.position.y = 0.3;
  torso.add(stripe);

  // Outfit-specific 3D Dress Accessories
  if (outfitId === 'medic') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
    });
    const vCross = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.04), redMat);
    vCross.position.set(0, 0.28, -0.15);
    torso.add(vCross);
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), redMat);
    hCross.position.set(0, 0.28, -0.15);
    torso.add(hCross);
  } else if (outfitId === 'temple_gold') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      metalness: 0.85,
      roughness: 0.2,
    });
    [-0.31, 0.31].forEach((px) => {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.24), goldMat);
      pauldron.position.set(px, 0.51, 0);
      torso.add(pauldron);
    });
  } else if (outfitId === 'cyber_neon') {
    const neonCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.04, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xe879f9,
        emissiveIntensity: 1.8,
      }),
    );
    neonCollar.rotation.x = Math.PI * 0.5;
    neonCollar.position.y = 0.54;
    torso.add(neonCollar);
  } else {
    // Cozy Parka Fur Collar
    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.055, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 }),
    );
    furCollar.rotation.x = Math.PI * 0.5;
    furCollar.position.y = 0.53;
    torso.add(furCollar);
  }

  // Head + Helmet / Visor / Beanie
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), skinMat);
  skull.position.y = 0.12;
  skull.castShadow = true;
  head.add(skull);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), jacketMat);
  helmet.position.y = 0.14;
  helmet.castShadow = true;
  head.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.14), visorMat);
  visor.position.set(0, 0.13, -0.15);
  head.add(visor);

  if (charId === 'nova' || outfitId === 'cyber_neon') {
    [-0.14, 0.14].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), visorMat);
      ear.position.set(ex, 0.36, 0);
      head.add(ear);
    });
  }

  // Trailing Scarf segments
  const scarfSegments: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.18 - i * 0.02, 0.07, 0.24), scarfMat);
    seg.position.set(0, 0.46 - i * 0.04, 0.22 + i * 0.22);
    torso.add(seg);
    scarfSegments.push(seg);
  }

  // Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, 0.46, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.15), jacketMat);
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.16), bootMat);
    glove.position.y = -0.42;
    arm.add(glove);
    torso.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (standing on board y=0.2)
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.13, 0.78, side * 0.18);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.46, 0.18), pantsMat);
    shin.position.y = -0.24;
    shin.castShadow = true;
    leg.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.28), bootMat);
    boot.position.set(0, -0.5, -0.04);
    boot.castShadow = true;
    leg.add(boot);
    bodyGroup.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Jetpack attachment
  const jetpackGroup = new THREE.Group();
  jetpackGroup.position.set(0, 0.26, 0.22);
  jetpackGroup.visible = false;
  [-0.14, 0.14].forEach((jx) => {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.46, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }),
    );
    tank.position.set(jx, 0, 0);
    jetpackGroup.add(tank);
    const nozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xfacc15, emissiveIntensity: 2.0 }),
    );
    nozzle.rotation.x = Math.PI;
    nozzle.position.set(jx, -0.28, 0);
    jetpackGroup.add(nozzle);
  });
  torso.add(jetpackGroup);

  // Frost Shield Dome
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.18, 1),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.2,
      wireframe: false,
      depthWrite: false,
    }),
  );
  shieldMesh.position.y = 0.95;
  shieldMesh.renderOrder = 5;
  shieldMesh.visible = false;
  bodyGroup.add(shieldMesh);

  // Character Ground Aura Ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.86, 28),
    new THREE.MeshBasicMaterial({
      color: outfitId === 'parka' ? cDef.visorColor : trimCol,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI * 0.5;
  auraRing.position.y = 0.05;
  bodyGroup.add(auraRing);

  return {
    root,
    bodyGroup,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfSegments,
    boardGroup,
    vehicleGroup,
    petGroup,
    shieldMesh,
    jetpackGroup,
    auraRing,
    contactShadow,
  };
}

export type ObstacleKind =
  | 'truck'
  | 'taxi'
  | 'barrier'
  | 'overhead'
  | 'ramp'
  | 'rail'
  | 'shortcut_skybridge'
  | 'shortcut_tunnel';

export function buildObstacleMesh(
  kind: ObstacleKind,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.32 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.15 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85, metalness: 0.02 });

  if (kind === 'truck') {
    // Snow City Transit / Snowplow Truck (height ~2.75m, length ~6.4m)
    const cabMat = new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.3, metalness: 0.4, clearcoat: 0.7 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.25 });
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 4.4), boxMat);
    cargo.position.set(0, 1.45, 0.75);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    // Snow cap on roof
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.18, 4.42), snowCapMat);
    cap.position.set(0, 2.55, 0.75);
    group.add(cap);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.65, 1.65), cabMat);
    cab.position.set(0, 1.22, -2.15);
    cab.castShadow = true;
    group.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.68, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.8 }),
    );
    windshield.position.set(0, 1.5, -2.98);
    group.add(windshield);

    // Front snowplow blade
    const plow = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.72, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 }),
    );
    plow.position.set(0, 0.44, -3.18);
    plow.castShadow = true;
    group.add(plow);

    // Amber beacon & headlights
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.0 }),
    );
    beacon.position.set(0, 2.15, -2.1);
    group.add(beacon);

    [-0.7, 0.7].forEach((hx) => {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 2.0 }),
      );
      lamp.position.set(hx, 0.92, -3.0);
      group.add(lamp);
    });

    // 4 wheels
    [
      [-1.02, -2.0],
      [1.02, -2.0],
      [-1.02, 1.6],
      [1.02, 1.6],
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14), darkMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.42, wz);
      group.add(wheel);
    });
  } else if (kind === 'taxi') {
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.45, clearcoat: 0.8 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 3.85), bodyMat);
    body.position.set(0, 0.62, 0);
    body.castShadow = true;
    group.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.62, 1.95), bodyMat);
    cabin.position.set(0, 1.24, 0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const roofSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.2, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.6 }),
    );
    roofSign.position.set(0, 1.66, 0.1);
    group.add(roofSign);

    [
      [-0.92, -1.15],
      [0.92, -1.15],
      [-0.92, 1.15],
      [0.92, 1.15],
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), darkMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.32, wz);
      group.add(wheel);
    });
  } else if (kind === 'barrier') {
    // Low Jumpable Barricade
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.2 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfffbeb, emissiveIntensity: 0.35 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.44, 0.26), beamMat);
    beam.position.set(0, 0.76, 0);
    beam.castShadow = true;
    group.add(beam);

    [-0.7, 0, 0.7].forEach((sx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.28), stripeMat);
      st.position.set(sx, 0.76, 0);
      group.add(st);
    });

    [-0.95, 0.95].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.96, 0.52), steelMat);
      leg.position.set(lx, 0.48, 0);
      leg.castShadow = true;
      group.add(leg);
    });
  } else if (kind === 'overhead') {
    // High Transit Sign Arch — must SLIDE underneath (clearance below y=1.18)
    [-1.15, 1.15].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.9, 10), steelMat);
      post.position.set(px, 1.45, 0);
      post.castShadow = true;
      group.add(post);
    });
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 1.15, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.45 }),
    );
    signBoard.position.set(0, 1.98, 0);
    signBoard.castShadow = true;
    group.add(signBoard);

    const neonBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.14, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.8 }),
    );
    neonBar.position.set(0, 1.38, 0);
    group.add(neonBar);
  } else if (kind === 'ramp') {
    // Ice Jump Ramp with boost chevrons
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(4.2, 0);
    shape.lineTo(4.2, 1.55);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.15, bevelEnabled: false });
    geo.translate(0, 0, -1.075);
    geo.rotateY(-Math.PI * 0.5);
    // Align so front low edge faces -Z (actually player runs toward -Z, so ramp faces +Z toward player!)
    geo.rotateY(Math.PI);

    const rampMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.25,
      metalness: 0.3,
    });
    const ramp = new THREE.Mesh(geo, rampMat);
    ramp.position.set(0, 0, 2.1);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 3.8),
      new THREE.MeshStandardMaterial({
        map: textures.boostPad,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      }),
    );
    pad.rotation.x = -Math.PI * 0.5 + 0.355;
    pad.position.set(0, 0.84, 0);
    group.add(pad);
  } else if (kind === 'rail') {
    // Grind Rail (length 8m)
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      metalness: 0.85,
      roughness: 0.18,
    });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 8.2, 10), railMat);
    bar.rotation.x = Math.PI * 0.5;
    bar.position.set(0, 1.12, 0);
    bar.castShadow = true;
    group.add(bar);

    [-3.2, 0, 3.2].forEach((pz) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.12, 8), steelMat);
      leg.position.set(0, 0.56, pz);
      group.add(leg);
    });
  } else {
    // Shortcut Route Gate + Glowing Launch Ramp (skybridge or tunnel!)
    const isSky = kind === 'shortcut_skybridge';
    const accent = isSky ? 0x22d3ee : 0xfacc15;
    const gateMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });

    // Tall glowing portal pillars
    [-1.25, 1.25].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), steelMat);
      pillar.position.set(px, 1.8, -0.4);
      group.add(pillar);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.3), gateMat);
      strip.position.set(px, 1.8, -0.4);
      group.add(strip);
    });
    // Overhead Shortcut Arch Header
    const header = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.42, 0.36), gateMat);
    header.position.set(0, 3.65, -0.4);
    group.add(header);

    // Launch deck ramp
    const rampGeo = new THREE.BoxGeometry(2.2, 0.22, 4.6);
    const rampMesh = new THREE.Mesh(
      rampGeo,
      new THREE.MeshStandardMaterial({
        map: textures.boostPad,
        emissive: accent,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      }),
    );
    rampMesh.rotation.x = isSky ? 0.34 : -0.14;
    rampMesh.position.set(0, isSky ? 0.78 : 0.18, 1.1);
    group.add(rampMesh);
  }

  return group;
}

export function buildCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    metalness: 0.82,
    roughness: 0.18,
  });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16), goldMat);
  rim.rotation.x = Math.PI * 0.5;
  g.add(rim);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
      roughness: 0.1,
    }),
  );
  g.add(core);
  return g;
}

export function buildPowerUpMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();

  if (type === 'medkit') {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.72, 0.54),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.25,
        metalness: 0.15,
      }),
    );
    crate.castShadow = true;
    g.add(crate);

    const redCrossMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.6), redCrossMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.6), redCrossMat);
    g.add(vBar);
    g.add(hBar);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.055, 8, 20),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.4,
      }),
    );
    g.add(ring);
    return g;
  }

  const colorMap: Record<Exclude<PowerUpType, 'medkit'>, number> = {
    magnet: 0xf43f5e,
    shield: 0x38bdf8,
    jetpack: 0xf97316,
    vehicle: 0x22c55e,
  };
  const col = colorMap[type];

  const outer = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.54, 0),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.5,
      transparent: true,
      opacity: 0.88,
    }),
  );
  g.add(outer);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.055, 8, 20),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: col,
      emissiveIntensity: 1.5,
    }),
  );
  g.add(ring);

  return g;
}

export function buildCityBuilding(
  width: number,
  height: number,
  depth: number,
  facadeTex: THREE.CanvasTexture,
  accentColor: number,
): THREE.Group {
  const g = new THREE.Group();

  const towerMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.48,
    metalness: 0.35,
  });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), towerMat);
  tower.position.y = height * 0.5;
  tower.receiveShadow = true;
  g.add(tower);

  // Snow-frosted rooftop ledge
  const snowRoof = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.35, 0.45, depth + 0.35),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 }),
  );
  snowRoof.position.y = height + 0.22;
  g.add(snowRoof);

  // Glowing neon penthouse crown
  const neonCrown = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 0.32, depth * 0.72),
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.6,
    }),
  );
  neonCrown.position.y = height + 0.58;
  g.add(neonCrown);

  return g;
}

export function buildPineTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 1.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }),
  );
  trunk.position.y = 0.65;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.82 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 });

  [
    { y: 1.8, r: 1.25, h: 1.75 },
    { y: 2.85, r: 0.98, h: 1.55 },
    { y: 3.75, r: 0.68, h: 1.3 },
  ].forEach((tier) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 8), foliageMat);
    cone.position.y = tier.y;
    g.add(cone);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.74, tier.h * 0.48, 8), snowMat);
    cap.position.y = tier.y + tier.h * 0.28;
    g.add(cap);
  });

  g.scale.setScalar(scale);
  return g;
}

export function buildStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), poleMat);
  pole.position.y = 2.6;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), poleMat);
  arm.position.set(0.5, 5.15, 0);
  g.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.12, 0.24),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 2.2,
    }),
  );
  bulb.position.set(0.88, 5.06, 0);
  g.add(bulb);

  return g;
}

export function buildTorchPillar(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.templeStone,
    roughness: 0.82,
    metalness: 0.12,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 1.15), stoneMat);
  base.position.y = 0.25;
  g.add(base);

  const column = new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.3, 0.72), stoneMat);
  column.position.y = 2.1;
  column.castShadow = true;
  g.add(column);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.34, 1.05), stoneMat);
  cap.position.y = 3.88;
  g.add(cap);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.72, 7),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xfacc15,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    }),
  );
  flame.position.y = 4.38;
  g.add(flame);

  return g;
}

export function buildTempleArch(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.templeStone,
    roughness: 0.85,
    metalness: 0.1,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xfef08a,
    emissiveIntensity: 2.5,
  });

  [-5.95, 5.95].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.7, 1.65), stoneMat);
    plinth.position.set(px, 0.35, 0);
    g.add(plinth);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.4, 1.2), stoneMat);
    pillar.position.set(px, 3.55, 0);
    pillar.castShadow = true;
    g.add(pillar);

    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.8, 1.26), runeMat);
    rune.position.set(px, 3.6, 0);
    g.add(rune);
  });

  // Monumental Temple Lintel above traffic
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.45, 1.6), stoneMat);
  lintel.position.set(0, 7.25, 0);
  lintel.castShadow = true;
  g.add(lintel);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.55, 1.9), stoneMat);
  crown.position.set(0, 8.2, 0);
  g.add(crown);

  const centerpiece = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), runeMat);
  centerpiece.position.set(0, 7.25, 0.9);
  g.add(centerpiece);

  // Twin Fire Braziers atop the Temple Arch
  [-4.4, 4.4].forEach((fx) => {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.28, 0.36, 10), stoneMat);
    bowl.position.set(fx, 8.65, 0);
    g.add(bowl);

    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 8), flameMat);
    fire.position.set(fx, 9.15, 0);
    g.add(fire);
  });

  return g;
}

export function buildHospitalLandmark(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.hospitalWall,
    roughness: 0.38,
    metalness: 0.2,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    metalness: 0.12,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const redCrossMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
  });

  // Main Alpine Medical Center Tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(8.6, 15.5, 11.5), wallMat);
  tower.position.set(0, 7.75, 0);
  tower.receiveShadow = true;
  g.add(tower);

  // Emergency Reception Wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.4, 8.4), whiteMat);
  wing.position.set(-4.8, 2.2, 0);
  g.add(wing);

  // Glowing Cyan Emergency Canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 5.2), cyanMat);
  canopy.position.set(-6.4, 3.6, 0);
  g.add(canopy);

  // Street-facing Giant Red Medical Cross Marquee
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 3.4), whiteMat);
  signBack.position.set(-4.35, 10.6, 0);
  g.add(signBack);
  const vCross = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.4, 0.72), redCrossMat);
  vCross.position.set(-4.4, 10.6, 0);
  g.add(vCross);
  const hCross = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 2.4), redCrossMat);
  hCross.position.set(-4.4, 10.6, 0);
  g.add(hCross);

  // Helipad Roof Ring
  const pad = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }),
  );
  pad.rotation.x = -Math.PI * 0.5;
  pad.position.set(0, 15.58, 0);
  g.add(pad);

  return g;
}
