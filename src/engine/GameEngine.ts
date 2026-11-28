import * as THREE from 'three';
import { CLASS_PRESETS, getNextClassId } from '../data/classes';
import { ITEMS_CATALOG } from '../data/items';
import { SKILLS_CATALOG } from '../data/skills';
import { FloatingDamage, MinimapEntity, ProjectedLabel, WorldLightAnchor } from '../data/types';
import { CharacterRig } from '../entities/CharacterRig';
import { EnemyEntity, EnemyManager } from '../entities/EnemyManager';
import { HorseRig } from '../entities/HorseRig';
import { LootSystem } from '../entities/LootSystem';
import { SkillVfxSystem } from '../entities/SkillVfxSystem';
import { gameStore } from '../state/gameStore';
import { GrassField } from '../world/GrassField';
import { SakuraPetalSystem, TreeSystem } from '../world/OrganicNature';
import { buildSanctuaryZone } from '../world/SanctuaryZone';
import { AnimatedFlame, buildVillageAndRuins } from '../world/VillageAndRuins';
import { WaterfallSystem } from '../world/WaterfallSystem';
import {
  buildTerrainAndProps,
  CITY_POS,
  getEntityGroundY,
  getZoneName,
  HORSE_SPAWN,
  isInWater,
  ObstacleCircle,
  PLAYER_SPAWN,
  RUINS_POS,
  SAKURA_GROVE_POS,
  SHOGUN_ALTAR_POS,
  SHRINE_POS,
  VILLAGE_POS,
  WATERFALL_POS,
  WORLD_LIMIT,
} from '../world/WorldBuilder';
import { createAsciiGlyphAtlas } from './AsciiGlyphAtlas';
import { AsciiPostProcessor } from './AsciiPostShader';
import { SoundEngine } from './SoundEngine';
import { WaterReflectionSystem } from './WaterReflection';

interface ActiveDamageText {
  id: number;
  text: string;
  worldPos: THREE.Vector3;
  kind: FloatingDamage['kind'];
  age: number;
}

export type ZoneWaypointId =
  | 'waterfall'
  | 'lake'
  | 'sakura'
  | 'sanctuary'
  | 'village'
  | 'city'
  | 'arena'
  | 'shogun'
  | 'cave'
  | 'spider';

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private asciiPost: AsciiPostProcessor;
  private water: WaterReflectionSystem;
  private waterfall: WaterfallSystem;
  private grass: GrassField;
  private treeSystem: TreeSystem;
  private sakuraPetals: SakuraPetalSystem;
  private updateOuterFlora: (time: number) => void;
  private sound: SoundEngine;

  private playerRig: CharacterRig;
  private horseRig: HorseRig;
  private enemies: EnemyManager;
  private vfx: SkillVfxSystem;
  private loot: LootSystem;
  private shrineOrb: THREE.Mesh;
  private flames: AnimatedFlame[];
  private obstacles: ObstacleCircle[];
  private playerLight: THREE.PointLight;
  private playerRimLight: THREE.PointLight;
  private vfxLight: THREE.PointLight;
  private worldLightPool: THREE.PointLight[] = [];
  private lightAnchors: WorldLightAnchor[] = [];
  private closeUpMode = false;

  private playerPos = PLAYER_SPAWN.clone();
  private playerYaw = Math.PI * 0.85;
  private horsePos = HORSE_SPAWN.clone();
  private horseYaw = 0.65;
  private isMounted = false;
  private horseSummoned = false;
  private autoMountOnArrive = false;

  private keys = new Set<string>();
  private virtualMove = { x: 0, z: 0 };
  private cameraAzimuth = 0.14;
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private cameraTarget = new THREE.Vector3();
  private cameraShake = 0;

  private attackTimer = 0;
  private attackDuration = 0.35;
  private attackStyle: 'slash' | 'spin' | 'cast' | 'charge' = 'slash';
  private basicAttackCooldown = 0;
  private stepRippleTimer = 0;
  private idleRippleTimer = 0;
  private horseRippleTimer = 0;
  private uiSyncTimer = 0;
  private regenTimer = 0;
  private selectedEnemyId: string | null = null;
  private damageTexts: ActiveDamageText[] = [];
  private nextDamageId = 1;
  private consecratePools: { pos: THREE.Vector3; remaining: number; tickTimer: number }[] = [];

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x04060a, 1);
    this.renderer.localClippingEnabled = true;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070d);
    this.scene.fog = new THREE.FogExp2(0x04070d, 0.0064);

    // Restored isometric 3/4 MMORPG perspective camera
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.5, 290);

    // Balanced Chiaroscuro Moonlight Lighting with readable midtones in Ruins & Monster Lairs
    const hemi = new THREE.HemisphereLight(0x9bc0ed, 0x34445e, 1.25);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xeef6ff, 1.78);
    moonDir.position.set(-32, 46, 28);
    this.scene.add(moonDir);

    const rimDir = new THREE.DirectionalLight(0x90b9eb, 0.78);
    rimDir.position.set(32, 24, -34);
    this.scene.add(rimDir);

    // Build Expanded Seamless World & Organic Nature
    const terrain = buildTerrainAndProps();
    this.scene.add(terrain.group);
    this.obstacles = terrain.obstacles;
    this.treeSystem = terrain.treeSystem;
    this.lightAnchors.push(...terrain.lightAnchors);

    const sanctuary = buildSanctuaryZone(this.obstacles, this.treeSystem);
    this.scene.add(sanctuary.group);
    this.shrineOrb = sanctuary.shrineOrb;
    this.lightAnchors.push(...sanctuary.lightAnchors);

    this.treeSystem.finalize();
    this.scene.add(this.treeSystem.group);

    this.sakuraPetals = new SakuraPetalSystem(SAKURA_GROVE_POS.x, SAKURA_GROVE_POS.z, 320);
    this.scene.add(this.sakuraPetals.mesh);

    const outerZones = buildVillageAndRuins(this.obstacles);
    this.scene.add(outerZones.group);
    this.flames = outerZones.flames;
    this.lightAnchors.push(...outerZones.lightAnchors);
    this.updateOuterFlora = outerZones.updateFlora;

    this.waterfall = new WaterfallSystem();
    this.scene.add(this.waterfall.group);
    this.lightAnchors.push(...this.waterfall.lightAnchors);

    this.water = new WaterReflectionSystem(195);
    this.water.setBoulders(terrain.riverBoulders);
    this.scene.add(this.water.mesh);

    this.grass = new GrassField(18000);
    this.scene.add(this.grass.mesh);
    this.scene.add(this.grass.wildflowerMesh);
    this.scene.add(this.grass.moonbeams);
    this.scene.add(this.grass.fireflies);

    // Entities
    this.playerRig = new CharacterRig();
    this.playerPos.y = getEntityGroundY(this.playerPos.x, this.playerPos.z);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    // Fixed Constant 9-PointLight Pool (prevents WebGL shader recompilation lag on class switch/VFX!)
    this.playerLight = new THREE.PointLight(0xffe9d1, 8.6, 16.5, 1.22);
    this.playerLight.position.set(0, 3.8, 1.8);
    this.scene.add(this.playerLight);

    this.playerRimLight = new THREE.PointLight(0xb2d8ff, 7.0, 15.5, 1.25);
    this.playerRimLight.position.set(-1.8, 3.4, -2.0);
    this.scene.add(this.playerRimLight);

    this.vfxLight = new THREE.PointLight(0xffd078, 0, 22.0, 1.45);
    this.scene.add(this.vfxLight);

    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(0xffbe5c, 0, 28, 1.2);
      this.scene.add(pl);
      this.worldLightPool.push(pl);
    }

    this.horseRig = new HorseRig();
    this.horsePos.y = getEntityGroundY(this.horsePos.x, this.horsePos.z);
    this.horseRig.root.position.copy(this.horsePos);
    this.horseRig.root.rotation.y = this.horseYaw;
    this.scene.add(this.horseRig.root);

    this.enemies = new EnemyManager();
    this.scene.add(this.enemies.root);
    this.lightAnchors.push(...this.enemies.lightAnchors);

    this.vfx = new SkillVfxSystem(this.vfxLight);
    this.scene.add(this.vfx.root);

    this.loot = new LootSystem();
    this.scene.add(this.loot.root);

    // High-Density ASCII Post-Processor
    const atlas = createAsciiGlyphAtlas();
    const drawBuf = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(drawBuf);
    this.asciiPost = new AsciiPostProcessor(drawBuf.x, drawBuf.y, atlas);

    this.sound = new SoundEngine();

    this.syncVisualsFromStore();
    this.syncSettingsFromStore();
    gameStore.onEquipmentVisualChanged = () => this.syncVisualsFromStore();
    gameStore.onClassChanged = () => {
      this.syncVisualsFromStore();
      this.spawnFloatingText(
        CLASS_PRESETS[gameStore.getSnapshot().activeClass].name.toUpperCase(),
        this.playerPos,
        'status'
      );
      this.vfx.spawnSkill('oathAura', this.playerPos, this.playerPos, this.playerYaw, 0xe8a84a);
    };
    gameStore.onSettingsChanged = () => this.syncSettingsFromStore();
    gameStore.onPlayEquipSound = () => this.sound.playEquip();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);

    this.cameraTarget.copy(this.playerPos);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private syncVisualsFromStore(): void {
    const snap = gameStore.getSnapshot();
    const loadout = snap.equipmentByClass[snap.activeClass];
    this.playerRig.setCharacterClass(snap.activeClass);
    this.playerRig.applyEquipment(loadout);
    this.horseRig.applyAppearance(snap.activeClass, loadout.mountGear);
  }

  public toggleCloseUpView(): boolean {
    this.closeUpMode = !this.closeUpMode;
    gameStore.updateSettings({ cameraZoom: this.closeUpMode ? 0.44 : 1.0 });
    gameStore.log(
      'system',
      this.closeUpMode
        ? 'Mode Zoom Detail aktif (klik kanan + geser untuk memutar 360 derajat).'
        : 'Kembali ke sudut kamera eksplorasi.'
    );
    return this.closeUpMode;
  }

  private syncSettingsFromStore(): void {
    const { settings } = gameStore.getSnapshot();
    this.asciiPost.setSettings(
      settings.density,
      settings.colorMode,
      settings.bloomIntensity,
      this.renderer.getPixelRatio(),
      settings.brightness ?? 1.18
    );
    this.sound.setEnabled(settings.soundEnabled);
  }

  public setVirtualMove(x: number, z: number): void {
    this.virtualMove.x = x;
    this.virtualMove.z = z;
  }

  public teleportToZone(zone: ZoneWaypointId): void {
    this.sound.unlock();
    const coords: Record<ZoneWaypointId, [number, number]> = {
      waterfall: [-28.5, -24.5],
      lake: [-8.5, -4.5],
      sakura: [SAKURA_GROVE_POS.x + 5.2, SAKURA_GROVE_POS.z + 5.6],
      sanctuary: [31.0, -20.0],
      village: [-34.5, 26.8],
      city: [CITY_POS.x, CITY_POS.z - 6],
      arena: [RUINS_POS.x - 10, RUINS_POS.z + 2],
      shogun: [SHOGUN_ALTAR_POS.x - 12, SHOGUN_ALTAR_POS.z - 8],
      cave: [-4.5, -18.5],
      spider: [8.0, 27.5],
    };
    const [tx, tz] = coords[zone];
    this.playerPos.set(tx, getEntityGroundY(tx, tz), tz);
    if (!this.isMounted) {
      this.horsePos.set(tx - 3.2, getEntityGroundY(tx - 3.2, tz - 1.8), tz - 1.8);
      this.horseRig.root.position.copy(this.horsePos);
    }
    this.water.addRipple(tx, tz, this.elapsed, 1.2);
    gameStore.log('system', `Berpindah ke zona ${getZoneName(tx, tz)}.`);
  }

  public toggleMount(): void {
    this.sound.unlock();
    if (this.isMounted) {
      this.isMounted = false;
      this.horseRig.saddleAnchor.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
      this.playerRig.root.scale.setScalar(CharacterRig.BASE_SCALE);

      const sideOffset = new THREE.Vector3(Math.cos(this.horseYaw), 0, -Math.sin(this.horseYaw)).multiplyScalar(1.9);
      this.playerPos.copy(this.horsePos).add(sideOffset);
      this.clampWorldAndObstacles(this.playerPos, 0.65);
      this.playerPos.y = getEntityGroundY(this.playerPos.x, this.playerPos.z);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.set(0, this.horseYaw, 0);
      this.playerYaw = this.horseYaw;

      if (isInWater(this.playerPos.x, this.playerPos.z)) {
        this.water.addRipple(this.playerPos.x, this.playerPos.z, this.elapsed, 1.25);
      }
      this.sound.playStep(isInWater(this.playerPos.x, this.playerPos.z), false);
      gameStore.log('mount', 'Turun dari kuda. Kuda pendamping tetap bersiaga di dekatmu.');
      this.syncRuntimeState();
      return;
    }

    const dist = this.playerPos.distanceTo(this.horsePos);
    if (dist <= 5.8) {
      this.completeMount();
    } else {
      this.horseSummoned = true;
      this.autoMountOnArrive = true;
      this.sound.playWhistle();
      const horseName = CLASS_PRESETS[gameStore.getSnapshot().activeClass].horseName;
      gameStore.log('mount', `Bersiul memanggil ${horseName} untuk dinaiki...`);
      this.spawnFloatingText('WHISTLE!', this.playerPos, 'status');
      this.syncRuntimeState();
    }
  }

  private completeMount(): void {
    this.isMounted = true;
    this.horseSummoned = false;
    this.autoMountOnArrive = false;
    this.scene.remove(this.playerRig.root);
    this.horseRig.saddleAnchor.add(this.playerRig.root);
    this.playerRig.root.scale.setScalar(CharacterRig.BASE_SCALE / HorseRig.BASE_SCALE);
    this.playerRig.root.position.set(0, -0.71, 0.02);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerPos.copy(this.horsePos);
    this.playerYaw = this.horseYaw;

    if (isInWater(this.horsePos.x, this.horsePos.z)) {
      this.water.addRipple(this.horsePos.x, this.horsePos.z, this.elapsed, 1.2);
    }
    this.sound.playEquip();
    const horseName = CLASS_PRESETS[gameStore.getSnapshot().activeClass].horseName;
    gameStore.log('mount', `Menunggangi ${horseName}! Kecepatan & jangkauan tempur meningkat.`);
    this.syncRuntimeState();
  }

  public whistleHorse(): void {
    this.sound.unlock();
    if (this.isMounted) {
      gameStore.log('mount', 'Kamu sudah berada di atas pelana.');
      return;
    }
    this.horseSummoned = true;
    this.autoMountOnArrive = false;
    this.sound.playWhistle();
    const horseName = CLASS_PRESETS[gameStore.getSnapshot().activeClass].horseName;
    gameStore.log('mount', `Memanggil ${horseName} menghampirimu.`);
    this.spawnFloatingText(`CALL ${horseName.toUpperCase()}`, this.playerPos, 'status');
  }

  public cycleTarget(): void {
    const alive = this.enemies.enemies
      .filter((e) => e.alive && e.pos.distanceTo(this.playerPos) < 32)
      .sort((a, b) => a.pos.distanceTo(this.playerPos) - b.pos.distanceTo(this.playerPos));

    if (alive.length === 0) {
      this.selectedEnemyId = null;
      this.syncRuntimeState();
      return;
    }
    const idx = alive.findIndex((e) => e.id === this.selectedEnemyId);
    this.selectedEnemyId = alive[(idx + 1) % alive.length].id;
    this.syncRuntimeState();
  }

  public triggerPickupOrInteract(): void {
    this.sound.unlock();
    const picked = this.loot.pickupNearby(this.playerPos, 4.4);
    if (picked.length > 0) {
      this.sound.playLoot();
      for (const itemId of picked) {
        gameStore.addItemToBackpack(itemId, 1);
      }
      const first = ITEMS_CATALOG[picked[0]];
      const label = picked.length > 1 ? `+ ${picked.length} LOOT` : `+ ${first?.name ?? 'LOOT'}`;
      this.spawnFloatingText(label, this.playerPos, 'heal');
      return;
    }

    if (this.playerPos.distanceTo(SHRINE_POS) <= 4.8) {
      gameStore.switchClass(getNextClassId(gameStore.getSnapshot().activeClass));
    }
  }

  public performBasicAttack(): void {
    this.sound.unlock();
    if (this.basicAttackCooldown > 0) return;

    const snap = gameStore.getSnapshot();
    const isKnight = snap.activeClass === 'knight';
    const isValkyrie = snap.activeClass === 'valkyrie';
    this.basicAttackCooldown = isKnight ? 0.54 : isValkyrie ? 0.34 : 0.4;
    this.attackDuration = 0.34;
    this.attackTimer = 0.34;
    this.attackStyle = 'slash';

    const target = this.getSelectedEnemy();
    if (target && target.pos.distanceTo(this.playerPos) < 9.5) {
      const dir = target.pos.clone().sub(this.playerPos);
      this.setHeading(Math.atan2(dir.x, dir.z));
    }

    const color = isKnight ? 0xe0ecfa : isValkyrie ? 0xffb3cd : 0xffd0d0;
    this.vfx.spawnBasicSlash(this.playerPos, this.playerYaw, color, this.isMounted || isKnight);
    this.sound.playSlash(this.isMounted || isKnight);

    const reach = this.isMounted ? 5.6 : 4.4;
    const forward = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const center = this.playerPos.clone().addScaledVector(forward, reach * 0.48);

    const dmgBase = snap.stats.atk * (this.isMounted ? 1.18 : 1.0);
    this.applyAreaDamage(center, reach * 0.82, dmgBase, snap.stats.crit, 0, true);
  }

  public castSkillSlot(slotIndex: number): void {
    this.sound.unlock();
    const snap = gameStore.getSnapshot();
    const skillId = snap.skillBarByClass[snap.activeClass][slotIndex];
    if (!skillId) return;

    const skill = SKILLS_CATALOG[skillId];
    if (!skill) return;

    const cdRem = snap.cooldowns[skill.id] ?? 0;
    if (cdRem > 0.05) {
      this.spawnFloatingText(`CD ${cdRem.toFixed(1)}s`, this.playerPos, 'status');
      return;
    }

    if (snap.mp < skill.mpCost) {
      gameStore.log('combat', `MP tidak cukup untuk [${skill.name}] (butuh ${skill.mpCost} MP).`);
      this.spawnFloatingText('LOW MP', this.playerPos, 'status');
      return;
    }

    const nextCooldowns = { ...snap.cooldowns, [skill.id]: skill.cooldown };
    let nextHp = snap.hp;
    const nextBuffs = { ...snap.buffs };

    if (skill.healPercent) {
      const healAmt = Math.round(snap.stats.maxHp * skill.healPercent);
      nextHp = Math.min(snap.stats.maxHp, snap.hp + healAmt);
      this.spawnFloatingText(`+${healAmt} HP`, this.playerPos, 'heal');
    }
    if (skill.shieldDuration) {
      nextBuffs.shieldRemaining = Math.max(nextBuffs.shieldRemaining, skill.shieldDuration);
    }
    if (skill.buffDuration) {
      nextBuffs.oathRemaining = Math.max(nextBuffs.oathRemaining, skill.buffDuration);
    }

    gameStore.updateRuntime({
      mp: Math.max(0, snap.mp - skill.mpCost),
      hp: nextHp,
      cooldowns: nextCooldowns,
      buffs: nextBuffs,
    });

    const target = this.getSelectedEnemy();
    if (target && target.pos.distanceTo(this.playerPos) <= Math.max(14, skill.range + 4)) {
      const dir = target.pos.clone().sub(this.playerPos);
      this.setHeading(Math.atan2(dir.x, dir.z));
    }

    const forward = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const castOrigin = this.playerPos.clone();
    let impactPos = castOrigin.clone().addScaledVector(forward, Math.min(skill.range, 7.2));
    if (target && skill.range > 0 && target.pos.distanceTo(this.playerPos) <= skill.range + 2.5) {
      impactPos.copy(target.pos);
    }

    if (
      skill.vfxType === 'iaidoDash' ||
      skill.vfxType === 'aegisCharge' ||
      skill.vfxType === 'sovereignLance'
    ) {
      const dashDist = Math.min(skill.range, 7.5);
      const dest = castOrigin.clone().addScaledVector(forward, dashDist);
      this.clampWorldAndObstacles(dest, 0.75);
      dest.y = getEntityGroundY(dest.x, dest.z);
      this.playerPos.copy(dest);
      if (this.isMounted) {
        this.horsePos.copy(dest);
        this.horseRig.root.position.copy(dest);
      } else {
        this.playerRig.root.position.copy(dest);
      }
      impactPos.copy(dest);
      this.attackStyle = 'charge';
    } else if (
      skill.vfxType === 'blossomCyclone' ||
      skill.vfxType === 'whirlwindSteel' ||
      skill.vfxType === 'eclipseSlash'
    ) {
      this.attackStyle = 'spin';
      impactPos.copy(castOrigin);
    } else if (
      skill.vfxType === 'thunderBolt' ||
      skill.vfxType === 'judgementPillar' ||
      skill.vfxType === 'consecrateRing' ||
      skill.vfxType === 'oathAura' ||
      skill.vfxType === 'waterParry'
    ) {
      this.attackStyle = 'cast';
      if (skill.range === 0) impactPos.copy(castOrigin);
    } else {
      this.attackStyle = 'slash';
    }

    this.attackDuration = 0.5;
    this.attackTimer = 0.5;
    this.cameraShake = 0.28;

    this.vfx.spawnSkill(skill.vfxType, castOrigin, impactPos, this.playerYaw, skill.vfxColor);
    this.sound.playSkill(skill.vfxType);

    if (isInWater(impactPos.x, impactPos.z) || isInWater(castOrigin.x, castOrigin.z)) {
      this.water.addRipple(impactPos.x, impactPos.z, this.elapsed, 1.5);
    }

    if (skill.vfxType === 'consecrateRing') {
      this.consecratePools.push({ pos: castOrigin.clone(), remaining: 3.5, tickTimer: 0.45 });
    }

    const mountedMult = this.isMounted && skill.mountedBonus ? 1 + skill.mountedBonus : 1.0;
    const rawDamage = snap.stats.atk * skill.damageMultiplier * mountedMult;
    const hitCount = this.applyAreaDamage(
      impactPos,
      skill.radius + (this.isMounted ? 0.9 : 0),
      rawDamage,
      snap.stats.crit,
      skill.stunDuration ?? 0,
      true
    );

    if (skill.vfxType === 'dragonWave') {
      const midPos = castOrigin.clone().addScaledVector(forward, skill.range * 0.45);
      this.applyAreaDamage(midPos, skill.radius + 0.5, rawDamage * 0.65, snap.stats.crit, 0, false);
    }

    gameStore.log(
      'combat',
      `Melancarkan [${skill.name}]${this.isMounted && skill.mountedBonus ? ' (Bonus Kuda!)' : ''}${
        hitCount > 0 ? ` mengenai ${hitCount} target.` : '.'
      }`
    );
  }

  private applyAreaDamage(
    center: THREE.Vector3,
    radius: number,
    baseDamage: number,
    critChance: number,
    stunSeconds: number,
    allowKnockback: boolean
  ): number {
    let hitCount = 0;
    for (const enemy of this.enemies.enemies) {
      if (!enemy.alive) continue;
      if (enemy.pos.distanceTo(center) <= radius + (enemy.isBoss ? 1.4 : 0.6)) {
        const isCrit = Math.random() * 100 < critChance;
        const variance = 0.92 + Math.random() * 0.16;
        const dmg = baseDamage * variance * (isCrit ? 1.65 : 1.0);
        const res = this.enemies.damageEnemy(
          enemy,
          dmg,
          stunSeconds,
          allowKnockback ? this.playerPos : undefined
        );
        hitCount++;
        this.selectedEnemyId = enemy.id;
        this.sound.playHit(isCrit);

        this.spawnFloatingText(
          isCrit ? `${res.actualDamage}!` : `${res.actualDamage}`,
          enemy.pos,
          isCrit ? 'crit' : 'damage'
        );

        if (res.killed) {
          gameStore.grantXp(enemy.xpReward);
          const dropId = this.loot.spawnDropFromEnemy(enemy.pos, enemy.isBoss);
          const dropItem = ITEMS_CATALOG[dropId];
          gameStore.log(
            'loot',
            `${enemy.name} tumbang (+${enemy.xpReward} XP)! Menjatuhkan [${dropItem?.name ?? dropId}].`
          );
          if (this.selectedEnemyId === enemy.id) {
            this.selectedEnemyId = null;
          }
        }
      }
    }
    return hitCount;
  }

  private getSelectedEnemy(): EnemyEntity | null {
    if (!this.selectedEnemyId) return null;
    return this.enemies.enemies.find((e) => e.id === this.selectedEnemyId && e.alive) ?? null;
  }

  private setHeading(yaw: number): void {
    this.playerYaw = yaw;
    if (this.isMounted) {
      this.horseYaw = yaw;
      this.horseRig.root.rotation.y = yaw;
    } else {
      this.playerRig.root.rotation.y = yaw;
    }
  }

  private spawnFloatingText(text: string, worldPos: THREE.Vector3, kind: FloatingDamage['kind']): void {
    this.damageTexts.push({
      id: this.nextDamageId++,
      text,
      worldPos: worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.7, 0)),
      kind,
      age: 0,
    });
  }

  private clampWorldAndObstacles(pos: THREE.Vector3, entityRadius: number): void {
    pos.x = THREE.MathUtils.clamp(pos.x, -WORLD_LIMIT + 4, WORLD_LIMIT - 4);
    pos.z = THREE.MathUtils.clamp(pos.z, -WORLD_LIMIT + 5, WORLD_LIMIT - 4);

    for (const obs of this.obstacles) {
      const dx = pos.x - obs.x;
      const dz = pos.z - obs.z;
      const minD = obs.radius + entityRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = (minD - dist) / dist;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.stepSimulation(dt);
    this.renderFrame();
  };

  private stepSimulation(dt: number): void {
    const snap = gameStore.getSnapshot();

    let cooldownChanged = false;
    const nextCooldowns = { ...snap.cooldowns };
    for (const key of Object.keys(nextCooldowns)) {
      if (nextCooldowns[key] > 0) {
        nextCooldowns[key] = Math.max(0, nextCooldowns[key] - dt);
        cooldownChanged = true;
      }
    }
    const nextShield = Math.max(0, snap.buffs.shieldRemaining - dt);
    const nextOath = Math.max(0, snap.buffs.oathRemaining - dt);
    if (this.basicAttackCooldown > 0) this.basicAttackCooldown -= dt;
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);

    this.regenTimer += dt;
    if (this.regenTimer >= 0.45) {
      this.regenTimer = 0;
      const regenMp = Math.min(snap.stats.maxMp, snap.mp + 4);
      const regenHp = Math.min(snap.stats.maxHp, snap.hp + 3);
      if (regenMp !== snap.mp || regenHp !== snap.hp || cooldownChanged) {
        gameStore.updateRuntime({
          hp: regenHp,
          mp: regenMp,
          cooldowns: nextCooldowns,
          buffs: { shieldRemaining: nextShield, oathRemaining: nextOath },
        });
      }
    }

    for (let i = this.consecratePools.length - 1; i >= 0; i--) {
      const pool = this.consecratePools[i];
      pool.remaining -= dt;
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.72;
        this.applyAreaDamage(pool.pos, 6.2, snap.stats.atk * 0.5, snap.stats.crit, 0, false);
      }
      if (pool.remaining <= 0) this.consecratePools.splice(i, 1);
    }

    // Movement
    let moveInX = this.virtualMove.x;
    let moveInZ = this.virtualMove.z;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveInZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveInZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveInX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveInX += 1;

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speedStatScale = snap.stats.spd / 100;
    const baseSpeed = this.isMounted
      ? (sprinting ? 16.5 : 12.0) * speedStatScale
      : (sprinting ? 9.2 : 6.4) * speedStatScale;

    let actualMoveSpeed = 0;
    if (Math.abs(moveInX) > 0.01 || Math.abs(moveInZ) > 0.01) {
      const cosA = Math.cos(this.cameraAzimuth);
      const sinA = Math.sin(this.cameraAzimuth);
      const wx = moveInX * cosA + moveInZ * sinA;
      const wz = -moveInX * sinA + moveInZ * cosA;
      const len = Math.hypot(wx, wz);
      const nx = wx / len;
      const nz = wz / len;

      this.playerPos.x += nx * baseSpeed * dt;
      this.playerPos.z += nz * baseSpeed * dt;
      this.clampWorldAndObstacles(this.playerPos, this.isMounted ? 1.05 : 0.68);
      this.playerPos.y = getEntityGroundY(this.playerPos.x, this.playerPos.z);

      const desiredYaw = Math.atan2(nx, nz);
      const diff = Math.atan2(Math.sin(desiredYaw - this.playerYaw), Math.cos(desiredYaw - this.playerYaw));
      this.playerYaw += diff * Math.min(1, dt * 12);
      actualMoveSpeed = baseSpeed;
    }

    // Companion Horse AI & Positioning
    let horseSpeed = 0;
    if (this.isMounted) {
      this.horsePos.copy(this.playerPos);
      this.horseYaw = this.playerYaw;
      this.horseRig.root.position.copy(this.horsePos);
      this.horseRig.root.rotation.y = this.horseYaw;
      horseSpeed = actualMoveSpeed;
    } else {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;

      const distToPlayer = this.horsePos.distanceTo(this.playerPos);
      const followThreshold = this.horseSummoned ? 2.6 : 8.5;

      if (distToPlayer > followThreshold) {
        const dir = this.playerPos.clone().sub(this.horsePos);
        dir.y = 0;
        const len = dir.length();
        if (len > 0.05) {
          dir.divideScalar(len);
          horseSpeed = this.horseSummoned || distToPlayer > 14 ? 14.0 : 7.4;
          this.horsePos.addScaledVector(dir, horseSpeed * dt);
          this.clampWorldAndObstacles(this.horsePos, 1.05);
          this.horsePos.y = getEntityGroundY(this.horsePos.x, this.horsePos.z);
          const targetYaw = Math.atan2(dir.x, dir.z);
          const diff = Math.atan2(Math.sin(targetYaw - this.horseYaw), Math.cos(targetYaw - this.horseYaw));
          this.horseYaw += diff * Math.min(1, dt * 8);
        }
      } else if (this.horseSummoned) {
        this.horseSummoned = false;
        if (this.autoMountOnArrive) {
          this.completeMount();
        }
      }

      this.horseRig.root.position.copy(this.horsePos);
      this.horseRig.root.rotation.y = this.horseYaw;
    }

    // Animations
    this.playerRig.update(dt, this.elapsed, {
      moveSpeed: actualMoveSpeed,
      isMounted: this.isMounted,
      attackTimer: this.attackTimer,
      attackDuration: this.attackDuration,
      attackStyle: this.attackStyle,
      shieldActive: nextShield > 0,
      oathActive: nextOath > 0,
    });
    this.horseRig.update(dt, this.elapsed, horseSpeed);

    // Water Ripples & Footsteps
    const playerWater = isInWater(this.playerPos.x, this.playerPos.z);
    if (actualMoveSpeed > 0.4) {
      this.stepRippleTimer += dt;
      const stepInterval = this.isMounted ? 0.24 : 0.34;
      if (this.stepRippleTimer >= stepInterval) {
        this.stepRippleTimer = 0;
        if (playerWater) {
          this.water.addRipple(this.playerPos.x, this.playerPos.z, this.elapsed, this.isMounted ? 1.25 : 0.96);
        }
        this.sound.playStep(playerWater, this.isMounted);
      }
    } else if (playerWater) {
      this.idleRippleTimer += dt;
      if (this.idleRippleTimer >= 1.1) {
        this.idleRippleTimer = 0;
        this.water.addRipple(this.playerPos.x, this.playerPos.z, this.elapsed, 0.82);
      }
    }

    if (!this.isMounted && isInWater(this.horsePos.x, this.horsePos.z)) {
      this.horseRippleTimer += dt;
      const interval = horseSpeed > 0.5 ? 0.28 : 1.45;
      if (this.horseRippleTimer >= interval) {
        this.horseRippleTimer = 0;
        this.water.addRipple(this.horsePos.x, this.horsePos.z, this.elapsed, horseSpeed > 0.5 ? 1.12 : 0.65);
      }
    }

    // World animations (Waterfall, Rivers, Grass, Trees, Sakura Petals, Bamboo & Waterwheel, Shrine, Flames)
    this.waterfall.update(dt, this.elapsed, (rx, rz, str) => {
      this.water.addRipple(rx, rz, this.elapsed, str);
    });
    this.grass.update(this.elapsed, this.playerPos, this.horsePos);
    this.treeSystem.update(this.elapsed);
    this.sakuraPetals.update(this.elapsed);
    this.updateOuterFlora(this.elapsed);
    this.shrineOrb.rotation.y = this.elapsed * 1.4;
    this.shrineOrb.position.y = 2.4 + Math.sin(this.elapsed * 2.5) * 0.16;

    for (const f of this.flames) {
      const flick = 0.84 + Math.sin(this.elapsed * 9.5 + f.phase) * 0.12 + Math.cos(this.elapsed * 15.0 + f.phase) * 0.08;
      f.mesh.scale.setScalar(0.88 + flick * 0.22);
      f.mesh.rotation.y = this.elapsed * 2.5 + f.phase;
    }

    // Dynamically assign 5 pooled PointLights to nearest world light anchors with smooth flicker
    const sorted = this.lightAnchors
      .map((a) => ({
        anchor: a,
        dSq: (a.x - this.playerPos.x) ** 2 + (a.z - this.playerPos.z) ** 2,
      }))
      .sort((a, b) => a.dSq - b.dSq);
    for (let i = 0; i < this.worldLightPool.length; i++) {
      const pl = this.worldLightPool[i];
      const item = sorted[i];
      if (item && item.dSq < 1800) {
        const a = item.anchor;
        const flick =
          a.phase !== undefined
            ? 0.86 + Math.sin(this.elapsed * 8.5 + a.phase) * 0.14
            : 1.0;
        pl.position.set(a.x, a.y, a.z);
        pl.color.setHex(a.color);
        pl.distance = a.distance;
        pl.intensity = a.intensity * flick;
      } else {
        pl.intensity = 0;
      }
    }

    this.vfx.update(dt);
    this.loot.update(this.elapsed);
    this.sound.updateWaterfallProximity(this.playerPos.distanceTo(WATERFALL_POS));

    // Enemy AI
    const enemyHits = this.enemies.update(dt, this.elapsed, this.playerPos);
    for (const hit of enemyHits) {
      const mitigated = Math.max(
        3,
        Math.round(hit.damage * (100 / (100 + snap.stats.def * 1.4)) * (nextShield > 0 ? 0.35 : 1.0))
      );
      const nextHp = snap.hp - mitigated;
      this.cameraShake = 0.18;
      this.sound.playHit(false);
      this.spawnFloatingText(`-${mitigated}`, this.playerPos, 'enemyHit');

      if (nextHp <= 0) {
        gameStore.updateRuntime({ hp: snap.stats.maxHp, mp: snap.stats.maxMp });
        this.teleportToZone('lake');
        gameStore.log('combat', `Tumbang oleh ${hit.enemy.name}! Bangkit kembali di Moonlit Mirror Lake.`);
      } else {
        gameStore.updateRuntime({ hp: nextHp });
      }
    }

    for (let i = this.damageTexts.length - 1; i >= 0; i--) {
      this.damageTexts[i].age += dt;
      this.damageTexts[i].worldPos.y += dt * 1.4;
      if (this.damageTexts[i].age > 1.15) this.damageTexts.splice(i, 1);
    }

    // Dual front-key + back-rim lighting tracking the player so physical anatomy & armor read clearly!
    this.playerLight.position.set(
      this.playerPos.x + Math.sin(this.cameraAzimuth) * 2.8,
      this.playerPos.y + 3.4,
      this.playerPos.z + Math.cos(this.cameraAzimuth) * 2.8
    );
    this.playerRimLight.position.set(
      this.playerPos.x - Math.sin(this.cameraAzimuth) * 2.6,
      this.playerPos.y + 3.6,
      this.playerPos.z - Math.cos(this.cameraAzimuth) * 2.6
    );

    const zoom = snap.settings.cameraZoom;
    const isClose = zoom < 0.62;
    this.cameraTarget.lerp(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + (isClose ? 1.75 : 1.6), this.playerPos.z),
      Math.min(1, dt * 8.5)
    );

    const dist = 16.0 * zoom;
    const height = (isClose ? 5.6 : 10.8) * zoom;
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.15);
      shakeX = (Math.random() - 0.5) * this.cameraShake * 1.4;
      shakeY = (Math.random() - 0.5) * this.cameraShake * 1.4;
    }

    this.camera.position.set(
      this.cameraTarget.x + Math.sin(this.cameraAzimuth) * dist + shakeX,
      this.cameraTarget.y + height + shakeY,
      this.cameraTarget.z + Math.cos(this.cameraAzimuth) * dist
    );
    this.camera.lookAt(this.cameraTarget);

    this.uiSyncTimer += dt;
    if (this.uiSyncTimer >= 0.05) {
      this.uiSyncTimer = 0;
      this.syncRuntimeState();
      this.pushProjectedOverlay();
    }
  }

  private syncRuntimeState(): void {
    const snap = gameStore.getSnapshot();
    const targetEnemy = this.getSelectedEnemy();
    const horseDist = this.isMounted ? 0 : this.playerPos.distanceTo(this.horsePos);
    const horseStatus = this.isMounted
      ? 'Mounted'
      : this.horseSummoned
      ? 'Summoning'
      : horseDist > 8.5
      ? 'Following'
      : 'Resting';

    gameStore.updateRuntime({
      isMounted: this.isMounted,
      horseDistance: Math.round(horseDist * 10) / 10,
      horseStatus,
      inWater: isInWater(this.playerPos.x, this.playerPos.z),
      zoneName: getZoneName(this.playerPos.x, this.playerPos.z),
      nearbyLootCount: this.loot.countNearby(this.playerPos, 4.4),
      nearShrine: this.playerPos.distanceTo(SHRINE_POS) <= 4.8,
      target: targetEnemy
        ? {
            id: targetEnemy.id,
            name: targetEnemy.name,
            title: targetEnemy.title,
            level: targetEnemy.level,
            hp: targetEnemy.hp,
            maxHp: targetEnemy.maxHp,
            isBoss: targetEnemy.isBoss,
            stunned: targetEnemy.stunTimer > 0,
          }
        : null,
      cooldowns: snap.cooldowns,
    });
  }

  private pushProjectedOverlay(): void {
    const snap = gameStore.getSnapshot();
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const labels: ProjectedLabel[] = [];
    const minimapEntities: MinimapEntity[] = [];

    const project = (world: THREE.Vector3) => {
      const v = world.clone().project(this.camera);
      return {
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        visible: v.z >= -1 && v.z <= 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05,
      };
    };

    // Player Nameplate (clean, Reference 2 style!)
    const pProj = project(this.playerPos.clone().add(new THREE.Vector3(0, this.isMounted ? 5.1 : 3.65, 0)));
    labels.push({
      id: 'player',
      name: snap.playerName,
      subtitle: `${CLASS_PRESETS[snap.activeClass].name} Lv.${snap.level}`,
      x: pProj.x,
      y: pProj.y,
      visible: pProj.visible,
      kind: 'player',
    });
    minimapEntities.push({ id: 'player', x: this.playerPos.x, z: this.playerPos.z, kind: 'player' });

    if (!this.isMounted) {
      const hProj = project(this.horsePos.clone().add(new THREE.Vector3(0, 3.6, 0)));
      labels.push({
        id: 'horse',
        name: CLASS_PRESETS[snap.activeClass].horseName,
        subtitle: '[F] Naik Kuda',
        x: hProj.x,
        y: hProj.y,
        visible: hProj.visible && this.horsePos.distanceTo(this.playerPos) < 24,
        kind: 'horse',
      });
      minimapEntities.push({ id: 'horse', x: this.horsePos.x, z: this.horsePos.z, kind: 'horse' });
    }

    if (this.playerPos.distanceTo(SHRINE_POS) < 15) {
      const sProj = project(SHRINE_POS.clone().add(new THREE.Vector3(0, 3.8, 0)));
      labels.push({
        id: 'shrine',
        name: 'Sanctuary Class Shrine',
        subtitle: '[E] Ganti Kelas',
        x: sProj.x,
        y: sProj.y,
        visible: sProj.visible,
        kind: 'shrine',
      });
    }
    minimapEntities.push({ id: 'shrine', x: SHRINE_POS.x, z: SHRINE_POS.z, kind: 'shrine' });

    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      minimapEntities.push({
        id: e.id,
        x: e.pos.x,
        z: e.pos.z,
        kind: e.isBoss ? 'boss' : 'enemy',
      });
      if (e.pos.distanceTo(this.playerPos) > 22) continue;
      const eProj = project(e.pos.clone().add(new THREE.Vector3(0, e.isBoss ? 5.2 : 3.5, 0)));
      labels.push({
        id: e.id,
        name: e.name,
        subtitle: `Lv.${e.level}`,
        x: eProj.x,
        y: eProj.y,
        visible: eProj.visible,
        kind: e.isBoss ? 'boss' : 'enemy',
        hpRatio: e.hp / e.maxHp,
        targeted: e.id === this.selectedEnemyId,
      });
    }

    // Minimap shows all loot orbs, while screen nameplate shows ONLY the single nearest loot cluster (no overlap!)
    for (const d of this.loot.drops) {
      minimapEntities.push({ id: d.id, x: d.pos.x, z: d.pos.z, kind: 'loot' });
    }
    const primaryLoot = this.loot.getPrimaryVisibleDrop(this.playerPos, 9.0);
    if (primaryLoot) {
      const item = ITEMS_CATALOG[primaryLoot.drop.itemId];
      const lProj = project(primaryLoot.drop.pos.clone().add(new THREE.Vector3(0, 2.2, 0)));
      labels.push({
        id: primaryLoot.drop.id,
        name:
          primaryLoot.extraCount > 0
            ? `${item?.name ?? 'Loot'} (+${primaryLoot.extraCount} lainnya)`
            : item?.name ?? 'Loot',
        subtitle: '[E] Ambil',
        x: lProj.x,
        y: lProj.y,
        visible: lProj.visible,
        kind: 'loot',
      });
    }

    const damages: FloatingDamage[] = this.damageTexts.map((d) => {
      const pr = project(d.worldPos);
      return {
        id: d.id,
        text: d.text,
        x: pr.x,
        y: pr.y,
        kind: d.kind,
        age: d.age,
      };
    });

    gameStore.setOverlay({
      labels,
      damages,
      minimapEntities,
      playerYaw: this.playerYaw,
    });
  }

  private renderFrame(): void {
    const { settings } = gameStore.getSnapshot();

    this.water.updateReflection(
      this.renderer,
      this.scene,
      this.camera,
      this.cameraTarget,
      this.elapsed,
      settings.reflectionEnabled,
      [this.grass.mesh, this.grass.wildflowerMesh, this.grass.fireflies, this.sakuraPetals.mesh]
    );

    this.renderer.setRenderTarget(this.asciiPost.renderTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    this.asciiPost.render(this.renderer, this.elapsed);
  }

  private handleResize = (): void => {
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    const drawBuf = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(drawBuf);
    this.asciiPost.setSize(drawBuf.x, drawBuf.y);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    if (document.querySelector('.modal-backdrop')) return;

    this.sound.unlock();
    this.keys.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      this.performBasicAttack();
    } else if (e.code === 'Digit1') {
      this.castSkillSlot(0);
    } else if (e.code === 'Digit2') {
      this.castSkillSlot(1);
    } else if (e.code === 'Digit3') {
      this.castSkillSlot(2);
    } else if (e.code === 'Digit4') {
      this.castSkillSlot(3);
    } else if (e.code === 'Digit5') {
      this.castSkillSlot(4);
    } else if (e.code === 'KeyF') {
      this.toggleMount();
    } else if (e.code === 'KeyH') {
      this.whistleHorse();
    } else if (e.code === 'KeyE') {
      this.triggerPickupOrInteract();
    } else if (e.code === 'Tab') {
      e.preventDefault();
      this.cycleTarget();
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      gameStore.switchClass(getNextClassId(gameStore.getSnapshot().activeClass));
    } else if (e.code === 'KeyV') {
      e.preventDefault();
      this.toggleCloseUpView();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (e.button === 2) {
      this.isDraggingCamera = true;
      this.lastPointerX = e.clientX;
      return;
    }

    if (e.button === 0) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, this.camera);

      let clickedEnemy: EnemyEntity | null = null;
      let closestDist = Infinity;
      for (const enemy of this.enemies.enemies) {
        if (!enemy.alive) continue;
        const hits = raycaster.intersectObject(enemy.mesh, true);
        if (hits.length > 0 && hits[0].distance < closestDist) {
          closestDist = hits[0].distance;
          clickedEnemy = enemy;
        }
      }

      if (clickedEnemy) {
        this.selectedEnemyId = clickedEnemy.id;
        this.syncRuntimeState();
      }
      this.performBasicAttack();
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingCamera) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.cameraAzimuth -= dx * 0.0065;
  };

  private handlePointerUp = (): void => {
    this.isDraggingCamera = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    const cur = gameStore.getSnapshot().settings.cameraZoom;
    const next = THREE.MathUtils.clamp(cur + Math.sign(e.deltaY) * 0.08, 0.38, 1.75);
    this.closeUpMode = next < 0.55;
    gameStore.updateSettings({ cameraZoom: Math.round(next * 100) / 100 });
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    gameStore.onEquipmentVisualChanged = undefined;
    gameStore.onClassChanged = undefined;
    gameStore.onSettingsChanged = undefined;
    gameStore.onPlayEquipSound = undefined;
    this.asciiPost.dispose();
    this.water.dispose();
    this.treeSystem.dispose();
    this.sakuraPetals.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
