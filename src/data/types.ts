export type ClassId = 'samurai' | 'knight' | 'valkyrie';

export type EquipSlot =
  | 'head'
  | 'chest'
  | 'shoulders'
  | 'hands'
  | 'legs'
  | 'back'
  | 'mainHand'
  | 'offHand'
  | 'mountGear';

export type ItemCategory =
  | 'weapon'
  | 'armor'
  | 'mount'
  | 'skillTome'
  | 'consumable';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type VisualStyle =
  | 'kabuto'
  | 'kasa'
  | 'hachimaki'
  | 'greatHelm'
  | 'sallet'
  | 'circlet'
  | 'oyoroi'
  | 'kosode'
  | 'plateCuirass'
  | 'chainmail'
  | 'sode'
  | 'pauldrons'
  | 'kote'
  | 'gauntlets'
  | 'hakamaSuneate'
  | 'greaves'
  | 'sashimono'
  | 'jinbaori'
  | 'heraldicCape'
  | 'katana'
  | 'odachi'
  | 'bokken'
  | 'longsword'
  | 'claymore'
  | 'warhammer'
  | 'wakizashi'
  | 'warFan'
  | 'kiteShield'
  | 'towerShield'
  | 'samuraiKura'
  | 'samuraiGoldenBamen'
  | 'knightCrimsonTack'
  | 'knightSteelBarding'
  | 'valkyrieTiara'
  | 'wingedHelm'
  | 'valkyrieCorset'
  | 'silkenCuirass'
  | 'valkyrieWings'
  | 'valkyrieBracers'
  | 'valkyrieThighBoots'
  | 'valkyrieRibbon'
  | 'runebladeRapier'
  | 'valkyrieSpear'
  | 'wingedBuckler'
  | 'valkyrieSilkTack'
  | 'valkyrieSilverBarding';

export interface ItemStats {
  atk?: number;
  def?: number;
  hp?: number;
  mp?: number;
  crit?: number;
  spd?: number;
}

export interface ItemVisualSpec {
  style: VisualStyle;
  primaryColor: number;
  accentColor: number;
  emissiveColor?: number;
}

export interface GameItem {
  id: string;
  name: string;
  category: ItemCategory;
  slot?: EquipSlot;
  classLock?: ClassId;
  rarity: Rarity;
  asciiArt: string[];
  description: string;
  stats: ItemStats;
  visual?: ItemVisualSpec;
  consumableEffect?: {
    healHp?: number;
    restoreMp?: number;
  };
  teachesSkillId?: string;
}

export interface InventoryEntry {
  instanceId: string;
  itemId: string;
  quantity: number;
}

export type EquipmentLoadout = Record<EquipSlot, string | null>;

export type SkillVfxType =
  | 'iaidoDash'
  | 'blossomCyclone'
  | 'dragonWave'
  | 'thunderBolt'
  | 'waterParry'
  | 'cavalryArc'
  | 'eclipseSlash'
  | 'vanguardCleave'
  | 'aegisCharge'
  | 'consecrateRing'
  | 'judgementPillar'
  | 'whirlwindSteel'
  | 'oathAura'
  | 'sovereignLance';

export interface SkillDefinition {
  id: string;
  name: string;
  subtitle: string;
  classId: ClassId;
  asciiGlyph: string;
  asciiEmblem: string[];
  mpCost: number;
  cooldown: number;
  damageMultiplier: number;
  range: number;
  radius: number;
  vfxType: SkillVfxType;
  vfxColor: number;
  mountedBonus?: number;
  healPercent?: number;
  shieldDuration?: number;
  buffDuration?: number;
  stunDuration?: number;
  description: string;
  unlockedByDefault: boolean;
}

export interface ComputedStats {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  crit: number;
  spd: number;
  gearScore: number;
}

export interface CombatLogEntry {
  id: number;
  timestamp: string;
  category: 'combat' | 'loot' | 'equip' | 'mount' | 'system';
  text: string;
}

export interface ProjectedLabel {
  id: string;
  name: string;
  subtitle?: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'player' | 'horse' | 'enemy' | 'boss' | 'loot' | 'shrine';
  hpRatio?: number;
  targeted?: boolean;
}

export interface FloatingDamage {
  id: number;
  text: string;
  x: number;
  y: number;
  kind: 'damage' | 'crit' | 'heal' | 'enemyHit' | 'status';
  age: number;
}

export interface MinimapEntity {
  id: string;
  x: number;
  z: number;
  kind: 'player' | 'horse' | 'enemy' | 'boss' | 'loot' | 'shrine';
}

export type AsciiDensity = 'fine' | 'balanced' | 'coarse';
export type ColorMode = 'reference' | 'phosphor' | 'highContrast';

export interface VisualSettings {
  density: AsciiDensity;
  colorMode: ColorMode;
  reflectionEnabled: boolean;
  bloomIntensity: number;
  brightness: number;
  soundEnabled: boolean;
  cameraZoom: number;
}

export interface WorldLightAnchor {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
  phase?: number;
}

export interface TargetSnapshot {
  id: string;
  name: string;
  title: string;
  level: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  stunned: boolean;
}

export const EQUIP_SLOT_ORDER: EquipSlot[] = [
  'head',
  'chest',
  'shoulders',
  'hands',
  'legs',
  'back',
  'mainHand',
  'offHand',
  'mountGear',
];

export const EQUIP_SLOT_LABELS: Record<EquipSlot, string> = {
  head: 'HEAD',
  chest: 'CHEST',
  shoulders: 'SHOULDERS',
  hands: 'HANDS',
  legs: 'LEGS',
  back: 'BACK',
  mainHand: 'MAIN HAND',
  offHand: 'OFF HAND',
  mountGear: 'MOUNT GEAR',
};
