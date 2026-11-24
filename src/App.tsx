import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine';
import { BackpackModal } from './ui/BackpackModal';
import { HudOverlay } from './ui/HudOverlay';
import { SettingsModal } from './ui/SettingsModal';
import { SkillBookModal } from './ui/SkillBookModal';
import { WorldLabels } from './ui/WorldLabels';

type OpenModal = 'none' | 'backpack' | 'skillbook' | 'settings';

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [modal, setModal] = useState<OpenModal>('none');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Verify WebGL2 availability honestly before booting engine
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) {
      setErrorMessage(
        'Browser atau GPU kamu tidak mengaktifkan WebGL. Aktifkan Hardware Acceleration lalu muat ulang halaman ini.'
      );
      setStatus('error');
      return;
    }

    try {
      const engine = new GameEngine(host);
      engineRef.current = engine;
      setStatus('ready');
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal menginisialisasi renderer WebGL ASCII.'
      );
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.code === 'Escape') setModal('none');
        return;
      }

      if (e.code === 'KeyB' || e.code === 'KeyI') {
        e.preventDefault();
        setModal((m) => (m === 'backpack' ? 'none' : 'backpack'));
      } else if (e.code === 'KeyK') {
        e.preventDefault();
        setModal((m) => (m === 'skillbook' ? 'none' : 'skillbook'));
      } else if (e.code === 'Escape') {
        e.preventDefault();
        setModal((m) => (m === 'none' ? 'settings' : 'none'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main className="game-shell">
      <div
        ref={hostRef}
        className="game-canvas-host"
        aria-label="Arena Dunia 3D Full-ASCII KAGE & IRON"
      />

      {status === 'loading' && (
        <div className="status-screen" role="status">
          <pre style={{ color: 'var(--accent-amber)', fontSize: 12 }}>
{`+------------------------------------+
|   KAGE & IRON : ASCII MMORPG       |
|   Memuat Glyph Atlas & Refleksi... |
+------------------------------------+`}
          </pre>
          <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
            Menyiapkan shader air terjun, danau refleksi, rig Samurai &amp; Kesatria...
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="status-screen" role="alert">
          <pre style={{ color: 'var(--semantic-crimson)', fontSize: 12 }}>
{`+------------------------------------+
|   WEBGL RENDERER TIDAK TERSEDIA    |
+------------------------------------+`}
          </pre>
          <p style={{ maxWidth: 460, color: 'var(--text-secondary)' }}>{errorMessage}</p>
          <button
            type="button"
            className="ascii-btn ascii-btn--primary"
            onClick={() => window.location.reload()}
          >
            Muat Ulang Halaman
          </button>
        </div>
      )}

      {status === 'ready' && (
        <>
          <WorldLabels />
          <HudOverlay
            engineRef={engineRef}
            onOpenBackpack={() => setModal('backpack')}
            onOpenSkillBook={() => setModal('skillbook')}
            onOpenSettings={() => setModal('settings')}
          />

          {modal === 'backpack' && <BackpackModal onClose={() => setModal('none')} />}
          {modal === 'skillbook' && <SkillBookModal onClose={() => setModal('none')} />}
          {modal === 'settings' && <SettingsModal onClose={() => setModal('none')} />}
        </>
      )}
    </main>
  );
};
