import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { CLASS_PRESETS } from '../data/classes';
import { ITEMS_CATALOG } from '../data/items';
import {
  ClassId,
  EQUIP_SLOT_LABELS,
  EQUIP_SLOT_ORDER,
  EquipSlot,
  EquipmentLoadout,
  GameItem,
  ItemCategory,
  ItemStats,
} from '../data/types';
import { gameStore } from '../state/gameStore';

interface BackpackModalProps {
  onClose: () => void;
}

type FilterTab = 'all' | ItemCategory;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'weapon', label: 'Senjata' },
  { id: 'armor', label: 'Armor' },
  { id: 'mount', label: 'Kuda' },
  { id: 'skillTome', label: 'Skill Tome' },
  { id: 'consumable', label: 'Ramuan' },
];

function formatStatDelta(candidate: ItemStats, current?: ItemStats): string[] {
  const keys: (keyof ItemStats)[] = ['atk', 'def', 'hp', 'mp', 'crit', 'spd'];
  const labels: Record<keyof ItemStats, string> = {
    atk: 'ATK',
    def: 'DEF',
    hp: 'HP',
    mp: 'MP',
    crit: 'CRIT%',
    spd: 'SPD',
  };
  const lines: string[] = [];
  for (const k of keys) {
    const val = candidate[k] ?? 0;
    const cur = current?.[k] ?? 0;
    const diff = val - cur;
    if (val !== 0 || diff !== 0) {
      const signVal = val > 0 ? `+${val}` : `${val}`;
      const diffStr = current && diff !== 0 ? ` (${diff > 0 ? `+${diff}` : diff})` : '';
      lines.push(`${labels[k]} ${signVal}${diffStr}`);
    }
  }
  return lines;
}

/**
 * Generates a live reactive ASCII Paperdoll preview of the Hero + Companion Horse
 * reflecting every single equipped or unequipped slot in real time!
 */
function buildLivePaperdollAscii(classId: ClassId, loadout: EquipmentLoadout): string {
  const head = loadout.head ? ITEMS_CATALOG[loadout.head]?.visual?.style : null;
  const chest = loadout.chest ? ITEMS_CATALOG[loadout.chest]?.visual?.style : null;
  const sh = loadout.shoulders ? ITEMS_CATALOG[loadout.shoulders]?.visual?.style : null;
  const hands = loadout.hands ? ITEMS_CATALOG[loadout.hands]?.visual?.style : null;
  const legs = loadout.legs ? ITEMS_CATALOG[loadout.legs]?.visual?.style : null;
  const back = loadout.back ? ITEMS_CATALOG[loadout.back]?.visual?.style : null;
  const mh = loadout.mainHand ? ITEMS_CATALOG[loadout.mainHand]?.visual?.style : null;
  const oh = loadout.offHand ? ITEMS_CATALOG[loadout.offHand]?.visual?.style : null;
  const mg = loadout.mountGear ? ITEMS_CATALOG[loadout.mountGear]?.visual?.style : null;

  // Dedicated sculpted feminine Valkyrie ASCII Paperdoll silhouette!
  if (classId === 'valkyrie') {
    const vHead1 =
      head === 'wingedHelm'
        ? ' \\\\\\_/==\\_/// '
        : head === 'valkyrieTiara'
        ? '  \\\\_(**)_//  '
        : '     .__.     ';
    const vHead2 = '   ~/(o_o)\\~  ';
    const vShL = sh === 'valkyrieWings' ? '//= ' : '  ~ ';
    const vShR = sh === 'valkyrieWings' ? ' =\\\\' : ' ~  ';
    const vBust =
      chest === 'valkyrieCorset'
        ? '(##\\_/##)'
        : chest === 'silkenCuirass'
        ? '(~~\\_/~~)'
        : '(  \\_/  )';
    const vWaist = back === 'valkyrieRibbon' ? '~   )  (   ~' : '    )  (    ';
    const vOff = oh === 'wingedBuckler' ? '(*)' : hands ? '(#)' : ' | ';
    const vMain = mh === 'valkyrieSpear' ? '/^\\' : mh === 'runebladeRapier' ? '// ' : hands ? '(#)' : ' | ';
    const vHips = legs === 'valkyrieThighBoots' ? ' \\==(**)==/ ' : '  ( ==== )  ';
    const vThighs = legs === 'valkyrieThighBoots' ? '  |  ||  |  ' : '  |  ||  |  ';
    const vBoots = legs === 'valkyrieThighBoots' ? '  [##][##]  ' : '   ||  ||   ';
    const vHorseHead = mg === 'valkyrieSilverBarding' ? ' \\=]> ' : '  _/> ';
    const vHorseBody =
      mg === 'valkyrieSilverBarding'
        ? '/[#**#]\\'
        : mg === 'valkyrieSilkTack'
        ? '/[~**~]\\'
        : '/(    )\\';
    const vHorseLegs = mg ? ' |\\  /| ' : ' |    | ';

    return [
      ` ${vHead1}   ${vHorseHead}`,
      ` ${vHead2}  / ||  `,
      `${vShL}${vBust}${vShR} ${vHorseBody}`,
      ` ${vOff}${vWaist}${vMain}${vHorseLegs}`,
      `   ${vHips}    /  \\ `,
      `   ${vThighs}   AURELIA`,
      `   ${vBoots}`,
      '  [ VALKYRIE + AURELIA ]',
    ].join('\n');
  }

  const bannerTop = back === 'sashimono' ? '|==|' : '    ';
  const headLine1 =
    head === 'kasa'
      ? '  _/===\\_  '
      : head === 'kabuto'
      ? ' \\\\_(^)_// '
      : head === 'greatHelm'
      ? '   _~#~_   '
      : head === 'circlet'
      ? '  ^ /|\\ ^  '
      : head === 'sallet'
      ? '   .---.   '
      : '    ._.    ';
  const headLine2 =
    head === 'kasa'
      ? ' /_______\\ '
      : head === 'kabuto'
      ? '  |[###]|  '
      : head === 'greatHelm'
      ? '  |[=+=]|  '
      : head === 'sallet'
      ? '  /===\\_\\  '
      : '   (o_o)   ';

  const shL = sh === 'sode' ? '[=]' : sh === 'pauldrons' ? '(#' : ' / ';
  const shR = sh === 'sode' ? '[=]' : sh === 'pauldrons' ? '#)' : ' \\ ';
  const torso =
    chest === 'oyoroi'
      ? '|###|'
      : chest === 'plateCuirass'
      ? '|#+|'
      : chest === 'chainmail'
      ? '|:::|'
      : chest === 'kosode'
      ? '|\\_/|'
      : '|   |';
  const offStr =
    oh === 'towerShield'
      ? '[+##]'
      : oh === 'kiteShield'
      ? '[+]'
      : oh === 'warFan'
      ? '\\|/'
      : oh === 'wakizashi'
      ? '// '
      : hands
      ? '[#]'
      : ' | ';
  const mainStr =
    mh === 'odachi'
      ? '///~'
      : mh === 'katana'
      ? '//  '
      : mh === 'claymore'
      ? '[||]'
      : mh === 'longsword'
      ? ' || '
      : mh === 'warhammer'
      ? '/#\\'
      : hands
      ? '[#]'
      : ' | ';

  const legStr =
    legs === 'hakamaSuneate'
      ? '  /| |\\  '
      : legs === 'greaves'
      ? '  [#][#] '
      : '   | |   ';
  const capeLine = back === 'heraldicCape' ? '~~' : back === 'jinbaori' ? '::' : '  ';

  // Companion Horse silhouette beside hero
  const horseHead =
    mg === 'samuraiGoldenBamen'
      ? '  \\^/> '
      : mg === 'knightSteelBarding'
      ? '  [=]> '
      : '   _/> ';
  const horseBody =
    mg === 'knightSteelBarding'
      ? ' /[##+]\\'
      : mg === 'samuraiGoldenBamen'
      ? ' /[#**#]\\'
      : mg
      ? ' /[====]\\'
      : ' /(    )\\';
  const horseLegs = mg ? '  |[  ]| ' : '  |    | ';
  const label = classId === 'samurai' ? 'SAMURAI + SHIROKAZE' : 'KESATRIA + DESTRIER';

  return [
    `  ${bannerTop} ${headLine1}   ${horseHead}`,
    `  ${bannerTop} ${headLine2}  / ||  `,
    `  ${capeLine}${shL}${torso}${shR}  ${horseBody}`,
    ` ${offStr.padStart(4)} ${torso} ${mainStr.padEnd(4)}${horseLegs}`,
    `     ${legStr}    /  \\  `,
    `  [ ${label} ]`,
  ].join('\n');
}

export const BackpackModal: React.FC<BackpackModalProps> = ({ onClose }) => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);

  const activeLoadout = state.equipmentByClass[state.activeClass];
  const preset = CLASS_PRESETS[state.activeClass];

  const livePaperdoll = useMemo(
    () => buildLivePaperdollAscii(state.activeClass, activeLoadout),
    [state.activeClass, activeLoadout]
  );

  const filteredItems = useMemo(() => {
    return state.backpack.filter((entry) => {
      const item = ITEMS_CATALOG[entry.itemId];
      if (!item) return false;
      if (filter === 'all') return true;
      return item.category === filter;
    });
  }, [state.backpack, filter]);

  const selectedEntry =
    state.backpack.find((e) => e.instanceId === selectedInstanceId) ??
    filteredItems[0] ??
    null;
  const selectedItem: GameItem | null = selectedEntry
    ? ITEMS_CATALOG[selectedEntry.itemId] ?? null
    : null;

  const equippedForSelectedSlot =
    selectedItem?.slot && activeLoadout[selectedItem.slot]
      ? ITEMS_CATALOG[activeLoadout[selectedItem.slot]!]
      : undefined;

  const handleUnequipAll = () => {
    for (const slot of EQUIP_SLOT_ORDER) {
      if (activeLoadout[slot]) {
        gameStore.unequipSlot(slot);
      }
    }
  };

  const handleEquipSlotAction = (slot: EquipSlot) => {
    if (activeLoadout[slot]) {
      gameStore.unequipSlot(slot);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backpack-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-frame">
        <div className="ascii-panel-header">
          <span id="backpack-modal-title">
            EQUIPMENT PAPERDOLL &amp; BACKPACK [{preset.name.toUpperCase()} / {preset.horseName}]
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`ascii-btn${state.activeClass === 'samurai' ? ' ascii-btn--active' : ''}`}
              onClick={() => gameStore.switchClass('samurai')}
            >
              Samurai
            </button>
            <button
              type="button"
              className={`ascii-btn${state.activeClass === 'knight' ? ' ascii-btn--active' : ''}`}
              onClick={() => gameStore.switchClass('knight')}
            >
              Kesatria
            </button>
            <button
              type="button"
              className={`ascii-btn${state.activeClass === 'valkyrie' ? ' ascii-btn--active' : ''}`}
              onClick={() => gameStore.switchClass('valkyrie')}
            >
              Valkyrie
            </button>
            <button type="button" className="ascii-btn" onClick={onClose} aria-label="Tutup Backpack">
              [Esc] Tutup
            </button>
          </div>
        </div>

        <div className="modal-body backpack-layout">
          {/* LEFT: Live ASCII Paperdoll Silhouette + 9 Modular Equipment Slots */}
          <section aria-label="Slot Equipment Terpasang">
            <pre
              style={{
                padding: '8px 10px',
                marginBottom: 8,
                background: '#05080e',
                border: '1px solid var(--border-bright)',
                color: 'var(--accent-amber)',
                fontSize: 11,
                lineHeight: 1.2,
                textAlign: 'center',
                overflowX: 'auto',
              }}
              aria-label="Pratinjau ASCII Karakter dan Kuda"
            >
              {livePaperdoll}
            </pre>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 6,
              }}
            >
              <strong style={{ fontSize: 11 }}>9 SLOT TERPASANG (Klik untuk Lepas)</strong>
              <button
                type="button"
                className="ascii-btn ascii-btn--danger"
                style={{ minHeight: 26, padding: '2px 8px', fontSize: 11 }}
                onClick={handleUnequipAll}
              >
                Lepas Semua
              </button>
            </div>

            <div className="paperdoll-grid">
              {EQUIP_SLOT_ORDER.map((slot) => {
                const itemId = activeLoadout[slot];
                const item = itemId ? ITEMS_CATALOG[itemId] : null;
                return (
                  <button
                    key={slot}
                    type="button"
                    className="equip-slot-row"
                    onClick={() => handleEquipSlotAction(slot)}
                    disabled={!item}
                    title={item ? `Klik untuk melepas ${item.name} ke Backpack` : `Slot ${slot} kosong`}
                  >
                    <span className="equip-slot-label">{EQUIP_SLOT_LABELS[slot]}</span>
                    <span
                      className={`equip-slot-item ${item ? `rarity-${item.rarity}` : ''}`}
                      style={!item ? { color: 'var(--text-muted)', fontWeight: 400 } : undefined}
                    >
                      {item ? item.name : '[Kosong]'}
                    </span>
                    {item && (
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>[Lepas]</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="stat-summary-grid" style={{ marginTop: 8 }}>
              <div>ATK: <strong>{state.stats.atk}</strong></div>
              <div>DEF: <strong>{state.stats.def}</strong></div>
              <div>HP: <strong>{state.stats.maxHp}</strong></div>
              <div>MP: <strong>{state.stats.maxMp}</strong></div>
              <div>CRIT: <strong>{state.stats.crit}%</strong></div>
              <div>SPD: <strong>{state.stats.spd}</strong></div>
            </div>
          </section>

          {/* RIGHT: Shared Backpack Inventory with 5-Line ASCII Equipment Art */}
          <section aria-label="Isi Backpack">
            <div className="filter-tabs" role="tablist" aria-label="Filter Kategori Item">
              {FILTER_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === t.id}
                  className={`ascii-btn${filter === t.id ? ' ascii-btn--active' : ''}`}
                  style={{ minHeight: 28, padding: '3px 9px', fontSize: 11 }}
                  onClick={() => setFilter(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <div className="empty-state">
                Tidak ada item pada kategori ini di Backpack. Kalahkan musuh di Ruined Castle Grounds
                atau lepas equipment terpasang untuk mengisinya.
              </div>
            ) : (
              <div className="inv-grid">
                {filteredItems.map((entry) => {
                  const item = ITEMS_CATALOG[entry.itemId];
                  if (!item) return null;
                  const wrongClass = Boolean(item.classLock && item.classLock !== state.activeClass);
                  const isSelected = selectedEntry?.instanceId === entry.instanceId;
                  return (
                    <button
                      key={entry.instanceId}
                      type="button"
                      className={`inv-card${isSelected ? ' inv-card--selected' : ''}`}
                      onClick={() => setSelectedInstanceId(entry.instanceId)}
                      onDoubleClick={() => gameStore.useInventoryItem(entry.instanceId)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                        <span className={`rarity-${item.rarity}`} style={{ fontSize: 11, fontWeight: 700 }}>
                          {item.name}
                        </span>
                        {entry.quantity > 1 && (
                          <span style={{ fontSize: 10, color: 'var(--accent-amber)' }}>
                            x{entry.quantity}
                          </span>
                        )}
                      </div>
                      <pre className="inv-ascii">{item.asciiArt.join('\n')}</pre>
                      <div style={{ fontSize: 10, color: wrongClass ? 'var(--semantic-crimson)' : 'var(--text-muted)' }}>
                        {item.slot ? EQUIP_SLOT_LABELS[item.slot] : item.category.toUpperCase()}
                        {item.classLock ? ` | ${CLASS_PRESETS[item.classLock].name}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedEntry && selectedItem && (
              <div className="inspector-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <strong className={`rarity-${selectedItem.rarity}`} style={{ fontSize: 13 }}>
                      {selectedItem.name}
                    </strong>
                    <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>
                      [{selectedItem.rarity.toUpperCase()}]
                      {selectedItem.classLock
                        ? ` Khusus ${CLASS_PRESETS[selectedItem.classLock].name}`
                        : ' Universal'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {selectedItem.classLock && selectedItem.classLock !== state.activeClass ? (
                      <button
                        type="button"
                        className="ascii-btn ascii-btn--primary"
                        onClick={() => {
                          gameStore.switchClass(selectedItem.classLock!);
                          gameStore.useInventoryItem(selectedEntry.instanceId);
                        }}
                      >
                        Ganti ke {CLASS_PRESETS[selectedItem.classLock].name} &amp; Pasang
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ascii-btn ascii-btn--primary"
                        onClick={() => gameStore.useInventoryItem(selectedEntry.instanceId)}
                      >
                        {selectedItem.slot
                          ? 'Pasang Equipment'
                          : selectedItem.category === 'skillTome'
                          ? 'Pelajari Skill'
                          : 'Gunakan'}
                      </button>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{selectedItem.description}</p>

                {selectedItem.slot && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11, color: 'var(--semantic-moss)' }}>
                    {formatStatDelta(selectedItem.stats, equippedForSelectedSlot?.stats).map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
