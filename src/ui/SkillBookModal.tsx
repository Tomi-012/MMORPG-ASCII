import React, { useSyncExternalStore } from 'react';
import { CLASS_PRESETS } from '../data/classes';
import { getSkillsForClass, SKILLS_CATALOG } from '../data/skills';
import { gameStore } from '../state/gameStore';
import { renderSkillMicroAsciiDataUrl } from './ItemAsciiRenderer';

interface SkillBookModalProps {
  onClose: () => void;
}

export const SkillBookModal: React.FC<SkillBookModalProps> = ({ onClose }) => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);
  const preset = CLASS_PRESETS[state.activeClass];
  const activeBar = state.skillBarByClass[state.activeClass];
  const classSkills = getSkillsForClass(state.activeClass);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skillbook-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-frame">
        <div className="ascii-panel-header">
          <span id="skillbook-modal-title">
            EQUIPMENT SKILL LOADOUT [{preset.name.toUpperCase()}]
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`ascii-btn${state.activeClass === 'samurai' ? ' ascii-btn--active' : ''}`}
              onClick={() => gameStore.switchClass('samurai')}
            >
              Skill Samurai
            </button>
            <button
              type="button"
              className={`ascii-btn${state.activeClass === 'knight' ? ' ascii-btn--active' : ''}`}
              onClick={() => gameStore.switchClass('knight')}
            >
              Skill Kesatria
            </button>
            <button
              type="button"
              className={`ascii-btn${state.activeClass === 'valkyrie' ? ' ascii-btn--active' : ''}`}
              onClick={() => gameStore.switchClass('valkyrie')}
            >
              Skill Valkyrie
            </button>
            <button type="button" className="ascii-btn" onClick={onClose}>
              [Esc] Tutup
            </button>
          </div>
        </div>

        <div className="modal-body skillbook-layout">
          <section aria-label="Slot Skill Aktif 1 sampai 5">
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
              SLOT SKILL AKTIF (Tombol Keyboard 1 - 5)
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 8,
              }}
            >
              {activeBar.map((skillId, idx) => {
                const skill = skillId ? SKILLS_CATALOG[skillId] : null;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: 8,
                      background: '#06090f',
                      border: '1px solid var(--border-bright)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                      <strong style={{ color: 'var(--accent-amber)' }}>SLOT [{idx + 1}]</strong>
                      {skill && (
                        <button
                          type="button"
                          className="ascii-btn"
                          style={{ minHeight: 22, padding: '1px 6px', fontSize: 10 }}
                          onClick={() => gameStore.clearSkillSlot(idx)}
                        >
                          Lepas
                        </button>
                      )}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 12 }}>
                      {skill ? `${skill.asciiGlyph} ${skill.name}` : '[Kosong]'}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      {skill ? `${skill.mpCost} MP | CD ${skill.cooldown}s` : 'Pilih skill di bawah'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Daftar Skill Kelas">
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
              DAFTAR SKILL {preset.name.toUpperCase()} (Klik nomor slot untuk memasang ke Hotbar)
            </div>
            <div className="skill-cards-grid">
              {classSkills.map((skill) => {
                const unlocked = state.unlockedSkills.includes(skill.id);
                const equippedSlot = activeBar.indexOf(skill.id);
                return (
                  <div
                    key={skill.id}
                    className={`skill-card${!unlocked ? ' skill-card--locked' : ''}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 13 }}>
                        <span style={{ color: 'var(--accent-amber)', marginRight: 6 }}>
                          [{skill.asciiGlyph}]
                        </span>
                        {skill.name}
                      </strong>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{skill.subtitle}</span>
                    </div>

                    <img
                      src={renderSkillMicroAsciiDataUrl(skill, 112, 64)}
                      alt={skill.name}
                      style={{
                        width: '100%',
                        height: 64,
                        objectFit: 'contain',
                        background: '#04060a',
                        border: '1px solid var(--border-dim)',
                      }}
                    />

                    <div style={{ fontSize: 11, color: 'var(--semantic-ice)' }}>
                      MP {skill.mpCost} | CD {skill.cooldown}s | DMG x{skill.damageMultiplier}
                      {skill.mountedBonus ? ` | Kuda +${Math.round(skill.mountedBonus * 100)}%` : ''}
                    </div>

                    <p style={{ fontSize: 11, color: 'var(--text-secondary)', flex: 1 }}>
                      {skill.description}
                    </p>

                    {!unlocked ? (
                      <div style={{ fontSize: 11, color: 'var(--accent-amber)' }}>
                        Terkunci: Baca Skill Tome di Backpack [B] untuk membuka.
                      </div>
                    ) : (
                      <div className="slot-assign-row">
                        {[0, 1, 2, 3, 4].map((slotIdx) => {
                          const isHere = equippedSlot === slotIdx;
                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              className={`ascii-btn${isHere ? ' ascii-btn--active' : ''}`}
                              onClick={() => gameStore.assignSkillToSlot(slotIdx, skill.id)}
                            >
                              {isHere ? `Aktif [${slotIdx + 1}]` : `Slot ${slotIdx + 1}`}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
