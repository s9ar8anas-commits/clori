import * as THREE from 'three';
import { ZoneDefinition, ZoneInteractiveObject, ZoneNpc } from '../types/curriculum';
import { ColliderBox } from '../types/game';
import { groundHeightAt } from './collision';
import {
  CharacterRig,
  createBuildingGroup,
  createInstancedCluster,
  createInteractiveObjectGroup,
  createNpcGroup,
} from './models';
import { createZoneTextures, ZoneTextureBundle } from './proceduralTextures';

export interface LoadedNpcActor {
  data: ZoneNpc;
  group: THREE.Group;
  marker: THREE.Mesh;
  rig: CharacterRig;
}

export interface LoadedObjectActor {
  data: ZoneInteractiveObject;
  group: THREE.Group;
  ring: THREE.Mesh;
}

export interface LoadedZoneHandle {
  zone: ZoneDefinition;
  group: THREE.Group;
  textures: ZoneTextureBundle;
  colliders: ColliderBox[];
  npcs: LoadedNpcActor[];
  objects: LoadedObjectActor[];
  animatedObjects: THREE.Object3D[];
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  dispose: () => void;
}

function disposeObjectResources(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();

  root.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.InstancedMesh) {
      if (node.geometry && !seenGeo.has(node.geometry)) {
        seenGeo.add(node.geometry);
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (m && !seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
}

/**
 * Single-zone streaming loader & disposer.
 * Builds only the active zone's terrain, sky dome, lighting rig, buildings,
 * instanced props, NPCs, and interactive objects. Calling dispose() cleanly
 * releases all GPU buffers, materials, and CanvasTextures before switching zones.
 */
export function loadZoneIntoScene(
  scene: THREE.Scene,
  zone: ZoneDefinition,
  options: {
    isLowQuality: boolean;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
  }
): LoadedZoneHandle {
  const group = new THREE.Group();
  group.name = `zone_${zone.id}`;

  const { palette } = zone;
  const textures = createZoneTextures(palette, options.maxAnisotropy);
  const colliders: ColliderBox[] = [];
  const npcs: LoadedNpcActor[] = [];
  const objects: LoadedObjectActor[] = [];
  const animatedObjects: THREE.Object3D[] = [];

  // Horizon-matched fog & background
  scene.background = new THREE.Color(palette.skyHorizon);
  scene.fog = new THREE.Fog(palette.fogColor, palette.fogNear, palette.fogFar);

  // Sky Dome
  const skyGeo = new THREE.SphereGeometry(140, 20, 14);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyMap,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Warm / Cool lighting rig (<= 1 shadow caster)
  const hemiLight = new THREE.HemisphereLight(
    palette.hemiSkyColor,
    palette.hemiGroundColor,
    palette.hemiIntensity
  );
  hemiLight.position.set(0, 40, 0);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(palette.sunColor, palette.sunIntensity);
  sunLight.position.set(28, 42, 22);
  sunLight.castShadow = !options.isLowQuality && !options.isSoftwareGl;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.camera.left = -36;
  sunLight.shadow.camera.right = 36;
  sunLight.shadow.camera.top = 36;
  sunLight.shadow.camera.bottom = -36;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight);

  // Subtle cool rim light from opposite side for depth
  const rimLight = new THREE.DirectionalLight('#b7d5ec', 0.45);
  rimLight.position.set(-24, 18, -28);
  group.add(rimLight);

  // Terrain mesh extending naturally into valley hills
  const segs = options.isLowQuality ? 28 : 44;
  const extent = zone.terrainExtent;
  const terrainGeo = new THREE.PlaneGeometry(extent, extent, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.groundMap,
    bumpMap: options.isLowQuality ? null : textures.groundBump,
    bumpScale: 0.06,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Central cobblestone courtyard plaza (offset Y >= 0.025 to prevent Z-fighting)
  const plazaGeo = new THREE.CircleGeometry(14.8, 32);
  plazaGeo.rotateX(-Math.PI / 2);
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.plazaMap,
    bumpMap: options.isLowQuality ? null : textures.plazaBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Straight cobbled paths linking plaza to spawn (south) and Market Gate (north)
  const roadMat = plazaMat.clone();
  const northSouthRoad = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 44), roadMat);
  northSouthRoad.rotation.x = -Math.PI / 2;
  northSouthRoad.position.set(0, 0.032, -1.5);
  northSouthRoad.receiveShadow = true;
  group.add(northSouthRoad);

  const westEastRoad = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.6), roadMat);
  westEastRoad.rotation.x = -Math.PI / 2;
  westEastRoad.position.set(0, 0.031, 2.0);
  westEastRoad.receiveShadow = true;
  group.add(westEastRoad);

  // Outer stone curb border around central courtyard
  const curbGeo = new THREE.TorusGeometry(14.85, 0.24, 6, 36);
  curbGeo.rotateX(Math.PI / 2);
  const curbMat = new THREE.MeshStandardMaterial({
    color: palette.wallSecondary,
    roughness: 0.9,
  });
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.y = 0.08;
  group.add(curb);

  // Buildings & tall landmark
  for (const b of zone.buildings) {
    const built = createBuildingGroup(b, palette, textures);
    group.add(built.group);
    colliders.push(...built.colliders);
    if (built.animated) animatedObjects.push(built.animated);
  }

  // Instanced prop clusters (trees, rocks, bushes, flowers, lanterns, amphoras, benches)
  for (const cluster of zone.propClusters) {
    const built = createInstancedCluster(cluster, palette, options.isLowQuality);
    group.add(built.group);
    colliders.push(...built.colliders);
  }

  // NPCs
  for (const npc of zone.npcs) {
    const actor = createNpcGroup(npc, textures.contactShadow);
    group.add(actor.group);
    npcs.push({
      data: npc,
      group: actor.group,
      marker: actor.marker,
      rig: actor.rig,
    });
    colliders.push({
      id: `npc_col_${npc.id}`,
      kind: 'cylinder',
      x: npc.x,
      z: npc.z,
      halfW: 0,
      halfD: 0,
      radius: 0.55,
      height: 1.9,
    });
  }

  // Interactive objects
  for (const obj of zone.objects) {
    const actor = createInteractiveObjectGroup(obj, palette, textures.contactShadow);
    group.add(actor.group);
    objects.push({
      data: obj,
      group: actor.group,
      ring: actor.ring,
    });
    colliders.push({
      id: `obj_col_${obj.id}`,
      kind: 'cylinder',
      x: obj.x,
      z: obj.z,
      halfW: 0,
      halfD: 0,
      radius: 0.65,
      height: 1.2,
    });
  }

  scene.add(group);

  return {
    zone,
    group,
    textures,
    colliders,
    npcs,
    objects,
    animatedObjects,
    sunLight,
    hemiLight,
    dispose: () => {
      scene.remove(group);
      disposeObjectResources(group);
      textures.dispose();
    },
  };
}
