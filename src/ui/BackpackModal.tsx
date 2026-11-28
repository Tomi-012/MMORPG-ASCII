import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { CLASS_PRESETS } from '../data/classes';
import { ITEMS_CATALOG } from '../data/items';
import {
  EQUIP_SLOT_LABELS,
  EQUIP_SLOT_ORDER,
  EquipSlot,
  GameItem,
  ItemCategory,
  ItemStats,
} from '../data/types';
import { gameStore } from '../state/gameStore';
import { renderItemMicroAsciiDataUrl } from './ItemAsciiRenderer';

interface BackpackModalProps {
  onClose: () => void;
}

type FilterTab = 'all' | ItemCategory;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'weapon', label: 'Senjata' },
  { id: 'armor', label: 'Armor' },
  { id: 'mount', label: 'Kuda' },
  { id: 'skillTome', label: 'Tome' },
  { id: 'consumable', label: 'Ramuan' },
];

function formatStatLine(candidate: ItemStats, current?: ItemStats): string[] {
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

function renderSmallBar(cur: number, max: number, width = 12): string {
  const ratio = Math.max(0, Math.min(1, cur / Math.max(1, max)));
  const fill = Math.round(ratio * width);
  return '█'.repeat(fill) + '░'.repeat(width - fill);
}

/**
 * Reference 9-inspired ARPG Spatial Paperdoll & 10-column Micro-ASCII Inventory Modal.
 */
export const BackpackModal: React.FC<BackpackModalProps> = ({ onClose }) => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [inspected, setInspected] = useState<{
    source: 'bag' | 'slot';
    instanceId?: string;
    slot?: EquipSlot;
  } | null>(null);

  const activeLoadout = state.equipmentByClass[state.activeClass];
  const preset = CLASS_PRESETS[state.activeClass];

  const filteredItems = useMemo(() => {
    return state.backpack.filter((entry) => {
      const item = ITEMS_CATALOG[entry.itemId];
      if (!item) return false;
      if (filter === 'all') return true;
      return item.category === filter;
    });
  }, [state.backpack, filter]);

  // Resolve active inspected item (hovered/selected slot or bag tile)
  let inspectedItem: GameItem | null = null;
  let inspectedEntryId: string | null = null;
  let inspectedSlotName: EquipSlot | null = null;

  if (inspected?.source === 'slot' && inspected.slot) {
    const itemId = activeLoadout[inspected.slot];
    if (itemId) {
      inspectedItem = ITEMS_CATALOG[itemId] ?? null;
      inspectedSlotName = inspected.slot;
    }
  } else if (inspected?.source === 'bag' && inspected.instanceId) {
    const found = state.backpack.find((e) => e.instanceId === inspected.instanceId);
    if (found) {
      inspectedEntryId = found.instanceId;
      inspectedItem = ITEMS_CATALOG[found.itemId] ?? null;
    }
  }

  if (!inspectedItem && filteredItems[0]) {
    inspectedEntryId = filteredItems[0].instanceId;
    inspectedItem = ITEMS_CATALOG[filteredItems[0].itemId] ?? null;
  }

  const equippedForComparison =
    !inspectedSlotName && inspectedItem?.slot && activeLoadout[inspectedItem.slot]
      ? ITEMS_CATALOG[activeLoadout[inspectedItem.slot]!]
      : undefined;

  const handleUnequipAll = () => {
    for (const slot of EQUIP_SLOT_ORDER) {
      if (activeLoadout[slot]) {
        gameStore.unequipSlot(slot);
      }
    }
  };

  const renderPaperdollSlot = (
    slot: EquipSlot,
    areaClass: string,
    wPx: number,
    hPx: number,
    cols: number,
    rows: number
  ) => {
    const itemId = activeLoadout[slot];
    const item = itemId ? ITEMS_CATALOG[itemId] : null;
    const isInspected = inspectedSlotName === slot;
    const src = item ? renderItemMicroAsciiDataUrl(item, wPx, hPx, cols, rows) : null;

    return (
      <button
        key={slot}
        type="button"
        className={`arpg-slot ${areaClass}${isInspected ? ' arpg-slot--active' : ''}`}
        onMouseEnter={() => setInspected({ source: 'slot', slot })}
        onFocus={() => setInspected({ source: 'slot', slot })}
        onClick={() => {
          if (item) gameStore.unequipSlot(slot);
        }}
        title={item ? `${item.name} (Klik untuk melepas ke Bag)` : `Slot ${EQUIP_SLOT_LABELS[slot]} kosong`}
      >
        <span className="arpg-slot-label">{EQUIP_SLOT_LABELS[slot]}</span>
        {src ? (
          <img src={src} alt={item!.name} className="arpg-slot-img" />
        ) : (
          <span className="arpg-slot-empty">[KOSONG]</span>
        )}
      </button>
    );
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
      <div className="modal-frame arpg-modal">
        {/* Top Bar (Reference 9 header!) */}
        <div className="ascii-panel-header">
          <span id="backpack-modal-title">
            {state.playerName.toUpperCase()} · {preset.name.toUpperCase()} ({preset.horseName})
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
            <button type="button" className="ascii-btn ascii-btn--danger" onClick={handleUnequipAll}>
              Lepas Semua
            </button>
            <button type="button" className="ascii-btn" onClick={onClose} aria-label="Tutup Inventory">
              close (Esc)
            </button>
          </div>
        </div>

        <div className="arpg-body">
          {/* TOP: Spatial Paperdoll (9 slots + floating Inspector Tooltip side-by-side!) */}
          <div className="arpg-paperdoll-wrap">
            <div className="arpg-paperdoll-grid" aria-label="Slot Equipment Terpasang">
              {renderPaperdollSlot('mainHand', 'arpg-area-main', 96, 148, 22, 32)}
              {renderPaperdollSlot('shoulders', 'arpg-area-sh', 64, 58, 16, 14)}
              {renderPaperdollSlot('head', 'arpg-area-head', 82, 74, 20, 18)}
              {renderPaperdollSlot('back', 'arpg-area-back', 64, 58, 16, 14)}
              {renderPaperdollSlot('chest', 'arpg-area-chest', 96, 114, 22, 26)}
              {renderPaperdollSlot('offHand', 'arpg-area-off', 96, 148, 22, 32)}
              {renderPaperdollSlot('hands', 'arpg-area-hands', 92, 62, 22, 14)}
              {renderPaperdollSlot('legs', 'arpg-area-legs', 96, 74, 22, 18)}
              {renderPaperdollSlot('mountGear', 'arpg-area-mount', 92, 62, 22, 14)}
            </div>

            {/* Crisp ARPG Item Tooltip Card (Reference 9 "Sharp Blade of Ice" style!) */}
            <aside className="arpg-tooltip" aria-label="Detail Equipment">
              {inspectedItem ? (
                <>
                  <div className={`arpg-tooltip-title rarity-${inspectedItem.rarity}`}>
                    {inspectedItem.name}
                  </div>
                  <div className="arpg-tooltip-meta">
                    {inspectedItem.rarity},{' '}
                    {inspectedItem.slot ? EQUIP_SLOT_LABELS[inspectedItem.slot].toLowerCase() : inspectedItem.category}
                    {inspectedItem.classLock
                      ? ` · ${CLASS_PRESETS[inspectedItem.classLock].name}`
                      : ' · Universal'}
                  </div>

                  {inspectedItem.slot && (
                    <div className="arpg-tooltip-stats">
                      {formatStatLine(inspectedItem.stats, equippedForComparison?.stats).map((line) => (
                        <span key={line} className="arpg-stat-pill">
                          {line}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="arpg-tooltip-desc">{inspectedItem.description}</p>

                  <div className="arpg-tooltip-actions">
                    {inspectedSlotName ? (
                      <>
                        <span className="arpg-tooltip-hint">terpasang</span>
                        <button
                          type="button"
                          className="ascii-btn ascii-btn--danger"
                          onClick={() => gameStore.unequipSlot(inspectedSlotName!)}
                        >
                          Lepas ke Bag
                        </button>
                      </>
                    ) : inspectedEntryId ? (
                      <>
                        <span className="arpg-tooltip-hint">di dalam bag</span>
                        {inspectedItem.classLock && inspectedItem.classLock !== state.activeClass ? (
                          <button
                            type="button"
                            className="ascii-btn ascii-btn--primary"
                            onClick={() => {
                              gameStore.switchClass(inspectedItem!.classLock!);
                              gameStore.useInventoryItem(inspectedEntryId!);
                            }}
                          >
                            Ganti ke {CLASS_PRESETS[inspectedItem.classLock].name} &amp; Pasang
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ascii-btn ascii-btn--primary"
                            onClick={() => gameStore.useInventoryItem(inspectedEntryId!)}
                          >
                            {inspectedItem.slot
                              ? 'Pasang Equipment'
                              : inspectedItem.category === 'skillTome'
                              ? 'Pelajari Skill'
                              : 'Gunakan'}
                          </button>
                        )}
                      </>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="empty-state">Arahkan kursor atau pilih item untuk melihat detail.</div>
              )}
            </aside>
          </div>

          {/* MIDDLE: Horizontal ARPG Stat Strip (Reference 9 middle bar!) */}
          <div className="arpg-stat-strip" aria-label="Ringkasan Statistik Karakter">
            <span>
              level <strong>{state.level}</strong>
            </span>
            <span>
              XP <code style={{ color: 'var(--accent-amber)' }}>{renderSmallBar(state.xp, state.xpToNext)}</code>{' '}
              {state.xp}/{state.xpToNext}
            </span>
            <span>
              HP <strong style={{ color: 'var(--semantic-crimson)' }}>{state.hp}/{state.stats.maxHp}</strong>
            </span>
            <span>
              MP <strong style={{ color: 'var(--semantic-ice)' }}>{state.mp}/{state.stats.maxMp}</strong>
            </span>
            <span>
              ATK <strong>{state.stats.atk}</strong>
            </span>
            <span>
              DEF <strong>{state.stats.def}</strong>
            </span>
            <span>
              CRIT <strong>{state.stats.crit}%</strong>
            </span>
            <span>
              SPD <strong>{state.stats.spd}</strong>
            </span>
            <span>
              GS <strong>{state.stats.gearScore}</strong>
            </span>
          </div>

          {/* BOTTOM: 10-Column Micro-ASCII Bag Grid (Reference 9 lower panel!) */}
          <section aria-label="Grid Backpack">
            <div className="arpg-bag-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong>Bag {state.backpack.length}/60</strong>
                <div className="filter-tabs" style={{ marginBottom: 0 }} role="tablist">
                  {FILTER_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={filter === t.id}
                      className={`ascii-btn${filter === t.id ? ' ascii-btn--active' : ''}`}
                      style={{ minHeight: 24, padding: '1px 8px', fontSize: 11 }}
                      onClick={() => setFilter(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Hover = detail · Klik = pilih · Klik Ganda = pasang/gunakan
              </span>
            </div>

            {filteredItems.length === 0 ? (
              <div className="empty-state">
                Tidak ada item pada kategori ini di Bag. Kalahkan musuh atau lepas equipment dari slot di atas.
              </div>
            ) : (
              <div className="arpg-bag-grid">
                {filteredItems.map((entry) => {
                  const item = ITEMS_CATALOG[entry.itemId];
                  if (!item) return null;
                  const wrongClass = Boolean(item.classLock && item.classLock !== state.activeClass);
                  const isSel = inspectedEntryId === entry.instanceId && !inspectedSlotName;
                  const spriteSrc = renderItemMicroAsciiDataUrl(item, 60, 60, 18, 18);

                  return (
                    <button
                      key={entry.instanceId}
                      type="button"
                      className={`arpg-bag-tile rarity-border-${item.rarity}${
                        isSel ? ' arpg-bag-tile--selected' : ''
                      }${wrongClass ? ' arpg-bag-tile--locked' : ''}`}
                      onMouseEnter={() => setInspected({ source: 'bag', instanceId: entry.instanceId })}
                      onFocus={() => setInspected({ source: 'bag', instanceId: entry.instanceId })}
                      onClick={() => setInspected({ source: 'bag', instanceId: entry.instanceId })}
                      onDoubleClick={() => gameStore.useInventoryItem(entry.instanceId)}
                      title={`${item.name} (Klik ganda untuk ${item.slot ? 'pasang' : 'gunakan'})`}
                    >
                      <img src={spriteSrc} alt={item.name} className="arpg-bag-img" />
                      {entry.quantity > 1 && <span className="arpg-bag-qty">x{entry.quantity}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
