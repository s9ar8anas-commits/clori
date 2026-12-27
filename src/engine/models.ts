import * as THREE from 'three';
import {
  ZoneBuilding,
  ZoneInteractiveObject,
  ZoneNpc,
  ZonePalette,
  ZonePropCluster,
} from '../types/curriculum';
import { AvatarCustomization, ColliderBox } from '../types/game';
import { groundHeightAt } from './collision';
import { ZoneTextureBundle } from './proceduralTextures';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cloak: THREE.Mesh;
  hairGroup: THREE.Group;
  headwearGroup: THREE.Group;
  materials: {
    skin: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    tunic: THREE.MeshStandardMaterial;
    cloak: THREE.MeshStandardMaterial;
    boot: THREE.MeshStandardMaterial;
    belt: THREE.MeshStandardMaterial;
    brass: THREE.MeshStandardMaterial;
    eye: THREE.MeshStandardMaterial;
  };
}

function makeContactShadow(tex: THREE.CanvasTexture, radius = 0.8): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Builds the player's articulated 3D traveler character (composite 12+ parts).
 * Bottom-center pivot rests flush at y = 0.
 */
export function createCharacterRig(
  custom: AvatarCustomization,
  shadowTex: THREE.CanvasTexture
): CharacterRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(shadowTex, 0.72));

  const body = new THREE.Group();
  root.add(body);

  const skin = new THREE.MeshStandardMaterial({ color: custom.skinTone, roughness: 0.72, metalness: 0.02 });
  const hair = new THREE.MeshStandardMaterial({ color: custom.hairColor, roughness: 0.86, metalness: 0.0 });
  const tunic = new THREE.MeshStandardMaterial({ color: custom.tunicColor, roughness: 0.78, metalness: 0.04 });
  const cloak = new THREE.MeshStandardMaterial({ color: custom.cloakColor, roughness: 0.88, metalness: 0.02 });
  const boot = new THREE.MeshStandardMaterial({ color: custom.bootColor, roughness: 0.48, metalness: 0.1 });
  const belt = new THREE.MeshStandardMaterial({ color: '#422c1b', roughness: 0.42, metalness: 0.12 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d4a353', roughness: 0.25, metalness: 0.85 });
  const eye = new THREE.MeshStandardMaterial({ color: '#1b1612', roughness: 0.2, metalness: 0.1 });

  // Legs (pivot at hip y = 0.78)
  const makeLeg = (xOffset: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(xOffset, 0.78, 0);
    const trouser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.48, 8), belt);
    trouser.position.y = -0.24;
    trouser.castShadow = true;
    g.add(trouser);
    const bootMesh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.3), boot);
    bootMesh.position.set(0, -0.64, 0.05);
    bootMesh.castShadow = true;
    g.add(bootMesh);
    return g;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  body.add(leftLeg, rightLeg);

  // Torso tunic & lower skirt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.62, 10), tunic);
  torso.position.y = 1.09;
  torso.castShadow = true;
  body.add(torso);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.34, 0.3, 10), tunic);
  skirt.position.y = 0.76;
  skirt.castShadow = true;
  body.add(skirt);

  // Leather belt & brass buckle
  const beltMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.09, 10), belt);
  beltMesh.position.y = 0.88;
  body.add(beltMesh);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.06), brass);
  buckle.position.set(0, 0.88, 0.25);
  body.add(buckle);

  // Travel satchel
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.14), boot);
  satchel.position.set(0.28, 0.78, -0.05);
  satchel.rotation.z = -0.15;
  satchel.castShadow = true;
  body.add(satchel);

  const satchelClasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.16), brass);
  satchelClasp.position.set(0.28, 0.82, -0.05);
  body.add(satchelClasp);

  // Flowing cloak cape & shoulder wrap
  const mantle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.085, 8, 14), cloak);
  mantle.rotation.x = Math.PI / 2;
  mantle.position.y = 1.36;
  mantle.castShadow = true;
  body.add(mantle);

  const cloakGeo = new THREE.BoxGeometry(0.56, 0.78, 0.07);
  const cloakMesh = new THREE.Mesh(cloakGeo, cloak);
  cloakMesh.position.set(0, 1.0, -0.26);
  cloakMesh.rotation.x = 0.18;
  cloakMesh.castShadow = true;
  body.add(cloakMesh);

  // Arms (pivot at shoulder)
  const makeArm = (xOffset: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(xOffset, 1.3, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.48, 8), tunic);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    g.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 8), skin);
    hand.position.y = -0.5;
    g.add(hand);
    return g;
  };
  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  body.add(leftArm, rightArm);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 8), skin);
  neck.position.y = 0.03;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skin);
  skull.position.y = 0.24;
  skull.scale.set(0.96, 1.04, 0.98);
  skull.castShadow = true;
  head.add(skull);

  // Eyes & nose
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eye);
  leftEye.position.set(-0.08, 0.25, 0.21);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eye);
  rightEye.position.set(0.08, 0.25, 0.21);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 6), skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.21, 0.235);
  head.add(leftEye, rightEye, nose);

  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  const headwearGroup = new THREE.Group();
  head.add(headwearGroup);

  const rig: CharacterRig = {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cloak: cloakMesh,
    hairGroup,
    headwearGroup,
    materials: { skin, hair, tunic, cloak, boot, belt, brass, eye },
  };

  rebuildHairAndHeadwear(rig, custom);
  return rig;
}

function clearGroup(g: THREE.Group): void {
  while (g.children.length > 0) {
    const child = g.children[0];
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
    }
    g.remove(child);
  }
}

function rebuildHairAndHeadwear(rig: CharacterRig, custom: AvatarCustomization): void {
  clearGroup(rig.hairGroup);
  clearGroup(rig.headwearGroup);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    rig.materials.hair
  );
  cap.position.y = 0.27;
  rig.hairGroup.add(cap);

  if (custom.hairStyle === 'wavy') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.22), rig.materials.hair);
    back.position.set(0, 0.16, -0.14);
    rig.hairGroup.add(back);
  } else if (custom.hairStyle === 'tied') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), rig.materials.hair);
    bun.position.set(0, 0.25, -0.26);
    rig.hairGroup.add(bun);
  }

  if (custom.headwear === 'scarf') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.045, 8, 16), rig.materials.cloak);
    band.rotation.x = Math.PI / 2 - 0.1;
    band.position.y = 0.34;
    rig.headwearGroup.add(band);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.05), rig.materials.cloak);
    tail.position.set(-0.22, 0.2, -0.09);
    tail.rotation.z = -0.25;
    rig.headwearGroup.add(tail);
  } else if (custom.headwear === 'fez') {
    const fez = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 10), rig.materials.cloak);
    fez.position.y = 0.49;
    fez.castShadow = true;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.14, 6), rig.materials.brass);
    tassel.position.set(0.13, 0.5, 0.02);
    tassel.rotation.z = -0.45;
    rig.headwearGroup.add(fez, tassel);
  } else if (custom.headwear === 'hood') {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      rig.materials.cloak
    );
    hood.position.set(0, 0.26, -0.04);
    hood.rotation.x = -0.18;
    rig.headwearGroup.add(hood);
  }
}

export function updateCharacterRigColors(rig: CharacterRig, custom: AvatarCustomization): void {
  rig.materials.skin.color.set(custom.skinTone);
  rig.materials.hair.color.set(custom.hairColor);
  rig.materials.tunic.color.set(custom.tunicColor);
  rig.materials.cloak.color.set(custom.cloakColor);
  rig.materials.boot.color.set(custom.bootColor);
  rebuildHairAndHeadwear(rig, custom);
}

/**
 * Builds an NPC actor with a distinct quest indicator diamond above their head.
 */
export function createNpcGroup(
  npc: ZoneNpc,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; marker: THREE.Mesh; rig: CharacterRig } {
  const rig = createCharacterRig(
    {
      skinTone: npc.skinTone,
      hairColor: npc.hairColor,
      tunicColor: npc.robeColor,
      cloakColor: npc.accentColor,
      bootColor: '#423022',
      hairStyle: 'short',
      headwear: npc.headwear,
    },
    shadowTex
  );

  const markerGeo = new THREE.OctahedronGeometry(0.2, 0);
  const markerMat = new THREE.MeshStandardMaterial({
    color: '#e5b24d',
    emissive: '#9b6414',
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.72,
  });
  const marker = new THREE.Mesh(markerGeo, markerMat);
  marker.position.set(0, 2.35, 0);
  rig.root.add(marker);

  const y = groundHeightAt(npc.x, npc.z);
  rig.root.position.set(npc.x, y, npc.z);
  rig.root.rotation.y = npc.rotationY;

  return { group: rig.root, marker, rig };
}

/**
 * Builds composite 5-12 part architectural structures and landmarks with colliders.
 */
export function createBuildingGroup(
  b: ZoneBuilding,
  palette: ZonePalette,
  textures: ZoneTextureBundle
): { group: THREE.Group; colliders: ColliderBox[]; animated?: THREE.Object3D } {
  const g = new THREE.Group();
  const s = b.scale ?? 1;
  g.scale.setScalar(s);
  g.position.set(b.x, groundHeightAt(b.x, b.z), b.z);
  g.rotation.y = b.rotationY;

  const colliders: ColliderBox[] = [];
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.wallMap,
    bumpMap: textures.wallBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.trimColor,
    roughness: 0.62,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roofMap,
    roughness: 0.74,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: palette.wallSecondary,
    roughness: 0.88,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d9a452',
    roughness: 0.24,
    metalness: 0.88,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: b.accentColor ?? palette.roofColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#2d4b5a',
    roughness: 0.18,
    metalness: 0.35,
  });

  let animated: THREE.Object3D | undefined;

  if (b.kind === 'clock_fountain') {
    // Stepped octagonal base basin
    const step = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.75, 0.36, 8), stoneMat);
    step.position.y = 0.18;
    step.receiveShadow = true;
    g.add(step);

    const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.45, 0.9, 12), stoneMat);
    outerRim.position.y = 0.72;
    outerRim.castShadow = true;
    outerRim.receiveShadow = true;
    g.add(outerRim);

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: palette.waterColor,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.12, 20), waterMat);
    water.position.y = 1.12;
    g.add(water);

    // Tall central Babel Obelisk spire (iconic spawn vista landmark!)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.32, 2.4, 8), wallMat);
    plinth.position.y = 2.1;
    plinth.castShadow = true;
    g.add(plinth);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.05, 0.36, 8), brassMat);
    collar.position.y = 3.45;
    collar.castShadow = true;
    g.add(collar);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.92, 4.6, 4), wallMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 5.9;
    shaft.castShadow = true;
    g.add(shaft);

    const clockRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 16), brassMat);
    clockRing.position.y = 6.9;
    g.add(clockRing);

    const astrolabe = new THREE.Group();
    astrolabe.position.y = 8.95;
    const armA = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.055, 8, 18), brassMat);
    const armB = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 8, 18), brassMat);
    armB.rotation.y = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({
      color: '#46a8c4',
      emissive: '#1e5c72',
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.6,
    }));
    astrolabe.add(armA, armB, core);
    g.add(astrolabe);
    animated = astrolabe;

    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: 3.45 * s,
      height: 8 * s,
    });
  } else if (b.kind === 'stone_arch') {
    const pillarGeo = new THREE.BoxGeometry(1.7, 5.4, 1.7);
    const leftP = new THREE.Mesh(pillarGeo, wallMat);
    leftP.position.set(-3.4, 2.7, 0);
    leftP.castShadow = true;
    leftP.receiveShadow = true;
    const rightP = new THREE.Mesh(pillarGeo, wallMat);
    rightP.position.set(3.4, 2.7, 0);
    rightP.castShadow = true;
    rightP.receiveShadow = true;

    const baseL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 2.1), stoneMat);
    baseL.position.set(-3.4, 0.35, 0);
    const baseR = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 2.1), stoneMat);
    baseR.position.set(3.4, 0.35, 0);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.35, 2.0), stoneMat);
    lintel.position.set(0, 5.9, 0);
    lintel.castShadow = true;

    const crest = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 1.4), wallMat);
    crest.position.set(0, 6.95, 0);
    crest.castShadow = true;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.35, 2.35), roofMat);
    cap.position.set(0, 6.65, 0);

    const bannerL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.08), accentMat);
    bannerL.position.set(-3.4, 3.6, 0.92);
    const bannerR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.08), accentMat);
    bannerR.position.set(3.4, 3.6, 0.92);

    g.add(leftP, rightP, baseL, baseR, lintel, crest, cap, bannerL, bannerR);

    colliders.push(
      { id: `${b.id}_l`, kind: 'cylinder', x: b.x - 3.4 * s, z: b.z, halfW: 0, halfD: 0, radius: 1.05 * s, height: 6 },
      { id: `${b.id}_r`, kind: 'cylinder', x: b.x + 3.4 * s, z: b.z, halfW: 0, halfD: 0, radius: 1.05 * s, height: 6 }
    );
  } else if (b.kind === 'bakery_stall') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 2.6), stoneMat);
    base.position.set(0, 0.55, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 2.9), trimMat);
    counter.position.set(0, 1.18, 0);
    g.add(counter);

    // 4 timber posts
    const postGeo = new THREE.CylinderGeometry(0.11, 0.12, 3.2, 6);
    [[-2.35, -1.05], [2.35, -1.05], [-2.35, 1.05], [2.35, 1.05]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, trimMat);
      p.position.set(px, 2.1, pz);
      p.castShadow = true;
      g.add(p);
    });

    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.25, 3.7), accentMat);
    awning.position.set(0, 3.65, 0.15);
    awning.rotation.x = 0.16;
    awning.castShadow = true;
    g.add(awning);

    // Bread loaves on counter
    const loafMat = new THREE.MeshStandardMaterial({ color: '#c88844', roughness: 0.88, metalness: 0.0 });
    for (let i = -1; i <= 1; i++) {
      const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), loafMat);
      loaf.scale.set(1.3, 0.65, 0.9);
      loaf.position.set(i * 1.1, 1.4, 0.35);
      g.add(loaf);
    }

    // Domed clay oven at back
    const oven = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), wallMat);
    oven.position.set(-1.3, 1.2, -0.5);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.8, 8), stoneMat);
    chimney.position.set(-1.3, 2.5, -0.5);
    g.add(oven, chimney);

    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: 2.3 * s,
      height: 3.5,
    });
  } else if (b.kind === 'house_courtyard' || b.kind === 'house_tower') {
    const h = b.kind === 'house_tower' ? 6.6 : 4.4;
    const w = b.kind === 'house_tower' ? 5.6 : 6.8;
    const d = b.kind === 'house_tower' ? 5.4 : 6.2;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), stoneMat);
    plinth.position.y = 0.25;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = 0.5 + h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.3, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.5 + h + 1.1;
    roof.castShadow = true;
    g.add(roof);

    // Door jamb & recessed door
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.45, 0.28), stoneMat);
    doorFrame.position.set(0, 1.5, d / 2 + 0.08);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.15, 0.16), trimMat);
    door.position.set(0, 1.4, d / 2 + 0.18);
    g.add(doorFrame, door);

    // Windows with shutters
    [-1.95, 1.95].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.12), glassMat);
      win.position.set(wx, 2.75, d / 2 + 0.08);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.28), stoneMat);
      sill.position.set(wx, 2.18, d / 2 + 0.14);
      g.add(win, sill);
    });

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.75), stoneMat);
    chimney.position.set(w * 0.25, h + 1.5, -d * 0.2);
    g.add(chimney);

    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: Math.max(w, d) * 0.56 * s,
      height: h,
    });
  } else if (b.kind === 'library_hall') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.6, 6.2), stoneMat);
    base.position.y = 0.3;
    base.receiveShadow = true;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.2, 5.2), wallMat);
    hall.position.y = 2.7;
    hall.castShadow = true;
    hall.receiveShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), accentMat);
    dome.position.y = 4.8;
    dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 6), brassMat);
    finial.position.y = 7.7;

    [-2.1, 2.1].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 3.8, 10), stoneMat);
      col.position.set(cx, 2.5, 2.9);
      col.castShadow = true;
      g.add(col);
    });
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, 0.22), trimMat);
    door.position.set(0, 1.85, 2.62);

    g.add(base, hall, dome, finial, door);
    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: 3.9 * s,
      height: 7,
    });
  } else if (b.kind === 'market_awning') {
    const postGeo = new THREE.CylinderGeometry(0.09, 0.1, 2.9, 6);
    [[-2, -1.2], [2, -1.2], [-2, 1.2], [2, 1.2]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, trimMat);
      p.position.set(px, 1.45, pz);
      p.castShadow = true;
      g.add(p);
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.2, 3.1), accentMat);
    canopy.position.set(0, 2.95, 0);
    canopy.rotation.x = 0.12;
    canopy.castShadow = true;
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), trimMat);
    crate1.position.set(-0.9, 0.35, 0.1);
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), stoneMat);
    crate2.position.set(0.6, 0.3, -0.2);
    g.add(canopy, crate1, crate2);

    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: 1.5 * s,
      height: 3,
    });
  } else if (b.kind === 'well') {
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.95, 12), stoneMat);
    curb.position.y = 0.475;
    curb.castShadow = true;
    const darkWater = new THREE.Mesh(new THREE.CircleGeometry(0.9, 12), glassMat);
    darkWater.rotation.x = -Math.PI / 2;
    darkWater.position.y = 0.9;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 0.16), trimMat);
    postL.position.set(-1.02, 1.75, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 0.16), trimMat);
    postR.position.set(1.02, 1.75, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.95, 4), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 3.0;
    cap.castShadow = true;
    g.add(curb, darkWater, postL, postR, cap);

    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: 1.25 * s,
      height: 3,
    });
  } else if (b.kind === 'signpost') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.8, 8), trimMat);
    pole.position.y = 1.4;
    pole.castShadow = true;
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.3, 0.08), stoneMat);
    arm1.position.set(0.45, 2.35, 0);
    arm1.rotation.y = 0.25;
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.08), accentMat);
    arm2.position.set(-0.38, 1.9, 0.04);
    arm2.rotation.y = -0.5;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), brassMat);
    finial.position.y = 2.86;
    g.add(pole, arm1, arm2, finial);
    colliders.push({
      id: b.id,
      kind: 'cylinder',
      x: b.x,
      z: b.z,
      halfW: 0,
      halfD: 0,
      radius: 0.38 * s,
      height: 2.8,
    });
  }

  return { group: g, colliders, animated };
}

/**
 * Builds an interactive object with a subtle floating brass ring beacon.
 */
export function createInteractiveObjectGroup(
  obj: ZoneInteractiveObject,
  palette: ZonePalette,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; ring: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(obj.x, groundHeightAt(obj.x, obj.z), obj.z);
  g.rotation.y = obj.rotationY;
  g.add(makeContactShadow(shadowTex, 0.78));

  const stoneMat = new THREE.MeshStandardMaterial({ color: palette.wallSecondary, roughness: 0.85, metalness: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({ color: palette.trimColor, roughness: 0.65, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e0ad58',
    emissive: '#784c14',
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.85,
  });

  if (obj.kind === 'notice_board') {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), woodMat);
    postL.position.set(-0.75, 0.95, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), woodMat);
    postR.position.set(0.75, 0.95, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.14), woodMat);
    board.position.set(0, 1.35, 0);
    board.castShadow = true;
    const parchment = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.82, 0.16),
      new THREE.MeshStandardMaterial({ color: '#f1e5ce', roughness: 0.92 })
    );
    parchment.position.set(0, 1.35, 0.01);
    g.add(postL, postR, board, parchment);
  } else if (obj.kind === 'bread_basket') {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.68, 8), woodMat);
    stand.position.y = 0.34;
    stand.castShadow = true;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.38, 0.36, 10), new THREE.MeshStandardMaterial({ color: '#a87d43', roughness: 0.9 }));
    basket.position.y = 0.84;
    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), new THREE.MeshStandardMaterial({ color: '#ca8940', roughness: 0.85 }));
    loaf.scale.set(1.2, 0.7, 0.95);
    loaf.position.y = 1.02;
    g.add(stand, basket, loaf);
  } else if (obj.kind === 'village_gate') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.64, 1.15, 8), stoneMat);
    plinth.position.y = 0.575;
    plinth.castShadow = true;
    const compass = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), brassMat);
    compass.position.y = 1.55;
    g.add(plinth, compass);
  } else {
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, 0.46), stoneMat);
    pedestal.position.y = 0.525;
    pedestal.castShadow = true;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.1), brassMat);
    plaque.position.set(0, 1.08, 0.08);
    plaque.rotation.x = -0.35;
    g.add(pedestal, plaque);
  }

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.045, 6, 24), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  g.add(ring);

  return { group: g, ring };
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates high-performance InstancedMesh prop clusters with per-instance
 * scale (+/-15%) and color tint variation.
 */
export function createInstancedCluster(
  cluster: ZonePropCluster,
  palette: ZonePalette,
  isLowQuality: boolean
): { group: THREE.Group; colliders: ColliderBox[] } {
  const g = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const rand = seededRand(cluster.seed);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const transforms: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
  if (cluster.positions && cluster.positions.length > 0) {
    for (const p of cluster.positions) {
      transforms.push({
        x: p.x,
        z: p.z,
        scale: p.scale ?? 1,
        rotY: p.rotY ?? rand() * Math.PI * 2,
      });
    }
  }

  const densityMultiplier = isLowQuality ? 0.55 : 1.0;
  const targetCount = Math.max(transforms.length, Math.round(cluster.count * densityMultiplier));
  let attempts = 0;
  while (transforms.length < targetCount && attempts < targetCount * 8) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const dist =
      cluster.minRadiusFromCenter +
      Math.sqrt(rand()) * (cluster.areaRadius - cluster.minRadiusFromCenter);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    // Keep north/south road corridors open
    if (Math.abs(x) < 4.5 && Math.abs(z) < 28) continue;
    transforms.push({ x, z, scale: 0.85 + rand() * 0.3, rotY: rand() * Math.PI * 2 });
  }

  const count = transforms.length;
  if (count === 0) return { group: g, colliders };

  if (cluster.type === 'tree_olive') {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 2.2, 6);
    trunkGeo.translate(0, 1.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b5139', roughness: 0.92 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    trunks.castShadow = true;

    const crownGeo = new THREE.DodecahedronGeometry(1.55, 0);
    crownGeo.scale(1.18, 0.78, 1.12);
    crownGeo.translate(0, 2.75, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
    crowns.castShadow = true;

    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);

      color.set(palette.foliagePrimary).lerp(new THREE.Color(palette.foliageSecondary), rand());
      crowns.setColorAt(i, color);
      if (Math.hypot(t.x, t.z) < 25) {
        colliders.push({
          id: `${cluster.id}_${i}`,
          kind: 'cylinder',
          x: t.x,
          z: t.z,
          halfW: 0,
          halfD: 0,
          radius: 0.42 * t.scale,
          height: 3,
        });
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    g.add(trunks, crowns);
  } else if (cluster.type === 'tree_cypress') {
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.6, 6);
    trunkGeo.translate(0, 0.8, 0);
    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: '#5c4430', roughness: 0.92 }),
      count
    );
    const crownGeo = new THREE.ConeGeometry(0.88, 5.4, 7);
    crownGeo.translate(0, 3.8, 0);
    const crowns = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      count
    );
    crowns.castShadow = true;

    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale * (0.92 + rand() * 0.25), t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      color.set('#375639').lerp(new THREE.Color(palette.foliagePrimary), rand() * 0.65);
      crowns.setColorAt(i, color);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    g.add(trunks, crowns);
  } else if (cluster.type === 'rock') {
    const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
    rockGeo.translate(0, 0.42, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
    const mesh = new THREE.InstancedMesh(rockGeo, rockMat, count);
    mesh.receiveShadow = true;

    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(rand() * 0.4, t.rotY, rand() * 0.4);
      dummy.scale.set(t.scale * (0.9 + rand() * 0.6), t.scale * (0.55 + rand() * 0.45), t.scale * (0.9 + rand() * 0.5));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(palette.wallSecondary).multiplyScalar(0.75 + rand() * 0.25);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  } else if (cluster.type === 'bush') {
    const bushGeo = new THREE.IcosahedronGeometry(0.62, 0);
    bushGeo.scale(1.2, 0.72, 1.15);
    bushGeo.translate(0, 0.34, 0);
    const mesh = new THREE.InstancedMesh(
      bushGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
      count
    );
    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(palette.foliageSecondary).lerp(new THREE.Color(palette.foliagePrimary), rand());
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  } else if (cluster.type === 'flower') {
    const geo = new THREE.SphereGeometry(0.14, 6, 5);
    geo.translate(0, 0.16, 0);
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }),
      count
    );
    const petals = ['#e9c46a', '#e76f51', '#f4f1de', '#90be6d', '#e5989b'];
    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(0.8 + rand() * 0.5);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(petals[Math.floor(rand() * petals.length)]);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  } else if (cluster.type === 'lantern_post') {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.085, 2.9, 6);
    poleGeo.translate(0, 1.45, 0);
    const poles = new THREE.InstancedMesh(
      poleGeo,
      new THREE.MeshStandardMaterial({ color: '#3b322b', roughness: 0.42, metalness: 0.65 }),
      count
    );
    const glowGeo = new THREE.BoxGeometry(0.26, 0.34, 0.26);
    glowGeo.translate(0, 2.95, 0);
    const glows = new THREE.InstancedMesh(
      glowGeo,
      new THREE.MeshStandardMaterial({
        color: '#ffe0a3',
        emissive: '#f5a945',
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
      count
    );
    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      glows.setMatrixAt(i, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    glows.computeBoundingSphere();
    g.add(poles, glows);
  } else if (cluster.type === 'amphora') {
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.18, 0.05),
      new THREE.Vector2(0.32, 0.42),
      new THREE.Vector2(0.14, 0.72),
      new THREE.Vector2(0.2, 0.88),
    ];
    const geo = new THREE.LatheGeometry(pts, 10);
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
      count
    );
    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set('#b86843').multiplyScalar(0.85 + rand() * 0.25);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  } else if (cluster.type === 'bench') {
    const seatGeo = new THREE.BoxGeometry(2.1, 0.14, 0.56);
    seatGeo.translate(0, 0.5, 0);
    const seats = new THREE.InstancedMesh(
      seatGeo,
      new THREE.MeshStandardMaterial({ color: '#7a5436', roughness: 0.72 }),
      count
    );
    const legGeo = new THREE.BoxGeometry(1.75, 0.44, 0.46);
    legGeo.translate(0, 0.22, 0);
    const legs = new THREE.InstancedMesh(
      legGeo,
      new THREE.MeshStandardMaterial({ color: palette.wallSecondary, roughness: 0.88 }),
      count
    );
    transforms.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z);
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      seats.setMatrixAt(i, dummy.matrix);
      legs.setMatrixAt(i, dummy.matrix);
      colliders.push({
        id: `${cluster.id}_${i}`,
        kind: 'cylinder',
        x: t.x,
        z: t.z,
        halfW: 0,
        halfD: 0,
        radius: 0.85 * t.scale,
        height: 0.65,
      });
    });
    seats.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    seats.computeBoundingSphere();
    legs.computeBoundingSphere();
    g.add(seats, legs);
  }

  return { group: g, colliders };
}
