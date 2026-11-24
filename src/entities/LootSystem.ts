import * as THREE from 'three';
import { BOSS_LOOT_TABLE, ITEMS_CATALOG, NORMAL_LOOT_TABLE } from '../data/items';
import { Rarity } from '../data/types';
import { getEntityGroundY, VILLAGE_POS } from '../world/WorldBuilder';

export interface LootDrop {
  id: string;
  itemId: string;
  pos: THREE.Vector3;
  mesh: THREE.Group;
}

const RARITY_COLOR: Record<Rarity, number> = {
  common: 0xc2d0de,
  uncommon: 0x62cf7d,
  rare: 0x72adff,
  epic: 0xf5ba54,
  legendary: 0xff654a,
};

export class LootSystem {
  public root: THREE.Group;
  public drops: LootDrop[] = [];
  private nextId = 1;

  constructor() {
    this.root = new THREE.Group();
    // Hand-placed exploration treasures across the expanded 6-zone world
    this.spawnItemDrop('samurai_kabuto', new THREE.Vector3(-25.5, 0, -25.0)); // Near Waterfall Torii
    this.spawnItemDrop('samurai_naginata', new THREE.Vector3(VILLAGE_POS.x + 1, 0, VILLAGE_POS.z - 2)); // Torii Village
    this.spawnItemDrop('knight_halo_crown', new THREE.Vector3(52, 0, 14)); // Near Ruined Watchtower
  }

  public spawnDropFromEnemy(pos: THREE.Vector3, isBoss: boolean): string {
    const table = isBoss ? BOSS_LOOT_TABLE : NORMAL_LOOT_TABLE;
    const itemId = table[Math.floor(Math.random() * table.length)];
    // Spread slightly so multiple loot orbs don't stack identically on one pixel
    const offset = new THREE.Vector3((Math.random() - 0.5) * 1.8, 0, (Math.random() - 0.5) * 1.8);
    this.spawnItemDrop(itemId, pos.clone().add(offset));
    return itemId;
  }

  public spawnItemDrop(itemId: string, pos: THREE.Vector3): void {
    const item = ITEMS_CATALOG[itemId];
    if (!item) return;

    const color = RARITY_COLOR[item.rarity];
    const g = new THREE.Group();

    const chest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.8,
        roughness: 0.22,
      })
    );
    chest.position.y = 0.85;
    g.add(chest);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 16),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.24, 3.6, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = 1.8;
    g.add(beam);

    const y = getEntityGroundY(pos.x, pos.z);
    const dropPos = new THREE.Vector3(pos.x, y, pos.z);
    g.position.copy(dropPos);
    this.root.add(g);

    this.drops.push({
      id: `loot-${this.nextId++}`,
      itemId,
      pos: dropPos,
      mesh: g,
    });
  }

  public pickupNearby(playerPos: THREE.Vector3, radius = 4.4): string[] {
    const picked: string[] = [];
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.pos.distanceTo(playerPos) <= radius) {
        picked.push(d.itemId);
        this.root.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }
    return picked;
  }

  public countNearby(playerPos: THREE.Vector3, radius = 4.4): number {
    let count = 0;
    for (const d of this.drops) {
      if (d.pos.distanceTo(playerPos) <= radius) count++;
    }
    return count;
  }

  /**
   * Returns only the single closest loot orb (plus count of stacked nearby drops)
   * so we never clutter the center of the screen with 15 overlapping green text labels!
   */
  public getPrimaryVisibleDrop(
    playerPos: THREE.Vector3,
    maxDist = 8.5
  ): { drop: LootDrop; extraCount: number } | null {
    let closest: LootDrop | null = null;
    let bestDist = maxDist;
    let totalNear = 0;

    for (const d of this.drops) {
      const dist = d.pos.distanceTo(playerPos);
      if (dist <= maxDist) {
        totalNear++;
        if (dist < bestDist) {
          bestDist = dist;
          closest = d;
        }
      }
    }
    if (!closest) return null;
    return { drop: closest, extraCount: Math.max(0, totalNear - 1) };
  }

  public update(time: number): void {
    for (const d of this.drops) {
      const orb = d.mesh.children[0];
      if (orb) {
        orb.rotation.y = time * 2.2;
        orb.position.y = 0.85 + Math.sin(time * 3.4 + d.pos.x) * 0.18;
      }
    }
  }
}
