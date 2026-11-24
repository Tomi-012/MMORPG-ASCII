import React, { useSyncExternalStore } from 'react';
import { gameStore } from '../state/gameStore';

export const WorldLabels: React.FC = () => {
  const overlay = useSyncExternalStore(gameStore.subscribeOverlay, gameStore.getOverlay);

  return (
    <div className="world-overlay" aria-hidden="true">
      {overlay.labels.map((label) => {
        if (!label.visible) return null;
        return (
          <div
            key={label.id}
            className={`world-label world-label--${label.kind}${
              label.targeted ? ' world-label--targeted' : ''
            }`}
            style={{ left: `${label.x}px`, top: `${label.y}px` }}
          >
            <div className="world-label-name">{label.name}</div>
            {label.subtitle && <div className="world-label-sub">{label.subtitle}</div>}
            {typeof label.hpRatio === 'number' && (
              <div className="world-hp-track">
                <div
                  className="world-hp-fill"
                  style={{ width: `${Math.max(0, Math.min(100, label.hpRatio * 100))}%` }}
                />
              </div>
            )}
          </div>
        );
      })}

      {overlay.damages.map((dmg) => (
        <div
          key={dmg.id}
          className={`floating-dmg floating-dmg--${dmg.kind}`}
          style={{
            left: `${dmg.x}px`,
            top: `${dmg.y}px`,
            opacity: Math.max(0, 1 - dmg.age / 1.15),
          }}
        >
          {dmg.text}
        </div>
      ))}
    </div>
  );
};
