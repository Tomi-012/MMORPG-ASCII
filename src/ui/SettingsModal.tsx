import React, { useSyncExternalStore } from 'react';
import { AsciiDensity, ColorMode } from '../data/types';
import { gameStore } from '../state/gameStore';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);
  const { settings } = state;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-frame modal-frame--narrow">
        <div className="ascii-panel-header">
          <span id="settings-modal-title">PENGATURAN ASCII RENDERER &amp; KONTROL</span>
          <button type="button" className="ascii-btn" onClick={onClose}>
            [Esc] Tutup
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'grid', gap: 10 }}>
            <label style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Nama Karakter (Nameplate)</span>
              <input
                type="text"
                value={state.playerName}
                maxLength={18}
                onChange={(e) => gameStore.setPlayerName(e.target.value)}
                style={{
                  padding: '6px 8px',
                  background: '#06090f',
                  border: '1px solid var(--border-bright)',
                  fontSize: 13,
                }}
              />
            </label>

            <div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Kepadatan Karakter ASCII
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['fine', 'balanced', 'coarse'] as AsciiDensity[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`ascii-btn${settings.density === d ? ' ascii-btn--active' : ''}`}
                    onClick={() => gameStore.updateSettings({ density: d })}
                  >
                    {d === 'fine' ? 'Halus (Detail Tinggi)' : d === 'balanced' ? 'Seimbang' : 'Retro Besar'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Mode Palet Warna ASCII
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['reference', 'phosphor', 'highContrast'] as ColorMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`ascii-btn${settings.colorMode === m ? ' ascii-btn--active' : ''}`}
                    onClick={() => gameStore.updateSettings({ colorMode: m })}
                  >
                    {m === 'reference'
                      ? 'Dark Fantasy (Referensi)'
                      : m === 'phosphor'
                      ? 'Phosphor Terminal'
                      : 'Kontras Tinggi'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`ascii-btn${settings.reflectionEnabled ? ' ascii-btn--active' : ''}`}
                onClick={() =>
                  gameStore.updateSettings({ reflectionEnabled: !settings.reflectionEnabled })
                }
              >
                Refleksi Air Real-Time: {settings.reflectionEnabled ? 'AKTIF' : 'MATI'}
              </button>

              <button
                type="button"
                className={`ascii-btn${settings.soundEnabled ? ' ascii-btn--active' : ''}`}
                onClick={() => gameStore.updateSettings({ soundEnabled: !settings.soundEnabled })}
              >
                Audio Prosedural: {settings.soundEnabled ? 'AKTIF' : 'MATI'}
              </button>
            </div>

            <label style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                Kecerahan Layar ASCII ({Math.round((settings.brightness ?? 1.18) * 100)}%)
              </span>
              <input
                type="range"
                min={0.55}
                max={1.85}
                step={0.05}
                value={settings.brightness ?? 1.18}
                onChange={(e) =>
                  gameStore.updateSettings({ brightness: parseFloat(e.target.value) })
                }
              />
            </label>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { label: 'Gelap (85%)', val: 0.85 },
                { label: 'Seimbang (118%)', val: 1.18 },
                { label: 'Terang (150%)', val: 1.5 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`ascii-btn${Math.abs((settings.brightness ?? 1.18) - preset.val) < 0.03 ? ' ascii-btn--active' : ''}`}
                  onClick={() => gameStore.updateSettings({ brightness: preset.val })}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                Intensitas Kabut &amp; Kilau Bloom ({Math.round(settings.bloomIntensity * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={settings.bloomIntensity}
                onChange={(e) =>
                  gameStore.updateSettings({ bloomIntensity: parseFloat(e.target.value) })
                }
              />
            </label>
          </div>

          <div
            style={{
              padding: 10,
              background: '#06090f',
              border: '1px solid var(--border-dim)',
              fontSize: 11,
              display: 'grid',
              gap: 4,
            }}
          >
            <strong style={{ color: 'var(--accent-amber)', marginBottom: 4 }}>PANDUAN KONTROL</strong>
            <div>[W A S D / Panah] : Gerak karakter / kendalikan kuda (tahan Shift untuk lari cepat)</div>
            <div>[F] : Naik atau turun dari kuda pendamping</div>
            <div>[H] : Bersiul memanggil kuda mendekat</div>
            <div>[Spasi / Klik Kiri] : Serangan dasar pedang / katana</div>
            <div>[1 - 5] : Aktifkan skill terpasang pada Hotbar</div>
            <div>[C] : Ganti kelas instan antara Samurai, Kesatria, dan Valkyrie (Kesatria Wanita)</div>
            <div>[V] : Beralih kamera Zoom Detail dekat untuk mengamati fisik &amp; armor karakter</div>
            <div>[B / I] : Buka Equipment Paperdoll (9 Slot lepas-pasang) &amp; Backpack</div>
            <div>[K] : Buka Skill Book untuk mengatur skill yang dipakai di Hotbar</div>
            <div>[E] : Ambil Loot di tanah / Gunakan Shrine di Sanctuary</div>
            <div>[Tab] : Kunci target musuh terdekat</div>
            <div>[Klik Kanan + Geser / Scroll] : Putar sudut kamera &amp; Zoom</div>
          </div>
        </div>
      </div>
    </div>
  );
};
