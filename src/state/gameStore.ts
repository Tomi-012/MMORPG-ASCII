import { CLASS_PRESETS, STARTER_BACKPACK } from '../data/classes';
import { ITEMS_CATALOG } from '../data/items';
import { SKILLS_CATALOG } from '../data/skills';
import {
  ClassId,
  CombatLogEntry,
  ComputedStats,
  EquipSlot,
  EquipmentLoadout,
  FloatingDamage,
  InventoryEntry,
  MinimapEntity,
  ProjectedLabel,
  TargetSnapshot,
  VisualSettings,
} from '../data/types';

export interface GameStateSnapshot {
  playerName: string;
  activeClass: ClassId;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  mp: number;
  stats: ComputedStats;
  equipmentByClass: Record<ClassId, EquipmentLoadout>;
  skillBarByClass: Record<ClassId, (string | null)[]>;
  unlockedSkills: string[];
  backpack: InventoryEntry[];
  cooldowns: Record<string, number>;
  isMounted: boolean;
  horseStatus: 'Mounted' | 'Following' | 'Resting' | 'Summoning';
  horseDistance: number;
  inWater: boolean;
  zoneName: string;
  target: TargetSnapshot | null;
  buffs: {
    shieldRemaining: number;
    oathRemaining: number;
  };
  combatLog: CombatLogEntry[];
  settings: VisualSettings;
  nearbyLootCount: number;
  nearShrine: boolean;
}

export interface FrameOverlayData {
  labels: ProjectedLabel[];
  damages: FloatingDamage[];
  minimapEntities: MinimapEntity[];
  playerYaw: number;
}

type Listener = () => void;

function formatTime(): string {
  const d = new Date();
  return `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export function computeStatsFor(
  classId: ClassId,
  level: number,
  loadout: EquipmentLoadout,
  oathActive: boolean
): ComputedStats {
  const preset = CLASS_PRESETS[classId];
  let maxHp = preset.baseHp + (level - 1) * 28;
  let maxMp = preset.baseMp + (level - 1) * 10;
  let atk = preset.baseAtk + (level - 1) * 4;
  let def = preset.baseDef + (level - 1) * 3;
  let crit = preset.baseCrit;
  let spd = preset.baseSpd;

  for (const itemId of Object.values(loadout)) {
    if (!itemId) continue;
    const item = ITEMS_CATALOG[itemId];
    if (!item) continue;
    maxHp += item.stats.hp ?? 0;
    maxMp += item.stats.mp ?? 0;
    atk += item.stats.atk ?? 0;
    def += item.stats.def ?? 0;
    crit += item.stats.crit ?? 0;
    spd += item.stats.spd ?? 0;
  }

  if (oathActive) {
    atk = Math.round(atk * 1.3);
    def = Math.round(def * 1.3);
  }

  const gearScore = Math.round(atk * 3 + def * 3 + maxHp * 0.25 + crit * 4 + spd * 0.5);
  return { maxHp, maxMp, atk, def, crit: Math.min(75, crit), spd, gearScore };
}

class GameStore {
  private state: GameStateSnapshot;
  private overlay: FrameOverlayData = {
    labels: [],
    damages: [],
    minimapEntities: [],
    playerYaw: 0,
  };
  private listeners = new Set<Listener>();
  private overlayListeners = new Set<Listener>();
  private nextLogId = 1;
  private nextInvId = 100;

  public onEquipmentVisualChanged?: () => void;
  public onClassChanged?: () => void;
  public onSettingsChanged?: () => void;
  public onPlayEquipSound?: () => void;

  constructor() {
    const equipmentByClass: Record<ClassId, EquipmentLoadout> = {
      samurai: { ...CLASS_PRESETS.samurai.starterEquipment },
      knight: { ...CLASS_PRESETS.knight.starterEquipment },
      valkyrie: { ...CLASS_PRESETS.valkyrie.starterEquipment },
    };
    const skillBarByClass: Record<ClassId, (string | null)[]> = {
      samurai: [...CLASS_PRESETS.samurai.starterSkillBar],
      knight: [...CLASS_PRESETS.knight.starterSkillBar],
      valkyrie: [...CLASS_PRESETS.valkyrie.starterSkillBar],
    };
    const unlockedSkills = Object.values(SKILLS_CATALOG)
      .filter((s) => s.unlockedByDefault)
      .map((s) => s.id);

    const stats = computeStatsFor('samurai', 1, equipmentByClass.samurai, false);

    this.state = {
      playerName: 'Senje',
      activeClass: 'samurai',
      level: 1,
      xp: 0,
      xpToNext: 120,
      hp: stats.maxHp,
      mp: stats.maxMp,
      stats,
      equipmentByClass,
      skillBarByClass,
      unlockedSkills,
      backpack: STARTER_BACKPACK.map((e) => ({ ...e })),
      cooldowns: {},
      isMounted: false,
      horseStatus: 'Following',
      horseDistance: 4.0,
      inWater: false,
      zoneName: 'Moonlit Mirror Lake',
      target: null,
      buffs: {
        shieldRemaining: 0,
        oathRemaining: 0,
      },
      combatLog: [
        {
          id: this.nextLogId++,
          timestamp: formatTime(),
          category: 'system',
          text: 'Memasuki dunia KAGE & IRON. Tekan [F] naik kuda, [B] buka Backpack/Gear, [K] atur Skill.',
        },
      ],
      settings: {
        density: 'balanced',
        colorMode: 'reference',
        reflectionEnabled: true,
        bloomIntensity: 0.24,
        brightness: 1.18,
        soundEnabled: true,
        cameraZoom: 1.0,
      },
      nearbyLootCount: 0,
      nearShrine: false,
    };
  }

  public getSnapshot = (): GameStateSnapshot => this.state;
  public getOverlay = (): FrameOverlayData => this.overlay;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  public subscribeOverlay = (listener: Listener): (() => void) => {
    this.overlayListeners.add(listener);
    return () => this.overlayListeners.delete(listener);
  };

  private emit(): void {
    this.listeners.forEach((l) => l());
  }

  public setOverlay(next: FrameOverlayData): void {
    this.overlay = next;
    this.overlayListeners.forEach((l) => l());
  }

  public log(category: CombatLogEntry['category'], text: string): void {
    const entry: CombatLogEntry = {
      id: this.nextLogId++,
      timestamp: formatTime(),
      category,
      text,
    };
    const nextLog = [...this.state.combatLog.slice(-45), entry];
    this.state = { ...this.state, combatLog: nextLog };
    this.emit();
  }

  public setPlayerName(name: string): void {
    const trimmed = name.trim().slice(0, 18) || 'Senje';
    this.state = { ...this.state, playerName: trimmed };
    this.emit();
  }

  public switchClass(nextClass: ClassId): void {
    if (nextClass === this.state.activeClass) return;
    const hpRatio = this.state.hp / Math.max(1, this.state.stats.maxHp);
    const mpRatio = this.state.mp / Math.max(1, this.state.stats.maxMp);
    const stats = computeStatsFor(
      nextClass,
      this.state.level,
      this.state.equipmentByClass[nextClass],
      this.state.buffs.oathRemaining > 0
    );
    const preset = CLASS_PRESETS[nextClass];

    this.state = {
      ...this.state,
      activeClass: nextClass,
      stats,
      hp: Math.max(1, Math.round(stats.maxHp * hpRatio)),
      mp: Math.max(0, Math.round(stats.maxMp * mpRatio)),
    };
    this.log('system', `Berganti kelas ke ${preset.name} (${preset.title}) bersama kuda ${preset.horseName}.`);
    this.onPlayEquipSound?.();
    this.onClassChanged?.();
  }

  public equipFromBackpack(instanceId: string): boolean {
    const idx = this.state.backpack.findIndex((e) => e.instanceId === instanceId);
    if (idx === -1) return false;
    const entry = this.state.backpack[idx];
    const item = ITEMS_CATALOG[entry.itemId];
    if (!item || !item.slot) return false;

    if (item.classLock && item.classLock !== this.state.activeClass) {
      const targetClassLabel = CLASS_PRESETS[item.classLock].name;
      this.log('system', `${item.name} khusus kelas ${targetClassLabel}. Ganti kelas dulu dengan [C].`);
      return false;
    }

    const active = this.state.activeClass;
    const currentLoadout = { ...this.state.equipmentByClass[active] };
    const prevEquippedId = currentLoadout[item.slot];
    currentLoadout[item.slot] = item.id;

    const nextBackpack = [...this.state.backpack];
    nextBackpack.splice(idx, 1);
    if (prevEquippedId) {
      nextBackpack.splice(idx, 0, {
        instanceId: `inv-${this.nextInvId++}`,
        itemId: prevEquippedId,
        quantity: 1,
      });
    }

    const nextEquipmentByClass = {
      ...this.state.equipmentByClass,
      [active]: currentLoadout,
    };
    const nextStats = computeStatsFor(
      active,
      this.state.level,
      currentLoadout,
      this.state.buffs.oathRemaining > 0
    );

    this.state = {
      ...this.state,
      equipmentByClass: nextEquipmentByClass,
      backpack: nextBackpack,
      stats: nextStats,
      hp: Math.min(this.state.hp, nextStats.maxHp),
      mp: Math.min(this.state.mp, nextStats.maxMp),
    };
    this.log('equip', `Memasang [${item.name}] pada slot ${item.slot.toUpperCase()}.`);
    this.onPlayEquipSound?.();
    this.onEquipmentVisualChanged?.();
    return true;
  }

  public unequipSlot(slot: EquipSlot): boolean {
    const active = this.state.activeClass;
    const currentLoadout = { ...this.state.equipmentByClass[active] };
    const itemId = currentLoadout[slot];
    if (!itemId) return false;

    const item = ITEMS_CATALOG[itemId];
    currentLoadout[slot] = null;

    const nextBackpack: InventoryEntry[] = [
      ...this.state.backpack,
      { instanceId: `inv-${this.nextInvId++}`, itemId, quantity: 1 },
    ];
    const nextEquipmentByClass = {
      ...this.state.equipmentByClass,
      [active]: currentLoadout,
    };
    const nextStats = computeStatsFor(
      active,
      this.state.level,
      currentLoadout,
      this.state.buffs.oathRemaining > 0
    );

    this.state = {
      ...this.state,
      equipmentByClass: nextEquipmentByClass,
      backpack: nextBackpack,
      stats: nextStats,
      hp: Math.min(this.state.hp, nextStats.maxHp),
      mp: Math.min(this.state.mp, nextStats.maxMp),
    };
    this.log('equip', `Melepas [${item?.name ?? itemId}] ke Backpack.`);
    this.onPlayEquipSound?.();
    this.onEquipmentVisualChanged?.();
    return true;
  }

  public useInventoryItem(instanceId: string): boolean {
    const idx = this.state.backpack.findIndex((e) => e.instanceId === instanceId);
    if (idx === -1) return false;
    const entry = this.state.backpack[idx];
    const item = ITEMS_CATALOG[entry.itemId];
    if (!item) return false;

    if (item.slot) {
      return this.equipFromBackpack(instanceId);
    }

    if (item.category === 'skillTome' && item.teachesSkillId) {
      const skill = SKILLS_CATALOG[item.teachesSkillId];
      if (!skill) return false;
      if (this.state.unlockedSkills.includes(skill.id)) {
        this.log('system', `Skill [${skill.name}] sudah dikuasai.`);
        return false;
      }
      const nextBackpack = [...this.state.backpack];
      nextBackpack.splice(idx, 1);
      const nextUnlocked = [...this.state.unlockedSkills, skill.id];
      this.state = {
        ...this.state,
        backpack: nextBackpack,
        unlockedSkills: nextUnlocked,
      };
      this.log('loot', `Mempelajari skill rahasia [${skill.name}]! Pasang lewat Skill Book [K].`);
      this.onPlayEquipSound?.();
      return true;
    }

    if (item.category === 'consumable' && item.consumableEffect) {
      const { healHp = 0, restoreMp = 0 } = item.consumableEffect;
      const nextHp = Math.min(this.state.stats.maxHp, this.state.hp + healHp);
      const nextMp = Math.min(this.state.stats.maxMp, this.state.mp + restoreMp);
      const nextBackpack = [...this.state.backpack];
      if (entry.quantity > 1) {
        nextBackpack[idx] = { ...entry, quantity: entry.quantity - 1 };
      } else {
        nextBackpack.splice(idx, 1);
      }
      this.state = {
        ...this.state,
        hp: nextHp,
        mp: nextMp,
        backpack: nextBackpack,
      };
      const parts: string[] = [];
      if (healHp > 0) parts.push(`+${healHp} HP`);
      if (restoreMp > 0) parts.push(`+${restoreMp} MP`);
      this.log('combat', `Menggunakan [${item.name}] (${parts.join(', ')}).`);
      this.onPlayEquipSound?.();
      return true;
    }

    return false;
  }

  public addItemToBackpack(itemId: string, qty = 1): void {
    const item = ITEMS_CATALOG[itemId];
    if (!item) return;
    const nextBackpack = [...this.state.backpack];

    if (item.category === 'consumable') {
      const existing = nextBackpack.findIndex((e) => e.itemId === itemId);
      if (existing !== -1) {
        nextBackpack[existing] = {
          ...nextBackpack[existing],
          quantity: nextBackpack[existing].quantity + qty,
        };
      } else {
        nextBackpack.push({ instanceId: `inv-${this.nextInvId++}`, itemId, quantity: qty });
      }
    } else {
      for (let i = 0; i < qty; i++) {
        nextBackpack.push({ instanceId: `inv-${this.nextInvId++}`, itemId, quantity: 1 });
      }
    }

    this.state = { ...this.state, backpack: nextBackpack };
    this.log('loot', `Mendapatkan [${item.name}] masuk ke Backpack.`);
  }

  public assignSkillToSlot(slotIndex: number, skillId: string): void {
    if (slotIndex < 0 || slotIndex > 4) return;
    const skill = SKILLS_CATALOG[skillId];
    if (!skill || skill.classId !== this.state.activeClass) return;
    if (!this.state.unlockedSkills.includes(skillId)) return;

    const active = this.state.activeClass;
    const bar = [...this.state.skillBarByClass[active]];
    // Swap if already slotted elsewhere
    const existingIdx = bar.indexOf(skillId);
    if (existingIdx !== -1 && existingIdx !== slotIndex) {
      bar[existingIdx] = bar[slotIndex];
    }
    bar[slotIndex] = skillId;

    this.state = {
      ...this.state,
      skillBarByClass: {
        ...this.state.skillBarByClass,
        [active]: bar,
      },
    };
    this.log('equip', `Slot [${slotIndex + 1}] diisi skill [${skill.name}].`);
    this.onPlayEquipSound?.();
  }

  public clearSkillSlot(slotIndex: number): void {
    if (slotIndex < 0 || slotIndex > 4) return;
    const active = this.state.activeClass;
    const bar = [...this.state.skillBarByClass[active]];
    bar[slotIndex] = null;
    this.state = {
      ...this.state,
      skillBarByClass: {
        ...this.state.skillBarByClass,
        [active]: bar,
      },
    };
    this.emit();
  }

  public updateRuntime(patch: Partial<GameStateSnapshot>): void {
    let stats = this.state.stats;
    if (patch.buffs && (patch.buffs.oathRemaining > 0) !== (this.state.buffs.oathRemaining > 0)) {
      stats = computeStatsFor(
        this.state.activeClass,
        this.state.level,
        this.state.equipmentByClass[this.state.activeClass],
        patch.buffs.oathRemaining > 0
      );
    }
    this.state = { ...this.state, ...patch, stats };
    this.emit();
  }

  public grantXp(amount: number): void {
    let xp = this.state.xp + amount;
    let level = this.state.level;
    let xpToNext = this.state.xpToNext;
    let leveledUp = false;

    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(xpToNext * 1.45);
      leveledUp = true;
    }

    const stats = computeStatsFor(
      this.state.activeClass,
      level,
      this.state.equipmentByClass[this.state.activeClass],
      this.state.buffs.oathRemaining > 0
    );

    this.state = {
      ...this.state,
      level,
      xp,
      xpToNext,
      stats,
      hp: leveledUp ? stats.maxHp : this.state.hp,
      mp: leveledUp ? stats.maxMp : this.state.mp,
    };

    if (leveledUp) {
      this.log('system', `LEVEL UP! Mencapai Level ${level}. HP & MP pulih penuh.`);
    } else {
      this.emit();
    }
  }

  public updateSettings(patch: Partial<VisualSettings>): void {
    this.state = {
      ...this.state,
      settings: { ...this.state.settings, ...patch },
    };
    this.onSettingsChanged?.();
    this.emit();
  }
}

export const gameStore = new GameStore();
