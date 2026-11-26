import React from 'react';
import { Radio, Square, Maximize2, Eye, LayoutDashboard } from 'lucide-react';
import { useBroadcast } from '../context/BroadcastContext';

const formatTimer = (sec = 0) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const FloatingLiveStudioBar = ({ currentView, onVisitSite, onGoToAdmin }) => {
  const broadcast = useBroadcast();
  if (!broadcast) return null;

  const {
    activeMatch,
    isStudioOpen,
    openStudio,
    isCapturing,
    isBroadcasting,
    isUploading,
    uploadProgress,
    elapsedTime,
    stopBroadcastAndSave
  } = broadcast;

  if (isStudioOpen || (!isBroadcasting && !isCapturing && !isUploading)) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 99990,
        background: 'rgba(9, 13, 22, 0.96)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(230, 0, 0, 0.6)',
        borderRadius: '12px',
        padding: '12px 16px',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.85), 0 0 24px rgba(230, 0, 0, 0.25)',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        flexWrap: 'wrap',
        maxWidth: '92vw'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            background: 'rgba(230, 0, 0, 0.2)',
            border: '1px solid #e60000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Radio size={16} color="#ff4d4d" className={isBroadcasting ? 'animate-pulse' : ''} />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '11px', fontWeight: '900', color: '#ff4d4d' }}>
              {isUploading ? `ENREGISTREMENT ${uploadProgress}%` : isBroadcasting ? `EN DIRECT • ${formatTimer(elapsedTime)}` : 'CAPTURE PRÊTE'}
            </span>
          </div>
          {activeMatch && (
            <div style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: '700' }}>
              DWT vs {activeMatch.opponent} ({activeMatch.game})
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {currentView === 'admin' ? (
          <button
            type="button"
            onClick={onVisitSite}
            style={{
              background: 'rgba(56, 189, 248, 0.15)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              color: '#38bdf8',
              borderRadius: '6px',
              padding: '6px 10px',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <Eye size={13} />
            <span>Visiter le site (Live actif)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToAdmin}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              color: '#fff',
              borderRadius: '6px',
              padding: '6px 10px',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <LayoutDashboard size={13} />
            <span>Retour Admin</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => openStudio(activeMatch)}
          style={{
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            color: '#fff',
            borderRadius: '6px',
            padding: '6px 10px',
            fontSize: '11px',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px'
          }}
        >
          <Maximize2 size={12} />
          <span>Studio</span>
        </button>

        {isBroadcasting && !isUploading && (
          <button
            type="button"
            onClick={stopBroadcastAndSave}
            style={{
              background: '#e60000',
              border: '1px solid #ff4d4d',
              color: '#fff',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <Square size={11} fill="#fff" />
            <span>Arrêter & Créer Highlights</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default FloatingLiveStudioBar;
