import { ClassId, EquipmentLoadout, InventoryEntry } from './types';

export interface ClassPreset {
  id: ClassId;
  name: string;
  title: string;
  bodyType: 'masculine' | 'feminine';
  horseName: string;
  horseCoatColor: number;
  horseManeColor: number;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseDef: number;
  baseCrit: number;
  baseSpd: number;
  starterEquipment: EquipmentLoadout;
  starterSkillBar: (string | null)[];
}

export const CLASS_ORDER: ClassId[] = ['samurai', 'knight', 'valkyrie'];

export function getNextClassId(current: ClassId): ClassId {
  const idx = CLASS_ORDER.indexOf(current);
  return CLASS_ORDER[(idx + 1) % CLASS_ORDER.length];
}

export const CLASS_PRESETS: Record<ClassId, ClassPreset> = {
  samurai: {
    id: 'samurai',
    name: 'Samurai',
    title: 'Ronin of the Mist',
    bodyType: 'masculine',
    horseName: 'Shirokaze',
    horseCoatColor: 0xe6eff8,
    horseManeColor: 0x2a313d,
    baseHp: 220,
    baseMp: 110,
    baseAtk: 26,
    baseDef: 14,
    baseCrit: 14,
    baseSpd: 100,
    starterEquipment: {
      head: 'samurai_kasa',
      chest: 'samurai_oyoroi',
      shoulders: 'samurai_sode',
      hands: 'samurai_kote',
      legs: 'samurai_hakama',
      back: 'samurai_sashimono',
      mainHand: 'samurai_katana',
      offHand: 'samurai_wakizashi',
      mountGear: 'mount_samurai_kura',
    },
    starterSkillBar: [
      'samurai_iaido',
      'samurai_blossom',
      'samurai_dragon',
      'samurai_thunder',
      'samurai_parry',
    ],
  },
  knight: {
    id: 'knight',
    name: 'Kesatria',
    title: 'Sanctuary Vanguard',
    bodyType: 'masculine',
    horseName: 'Valiant Destrier',
    horseCoatColor: 0xd8e2ed,
    horseManeColor: 0x3b3530,
    baseHp: 280,
    baseMp: 100,
    baseAtk: 24,
    baseDef: 22,
    baseCrit: 9,
    baseSpd: 94,
    starterEquipment: {
      head: 'knight_greathelm',
      chest: 'knight_plate',
      shoulders: 'knight_pauldrons',
      hands: 'knight_gauntlets',
      legs: 'knight_greaves',
      back: 'knight_cape',
      mainHand: 'knight_longsword',
      offHand: 'knight_kiteshield',
      mountGear: 'mount_knight_barding',
    },
    starterSkillBar: [
      'knight_cleave',
      'knight_charge',
      'knight_consecrate',
      'knight_judgement',
      'knight_whirlwind',
    ],
  },
  valkyrie: {
    id: 'valkyrie',
    name: 'Valkyrie',
    title: 'Silverwing Blade-Knight',
    bodyType: 'feminine',
    horseName: 'Aurelia',
    horseCoatColor: 0xf4f7fc,
    horseManeColor: 0xe2c78a,
    baseHp: 235,
    baseMp: 125,
    baseAtk: 28,
    baseDef: 15,
    baseCrit: 17,
    baseSpd: 108,
    starterEquipment: {
      head: 'valkyrie_tiara',
      chest: 'valkyrie_corset',
      shoulders: 'valkyrie_wings',
      hands: 'valkyrie_bracers',
      legs: 'valkyrie_boots',
      back: 'valkyrie_ribbons',
      mainHand: 'valkyrie_rapier',
      offHand: 'valkyrie_buckler',
      mountGear: 'mount_valkyrie_silk',
    },
    starterSkillBar: [
      'valkyrie_waltz',
      'valkyrie_rose',
      'valkyrie_spear',
      'valkyrie_ribbon',
      'valkyrie_wave',
    ],
  },
};

export const STARTER_BACKPACK: InventoryEntry[] = [
  { instanceId: 'inv-1', itemId: 'samurai_kabuto', quantity: 1 },
  { instanceId: 'inv-2', itemId: 'samurai_kosode', quantity: 1 },
  { instanceId: 'inv-3', itemId: 'samurai_odachi', quantity: 1 },
  { instanceId: 'inv-4', itemId: 'samurai_naginata', quantity: 1 },
  { instanceId: 'inv-5', itemId: 'mount_samurai_bamen', quantity: 1 },
  { instanceId: 'inv-6', itemId: 'knight_sallet', quantity: 1 },
  { instanceId: 'inv-7', itemId: 'knight_halo_crown', quantity: 1 },
  { instanceId: 'inv-8', itemId: 'knight_claymore', quantity: 1 },
  { instanceId: 'inv-9', itemId: 'knight_towershield', quantity: 1 },
  { instanceId: 'inv-10', itemId: 'mount_knight_tack', quantity: 1 },
  { instanceId: 'inv-11', itemId: 'valkyrie_winged_helm', quantity: 1 },
  { instanceId: 'inv-12', itemId: 'valkyrie_silk_bodice', quantity: 1 },
  { instanceId: 'inv-13', itemId: 'valkyrie_spear', quantity: 1 },
  { instanceId: 'inv-14', itemId: 'mount_valkyrie_barding', quantity: 1 },
  { instanceId: 'inv-15', itemId: 'tome_eclipse_slash', quantity: 1 },
  { instanceId: 'inv-16', itemId: 'tome_sovereign_lance', quantity: 1 },
  { instanceId: 'inv-17', itemId: 'tome_seraph_dive', quantity: 1 },
  { instanceId: 'inv-18', itemId: 'consumable_crimson_flask', quantity: 5 },
  { instanceId: 'inv-19', itemId: 'consumable_mist_elixir', quantity: 4 },
];
