import * as THREE from 'three';
import { WorldLightAnchor } from '../data/types';
import { TreeSystem } from './OrganicNature';
import { getWorldTextures } from './ProceduralTextures';
import { ObstacleCircle, SHRINE_POS } from './WorldBuilder';

/**
 * Grand Obsidian Sanctuary Complex (Reference 3 dramatically expanded!):
 * - Cobblestone elevated courtyard with crisp textured paving
 * - Main Gothic-Feudal Sanctuary Cathedral Hall (shingle roof, twin spires, 5 large glowing amber lattice windows)
 * - Blacksmith Forge Pavilion (glowing furnace, anvil, weapon rack!)
 * - Companion Horse Stables (timber shelter, hay bales, water trough!)
 * - Extended wrought-iron fence with glowing gold-capped lantern posts & stone entry arch
 * - Iconic gnarled sage-turquoise canopy trees & glowing Class Shrine
 */
export function buildSanctuaryZone(
  obstacles: ObstacleCircle[],
  treeSystem: TreeSystem
): {
  group: THREE.Group;
  shrineOrb: THREE.Mesh;
  lightAnchors: WorldLightAnchor[];
} {
  const group = new THREE.Group();
  const lightAnchors: WorldLightAnchor[] = [];
  const textures = getWorldTextures();
  const baseY = 2.0;
  const cx = 36;
  const cz = -30;

  const cobbleMat = new THREE.MeshStandardMaterial({
    color: 0xcad8ed,
    map: textures.cobblestone,
    roughness: 0.78,
    metalness: 0.12,
    emissive: 0x3e4d66,
    emissiveIntensity: 0.36,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    color: 0xcad9f0,
    map: textures.stoneBrick,
    roughness: 0.74,
    metalness: 0.16,
    emissive: 0x455673,
    emissiveIntensity: 0.40,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xc4d8f7,
    map: textures.shingleRoof,
    roughness: 0.58,
    metalness: 0.28,
    emissive: 0x4a618a,
    emissiveIntensity: 0.48,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe094,
    map: textures.amberWindow,
    emissive: 0xd98f2e,
    emissiveMap: textures.amberWindow,
    emissiveIntensity: 1.45,
    roughness: 0.24,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0x6a74ad,
    roughness: 0.42,
    metalness: 0.65,
  });
  const fenceMat = new THREE.MeshStandardMaterial({
    color: 0x7079bd,
    roughness: 0.42,
    metalness: 0.68,
  });
  const goldCapMat = new THREE.MeshStandardMaterial({
    color: 0xf7c966,
    emissive: 0xd98f2b,
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xd9b89c,
    map: textures.timberWood,
    roughness: 0.76,
    emissive: 0x523b28,
    emissiveIntensity: 0.38,
  });

  // 1. Broad Cobblestone Terrace Deck
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(36.0, 0.4, 34.0), cobbleMat);
  terrace.position.set(cx, baseY - 0.12, cz + 1.0);
  group.add(terrace);

  // 2. Main Grand Sanctuary Cathedral Hall (Reference 3!)
  const hallGroup = new THREE.Group();
  hallGroup.position.set(cx + 1.0, baseY, cz - 7.5);

  const hallW = 22.0;
  const hallH = 6.8;
  const hallD = 9.2;

  const hallBody = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH, hallD), stoneWallMat);
  hallBody.position.y = hallH / 2;
  hallGroup.add(hallBody);

  // Steep pitched shingle roof + decorative ridge spine
  const roofGeo = new THREE.CylinderGeometry(0.18, 7.2, hallW + 2.2, 4, 1);
  roofGeo.rotateZ(Math.PI / 2);
  roofGeo.rotateX(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set(1.0, 0.88, 1.08);
  roof.position.y = hallH + 2.65;
  hallGroup.add(roof);

  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(hallW + 2.6, 0.45, 0.45), goldCapMat);
  ridgeBeam.position.y = hallH + 5.75;
  hallGroup.add(ridgeBeam);

  // Twin gothic flanking bell spires
  for (const sx of [-hallW / 2 - 1.2, hallW / 2 + 1.2]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 10.5, 3.2), stoneWallMat);
    tower.position.set(sx, 5.25, 1.2);
    hallGroup.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.8, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(sx, 12.8, 1.2);
    hallGroup.add(spire);
    const towerWin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.25), windowGlowMat);
    towerWin.position.set(sx, 7.5, 2.85);
    hallGroup.add(towerWin);
  }

  // 5 Large Glowing Arched Amber Windows + Buttresses + Iron Crosses
  for (let i = 0; i < 5; i++) {
    const wx = -7.6 + i * 3.8;
    const winBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 0.28), windowGlowMat);
    winBox.position.set(wx, 2.85, hallD / 2 + 0.06);
    hallGroup.add(winBox);

    const winArch = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.28, 12), windowGlowMat);
    winArch.rotation.x = Math.PI / 2;
    winArch.position.set(wx, 4.35, hallD / 2 + 0.06);
    hallGroup.add(winArch);

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 0.36), mullionMat);
    vBar.position.set(wx, 3.35, hallD / 2 + 0.1);
    hallGroup.add(vBar);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 0.36), mullionMat);
    hBar.position.set(wx, 3.05, hallD / 2 + 0.1);
    hallGroup.add(hBar);

    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.85, hallH + 0.6, 1.2), stoneWallMat);
    buttress.position.set(wx - 1.9, hallH / 2, hallD / 2 + 0.28);
    hallGroup.add(buttress);
  }
  const lastButtress = new THREE.Mesh(new THREE.BoxGeometry(0.85, hallH + 0.6, 1.2), stoneWallMat);
  lastButtress.position.set(9.5, hallH / 2, hallD / 2 + 0.28);
  hallGroup.add(lastButtress);

  // Warm sanctuary interior spill light anchors for fixed LightPool
  for (const lx of [-6.0, 0.0, 6.0]) {
    lightAnchors.push({
      x: cx + 1.0 + lx,
      y: baseY + 4.2,
      z: cz - 7.5 + hallD / 2 + 3.4,
      color: 0xffb858,
      intensity: 15,
      distance: 24,
      phase: lx,
    });
  }
  group.add(hallGroup);

  for (let ox = cx - 10; ox <= cx + 12; ox += 3.2) {
    obstacles.push({ x: ox, z: cz - 7.5, radius: 4.5 });
  }

  // 3. Blacksmith Forge Pavilion (East wing of Sanctuary Courtyard)
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(cx + 12.2, baseY, cz + 6.5);
  const forgeFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 6.2), stoneWallMat);
  forgeGroup.add(forgeFloor);
  for (const px of [-3.0, 3.0]) {
    for (const pz of [-2.7, 2.7]) {
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), timberMat);
      colMesh.position.set(px, 2.1, pz);
      forgeGroup.add(colMesh);
    }
  }
  const forgeRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), roofMat);
  forgeRoof.rotation.y = Math.PI / 4;
  forgeRoof.position.y = 5.2;
  forgeGroup.add(forgeRoof);

  // Glowing forge furnace & anvil
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 1.6), stoneWallMat);
  hearth.position.set(1.2, 0.9, -1.6);
  forgeGroup.add(hearth);
  const coals = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.7, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xff9442, emissive: 0xff5a1a, emissiveIntensity: 1.8 })
  );
  coals.position.set(1.2, 1.15, -0.78);
  forgeGroup.add(coals);
  const anvil = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.75, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x8ea0b5, metalness: 0.85, roughness: 0.3 })
  );
  anvil.position.set(-0.8, 0.48, 0.5);
  forgeGroup.add(anvil);
  lightAnchors.push({
    x: cx + 12.2 + 0.8,
    y: baseY + 2.2,
    z: cz + 6.5,
    color: 0xff7728,
    intensity: 13,
    distance: 16,
    phase: 1.7,
  });
  group.add(forgeGroup);
  obstacles.push({ x: cx + 12.2, z: cz + 6.5, radius: 3.4 });

  // 4. Companion Horse Stables (West-North edge of Sanctuary Courtyard)
  const stableGroup = new THREE.Group();
  stableGroup.position.set(cx - 12.0, baseY, cz + 4.5);
  const stableRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 7.6), roofMat);
  stableRoof.position.y = 3.8;
  stableRoof.rotation.z = 0.16;
  stableGroup.add(stableRoof);
  for (const px of [-2.9, 2.9]) {
    for (const pz of [-3.3, 0, 3.3]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 0.32), timberMat);
      post.position.set(px, 1.9, pz);
      stableGroup.add(post);
    }
  }
  // Golden hay bales & water trough
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd4ad54, roughness: 0.9 });
  for (let h = 0; h < 3; h++) {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.0), hayMat);
    bale.position.set(-1.6, 0.42 + (h === 2 ? 0.85 : 0), -1.8 + (h % 2) * 1.2);
    stableGroup.add(bale);
  }
  const trough = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 2.4), timberMat);
  trough.position.set(1.8, 0.3, 1.4);
  stableGroup.add(trough);
  group.add(stableGroup);
  obstacles.push({ x: cx - 12.0, z: cz + 4.5, radius: 3.2 });

  // 5. Wrought-Iron Terrace Fence with Glowing Gold Lantern Posts (Reference 3 foreground!)
  const fenceZ = cz + 14.5;
  for (let i = 0; i < 10; i++) {
    // Open western gateway around x=20..26 for smooth horse riding
    const fx = 24.5 + i * 3.1;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 0.32), fenceMat);
    post.position.set(fx, baseY + 1.05, fenceZ);
    group.add(post);

    const lanternCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), goldCapMat);
    lanternCap.position.set(fx, baseY + 2.32, fenceZ);
    group.add(lanternCap);

    if (i < 9) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.16), fenceMat);
      topRail.position.set(fx + 1.55, baseY + 1.65, fenceZ);
      group.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 0.14), fenceMat);
      midRail.position.set(fx + 1.55, baseY + 0.78, fenceZ);
      group.add(midRail);

      for (let p = 1; p <= 4; p++) {
        const picket = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.65, 0.09), fenceMat);
        picket.position.set(fx + p * 0.62, baseY + 0.88, fenceZ);
        group.add(picket);
      }
    }
    obstacles.push({ x: fx, z: fenceZ, radius: 0.6 });
  }

  // Stone Courtyard Entry Archway at western entrance
  const archX = 20.5;
  const archZ = -19.5;
  for (const dz of [-3.4, 3.4]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.2, 1.2), stoneWallMat);
    p.position.set(archX, baseY + 2.6, archZ + dz);
    group.add(p);
    obstacles.push({ x: archX, z: archZ + dz, radius: 0.9 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 8.6), stoneWallMat);
  lintel.position.set(archX, baseY + 5.4, archZ);
  group.add(lintel);

  // 6. Iconic Sage-Turquoise Gnarled Sanctuary Trees (Reference 3 left corner!)
  treeSystem.addTree(cx - 14.5, baseY, cz - 5.5, 1.55, 'sage', 8801);
  obstacles.push({ x: cx - 14.5, z: cz - 5.5, radius: 1.3 });

  treeSystem.addTree(cx + 14.5, baseY, cz - 4.5, 1.4, 'sage', 8802);
  obstacles.push({ x: cx + 14.5, z: cz - 4.5, radius: 1.2 });

  // 7. Interactive Class & Gear Shrine Pedestal
  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(SHRINE_POS.x, baseY, SHRINE_POS.z);

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 0.38, 8), stoneWallMat);
  dais.position.y = 0.19;
  shrineGroup.add(dais);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.15, 1.35, 8), stoneWallMat);
  pedestal.position.y = 0.95;
  shrineGroup.add(pedestal);

  const shrineOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe8a8,
      emissive: 0xe8a84a,
      emissiveIntensity: 1.5,
    })
  );
  shrineOrb.position.y = 2.4;
  shrineGroup.add(shrineOrb);

  lightAnchors.push({
    x: SHRINE_POS.x,
    y: baseY + 2.6,
    z: SHRINE_POS.z,
    color: 0xf0b552,
    intensity: 11,
    distance: 16,
    phase: 2.3,
  });
  group.add(shrineGroup);
  obstacles.push({ x: SHRINE_POS.x, z: SHRINE_POS.z, radius: 1.35 });

  return { group, shrineOrb, lightAnchors };
}
