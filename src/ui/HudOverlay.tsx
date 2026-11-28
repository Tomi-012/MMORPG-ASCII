import React, { memo, useMemo, useSyncExternalStore } from 'react';
import { CLASS_ORDER, CLASS_PRESETS } from '../data/classes';
import { SKILLS_CATALOG } from '../data/skills';
import { GameEngine, ZoneWaypointId } from '../engine/GameEngine';
import { gameStore } from '../state/gameStore';
import { WORLD_LIMIT } from '../world/WorldBuilder';

interface HudOverlayProps {
  engineRef: React.RefObject<GameEngine | null>;
  onOpenBackpack: () => void;
  onOpenSkillBook: () => void;
  onOpenSettings: () => void;
}

function renderAsciiBar(current: number, max: number, width = 14): string {
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, max)));
  const filled = Math.round(ratio * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

interface MinimapPanelProps {
  zoneName: string;
  inWater: boolean;
  onWarp: (zone: ZoneWaypointId) => void;
}

/**
 * Isolated memoized minimap subscriber so high-frequency 20Hz entity position updates
 * never force the main HUD buttons or class switcher to re-render.
 */
const AsciiMinimapPanel: React.FC<MinimapPanelProps> = memo(({ zoneName, inWater, onWarp }) => {
  const overlay = useSyncExternalStore(gameStore.subscribeOverlay, gameStore.getOverlay);

  const minimapAscii = useMemo(() => {
    const cols = 25;
    const rows = 15;
    const grid: string[][] = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => {
        const wx = ((c / (cols - 1)) * 2 - 1) * WORLD_LIMIT;
        const wz = ((r / (rows - 1)) * 2 - 1) * WORLD_LIMIT;
        if (wx < -12 && wz < -28) return '#'; // Twin Waterfall cliffs
        if (Math.hypot(wx + 4, wz + 24.5) < 8) return 'C'; // Moonlit Cave
        if (Math.hypot(wx + 48, wz + 4) < 12) return '*'; // Sakura Blossom Grove
        if (wx > 16 && wx < 56 && wz > -52 && wz < -12) return '+'; // Obsidian Sanctuary
        if (wx < -28 && wz > 20 && wz < 58) return 'T'; // Crimson Torii Village
        if (Math.hypot(wx + 6, wz - 58) < 16) return 'M'; // Ironvale Walled City
        if (Math.hypot(wx - 58, wz - 56) < 16) return 'X'; // Shogun Boss Sanctum
        if (Math.hypot(wx - 38, wz - 20) < 12) return '!'; // Castle Ruins
        if (Math.hypot(wx - 14, wz - 31) < 9) return 'W'; // Spider Woods

        // Connected winding rivers draining Mirror Lake
        const westStreamX = -26 + Math.sin(Math.max(0, wz - 14) * 0.14) * 3.6;
        if (wz >= 12 && wz <= 78 && Math.abs(wx - westStreamX) < 3.6) return '~';
        const eastStreamX = 8 + Math.max(0, wz - 10) * 0.36 + Math.sin(Math.max(0, wz - 10) * 0.12) * 3.2;
        if (wz >= 8 && wz <= 78 && Math.abs(wx - eastStreamX) < 3.8) return '~';

        const lakeD = Math.hypot((wx + 12) / 23, (wz - 2) / 21);
        if (lakeD < 0.96) return '~';
        return '.';
      })
    );

    const plot = (x: number, z: number, ch: string) => {
      const c = Math.round(((x / WORLD_LIMIT + 1) * 0.5) * (cols - 1));
      const r = Math.round(((z / WORLD_LIMIT + 1) * 0.5) * (rows - 1));
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        grid[r][c] = ch;
      }
    };

    for (const ent of overlay.minimapEntities) {
      if (ent.kind === 'shrine') plot(ent.x, ent.z, 'S');
      else if (ent.kind === 'loot') plot(ent.x, ent.z, '$');
      else if (ent.kind === 'enemy') plot(ent.x, ent.z, 'e');
      else if (ent.kind === 'boss') plot(ent.x, ent.z, 'B');
      else if (ent.kind === 'horse') plot(ent.x, ent.z, 'H');
    }
    const player = overlay.minimapEntities.find((e) => e.kind === 'player');
    if (player) plot(player.x, player.z, '@');

    return grid.map((row) => row.join('')).join('\n');
  }, [overlay.minimapEntities]);

  return (
    <section className="ascii-panel minimap-box" style={{ width: 238 }} aria-label="Peta Zona ASCII">
      <div className="char-plate-title" style={{ marginBottom: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 600 }}>{zoneName}</span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
          {inWater ? 'AIR' : 'DARAT'}
        </span>
      </div>
      <pre className="minimap-grid" aria-label="Peta mini posisi karakter dan kuda">
        {minimapAscii}
      </pre>
      <div className="minimap-warps">
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('waterfall'); }}>
          # Air Terjun
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('lake'); }}>
          ~ Danau
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('sakura'); }}>
          * Sakura
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('village'); }}>
          T Desa Torii
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('city'); }}>
          M Kota Benteng
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('sanctuary'); }}>
          + Kuil Suci
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('arena'); }}>
          ! Reruntuhan
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('cave'); }}>
          C Gua Bulan
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('spider'); }}>
          W Laba-Laba
        </button>
        <button type="button" className="ascii-btn" onClick={(e) => { (e.currentTarget as HTMLButtonElement).blur(); onWarp('shogun'); }}>
          X Boss Shogun
        </button>
      </div>
    </section>
  );
});

export const HudOverlay: React.FC<HudOverlayProps> = ({
  engineRef,
  onOpenBackpack,
  onOpenSkillBook,
  onOpenSettings,
}) => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);

  const preset = CLASS_PRESETS[state.activeClass];
  const activeSkills = state.skillBarByClass[state.activeClass];

  const handleWarp = (zone: ZoneWaypointId) => {
    engineRef.current?.teleportToZone(zone);
  };

  const toggleSound = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    gameStore.updateSettings({ soundEnabled: !state.settings.soundEnabled });
  };

  const bindPad = (dx: number, dz: number) => ({
    onPointerDown: () => engineRef.current?.setVirtualMove(dx, dz),
    onPointerUp: () => engineRef.current?.setVirtualMove(0, 0),
    onPointerLeave: () => engineRef.current?.setVirtualMove(0, 0),
  });

  return (
    <div className="hud-layer">
      {/* === TOP ROW === */}
      <div className="hud-top-row">
        <section className="ascii-panel char-plate hud-interactive" aria-label="Status Karakter">
          <div className="hud-brand-row">
            <img
              src="/favicon.png"
              alt="KAGE & IRON Emblem"
              className="brand-favicon"
              width={22}
              height={22}
            />
            <span className="brand-title">KAGE &amp; IRON</span>
            <span className="brand-sub">ASCII MMORPG</span>
          </div>
          <div className="char-plate-title">
            <span className="char-name">
              {state.playerName} <small>Lv.{state.level}</small>
            </span>
            <span className="char-class-tag">[{preset.name.toUpperCase()}]</span>
          </div>

          <div className="ascii-bar-row">
            <span className="ascii-bar-label">HP</span>
            <span className="ascii-bar-glyphs bar-hp">{renderAsciiBar(state.hp, state.stats.maxHp)}</span>
            <span className="ascii-bar-num">
              {state.hp}/{state.stats.maxHp}
            </span>
          </div>

          <div className="ascii-bar-row">
            <span className="ascii-bar-label">MP</span>
            <span className="ascii-bar-glyphs bar-mp">{renderAsciiBar(state.mp, state.stats.maxMp)}</span>
            <span className="ascii-bar-num">
              {state.mp}/{state.stats.maxMp}
            </span>
          </div>

          <div className="ascii-bar-row">
            <span className="ascii-bar-label">XP</span>
            <span className="ascii-bar-glyphs bar-xp">{renderAsciiBar(state.xp, state.xpToNext)}</span>
            <span className="ascii-bar-num">
              {state.xp}/{state.xpToNext}
            </span>
          </div>

          <div className="char-meta-row">
            <span>ATK {state.stats.atk}</span>
            <span>DEF {state.stats.def}</span>
            <span>GS {state.stats.gearScore}</span>
            <span className="char-meta-highlight">
              Kuda: {state.horseStatus}
              {!state.isMounted ? ` (${state.horseDistance}m)` : ''}
            </span>
            {state.buffs.shieldRemaining > 0 && (
              <span className="log-mount">SHIELD {state.buffs.shieldRemaining.toFixed(1)}s</span>
            )}
            {state.buffs.oathRemaining > 0 && (
              <span className="log-equip">OATH {state.buffs.oathRemaining.toFixed(1)}s</span>
            )}
          </div>
        </section>

        {state.target && (
          <section
            className={`ascii-panel target-plate hud-interactive${
              state.target.isBoss ? ' target-plate--boss' : ''
            }`}
            aria-label="Target Aktif"
          >
            <div className="char-plate-title">
              <span className="char-name">{state.target.name}</span>
              <span className="char-class-tag">
                Lv.{state.target.level} {state.target.stunned ? '[STUN]' : ''}
              </span>
            </div>
            <div className="ascii-bar-row">
              <span className="ascii-bar-label">HP</span>
              <span className="ascii-bar-glyphs bar-hp">
                {renderAsciiBar(state.target.hp, state.target.maxHp, 16)}
              </span>
              <span className="ascii-bar-num">
                {state.target.hp}/{state.target.maxHp}
              </span>
            </div>
          </section>
        )}

        <div className="minimap-wrap hud-interactive">
          <div className="hud-menu-strip">
            {CLASS_ORDER.map((cid) => (
              <button
                key={cid}
                type="button"
                className={`ascii-btn${state.activeClass === cid ? ' ascii-btn--primary' : ''}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  gameStore.switchClass(cid);
                }}
                title={`Pilih kelas ${CLASS_PRESETS[cid].name} (atau tekan [C] untuk berganti)`}
              >
                {state.activeClass === cid ? `[C] ${CLASS_PRESETS[cid].name}` : CLASS_PRESETS[cid].name}
              </button>
            ))}
            <button
              type="button"
              className={`ascii-btn${state.settings.cameraZoom < 0.58 ? ' ascii-btn--active' : ''}`}
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.toggleCloseUpView();
              }}
              title="Zoom dekat untuk melihat detail fisik & armor karakter [V]"
            >
              [V] {state.settings.cameraZoom < 0.58 ? 'Kamera Normal' : 'Zoom Detail'}
            </button>
            <button
              type="button"
              className="ascii-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenBackpack();
              }}
              title="Buka Backpack & Equipment 9 Slot [B]"
            >
              [B] Backpack ({state.backpack.length})
            </button>
            <button
              type="button"
              className="ascii-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSkillBook();
              }}
              title="Atur Equipment Skill Hotbar [K]"
            >
              [K] Skill Book
            </button>
            <button
              type="button"
              className="ascii-btn"
              onClick={toggleSound}
              title="Aktifkan/Matikan Audio"
            >
              Audio: {state.settings.soundEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className="ascii-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              title="Pengaturan ASCII, Kecerahan & Kontrol [Esc]"
            >
              [Esc] Menu
            </button>
          </div>

          <AsciiMinimapPanel
            zoneName={state.zoneName}
            inWater={state.inWater}
            onWarp={handleWarp}
          />
        </div>
      </div>

      {/* === BOTTOM ROW === */}
      <div className="hud-bottom-row">
        <section className="ascii-panel combat-log hud-interactive" aria-label="Log Pertarungan">
          <div className="ascii-panel-header">
            <span>EVENT LOG</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
              WASD Gerak | Scroll Zoom | Klik Kanan Putar
            </span>
          </div>
          <div className="combat-log-body">
            {state.combatLog.slice(-7).map((entry) => (
              <div key={entry.id} className={`log-${entry.category}`}>
                <span className="log-time">[{entry.timestamp}]</span>
                <span>{entry.text}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="mobile-pad hud-interactive" aria-label="Kontrol Arah Sentuh">
          <span />
          <button type="button" className="ascii-btn" {...bindPad(0, -1)} aria-label="Maju">
            ^
          </button>
          <span />
          <button type="button" className="ascii-btn" {...bindPad(-1, 0)} aria-label="Kiri">
            &lt;
          </button>
          <button
            type="button"
            className="ascii-btn ascii-btn--primary"
            onClick={() => engineRef.current?.performBasicAttack()}
            aria-label="Serang"
          >
            X
          </button>
          <button type="button" className="ascii-btn" {...bindPad(1, 0)} aria-label="Kanan">
            &gt;
          </button>
          <span />
          <button type="button" className="ascii-btn" {...bindPad(0, 1)} aria-label="Mundur">
            v
          </button>
          <span />
        </div>

        <div className="hotbar-dock hud-interactive">
          {(state.nearbyLootCount > 0 || state.nearShrine) && (
            <button
              type="button"
              className="prompt-banner"
              style={{ cursor: 'pointer' }}
              onClick={() => engineRef.current?.triggerPickupOrInteract()}
            >
              {state.nearbyLootCount > 0
                ? `[E] Ambil ${state.nearbyLootCount} Loot ke Backpack`
                : '[E] Gunakan Sanctuary Shrine (Ganti Kelas)'}
            </button>
          )}

          <div className="ascii-panel hotbar-strip" role="toolbar" aria-label="Bar Skill & Kuda">
            {activeSkills.map((skillId, idx) => {
              const skill = skillId ? SKILLS_CATALOG[skillId] : null;
              const cd = skill ? state.cooldowns[skill.id] ?? 0 : 0;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`skill-slot-btn${cd > 0.05 ? ' skill-slot-btn--cooldown' : ''}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (skill) engineRef.current?.castSkillSlot(idx);
                    else onOpenSkillBook();
                  }}
                  title={
                    skill
                      ? `${skill.name} (${skill.mpCost} MP, CD ${skill.cooldown}s): ${skill.description}`
                      : 'Slot kosong. Klik untuk memasang skill di Skill Book [K].'
                  }
                >
                  <span className="skill-slot-key">[{idx + 1}]</span>
                  <span className="skill-slot-glyph">{skill ? skill.asciiGlyph : '--'}</span>
                  <span className="skill-slot-name">{skill ? skill.name : 'Kosong'}</span>
                  {cd > 0.05 && <span className="skill-slot-cd">{cd.toFixed(1)}</span>}
                </button>
              );
            })}

            <div className="hotbar-divider" aria-hidden="true" />

            <button
              type="button"
              className={`skill-slot-btn${state.isMounted ? ' ascii-btn--active' : ''}`}
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.toggleMount();
              }}
              title="Naik / Turun Kuda Pendamping [F]"
            >
              <span className="skill-slot-key">[F]</span>
              <span className="skill-slot-glyph">{state.isMounted ? 'vH' : '^H'}</span>
              <span className="skill-slot-name">{state.isMounted ? 'Turun' : 'Naik Kuda'}</span>
            </button>

            <button
              type="button"
              className="skill-slot-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.whistleHorse();
              }}
              title="Panggil Kuda Pendamping [H]"
            >
              <span className="skill-slot-key">[H]</span>
              <span className="skill-slot-glyph">~H</span>
              <span className="skill-slot-name">Panggil</span>
            </button>

            <button
              type="button"
              className="skill-slot-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.performBasicAttack();
              }}
              title="Serangan Dasar [Spasi / Klik Kiri]"
            >
              <span className="skill-slot-key">[SPC]</span>
              <span className="skill-slot-glyph">
                {state.activeClass === 'samurai'
                  ? '//'
                  : state.activeClass === 'valkyrie'
                  ? '^/'
                  : '+|'}
              </span>
              <span className="skill-slot-name">Serang</span>
            </button>
          </div>
        </div>

        <div style={{ width: 12 }} aria-hidden="true" />
      </div>
    </div>
  );
};
