import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Radio,
  Play,
  Square,
  Video,
  Upload,
  Mic,
  MicOff,
  Monitor,
  Check,
  Eye,
  Minimize2
} from 'lucide-react';
import API from '../services/api';
import { useBroadcast } from '../context/BroadcastContext';
import { getGameScoringConfig } from '../utils/gameStatsLabels';

const NativeBroadcasterModal = ({
  match: propMatch,
  isOpen: propIsOpen,
  onClose: propOnClose,
  onMatchUpdated,
  onVisitSite,
  showToast
}) => {
  const broadcast = useBroadcast();
  const [activeTab, setActiveTab] = useState('screen'); // 'screen' | 'upload'
  const [localUploadProgress, setLocalUploadProgress] = useState(0);
  const [localUploading, setLocalUploading] = useState(false);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const screenVideoRef = useRef(null);
  const fileInputRef = useRef(null);

  const match = propMatch || broadcast?.activeMatch;
  const isOpen = propIsOpen !== undefined ? propIsOpen : broadcast?.isStudioOpen;
  const isCapturing = broadcast?.isCapturing || false;
  const isBroadcasting = broadcast?.isBroadcasting || false;
  const isUploading = broadcast?.isUploading || localUploading;
  const uploadProgress = broadcast?.isUploading ? broadcast.uploadProgress : localUploadProgress;
  const elapsedTime = broadcast?.elapsedTime || 0;
  const useMic = broadcast?.useMic ?? true;

  // Réinitialiser l'aperçu upload local lors du changement de match
  useEffect(() => {
    setUploadedVideoUrl('');
  }, [match?._id]);

  // Attacher le flux vidéo existant dès l'ouverture (y compris après retour depuis une autre page)
  useEffect(() => {
    if (isOpen && screenVideoRef.current && broadcast?.attachPreviewVideo) {
      broadcast.attachPreviewVideo(screenVideoRef.current);
    }
  }, [isOpen, isCapturing, isBroadcasting]);

  // Fermer la fenêtre sans interrompre le direct actif
  const handleCloseOnly = () => {
    if (propOnClose) {
      propOnClose();
    } else {
      broadcast?.closeStudioModal();
    }
  };

  if (!isOpen || !match) return null;

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Téléversement direct d'un fichier vidéo existant (.mp4, .webm)
  const handleFileUpload = async (file) => {
    if (!file) return;

    if (!/\.(mp4|webm|mkv|mov|m4v|avi)$/i.test(file.name) && !file.type.startsWith('video/')) {
      showToast?.('Format non supporté. Veuillez sélectionner une vidéo MP4 ou WebM.', 'error');
      return;
    }

    try {
      setLocalUploading(true);
      setLocalUploadProgress(0);

      const formData = new FormData();
      formData.append('file', file);

      const res = await API.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
          setLocalUploadProgress(percent);
        }
      });

      const uploadedPath = res.data?.path || res.data?.url;
      setUploadedVideoUrl(uploadedPath);

      let detectedDuration = 0;
      try {
        detectedDuration = await new Promise((resolve) => {
          const tempVideo = document.createElement('video');
          tempVideo.preload = 'metadata';
          tempVideo.onloadedmetadata = () => {
            const d = Number.isFinite(tempVideo.duration) ? Math.round(tempVideo.duration) : 0;
            URL.revokeObjectURL(tempVideo.src);
            resolve(d);
          };
          tempVideo.onerror = () => resolve(0);
          tempVideo.src = URL.createObjectURL(file);
        });
      } catch {
        detectedDuration = 0;
      }

      await API.put(`/matches/${match._id}`, {
        streamUrl: uploadedPath,
        vodUrl: uploadedPath,
        broadcastMode: 'native',
        isRecorded: true,
        ...(detectedDuration > 0 ? { recordingDuration: detectedDuration } : {}),
        recordedAt: new Date().toISOString()
      });

      await API.post(`/matches/${match._id}/analyze`, {
        ...(detectedDuration > 0 ? { recordingDuration: detectedDuration } : {})
      }).catch(() => {});

      showToast?.('Vidéo téléversée et highlights créés avec succès', 'success');
      window.dispatchEvent(new Event('dwt_matches_updated'));
      onMatchUpdated?.();
    } catch (err) {
      console.error('Erreur upload vidéo match :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors du téléversement de la vidéo', 'error');
    } finally {
      setLocalUploading(false);
    }
  };

  return (
    <div
      className="dash-modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(3, 5, 10, 0.95)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '16px',
        overflowY: 'auto'
      }}
      onClick={handleCloseOnly}
    >
      <div
        className="dash-modal-box"
        style={{
          maxWidth: '920px',
          width: '100%',
          maxHeight: '92vh',
          background: '#090d16',
          border: '1px solid rgba(230, 0, 0, 0.4)',
          borderRadius: '16px',
          overflowY: 'auto',
          padding: '24px',
          position: 'relative',
          boxShadow: '0 25px 70px rgba(0,0,0,0.9), 0 0 35px rgba(230,0,0,0.2)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bouton Réduire / Fermer sans couper le direct */}
        <button
          type="button"
          onClick={handleCloseOnly}
          title={isBroadcasting ? 'Réduire la fenêtre sans couper la diffusion en direct' : 'Fermer'}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: '50%',
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            cursor: 'pointer'
          }}
        >
          {isBroadcasting ? <Minimize2 size={16} /> : <X size={16} />}
        </button>

        {/* En-tête */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: 'rgba(230, 0, 0, 0.2)',
              border: '1px solid #e60000',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 20px rgba(230,0,0,0.3)'
            }}
          >
            <Radio size={22} color="#ff4d4d" className={isBroadcasting ? 'animate-pulse' : ''} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontFamily: '"Orbitron", sans-serif', fontSize: '18px', color: '#fff', letterSpacing: '0.05em' }}>
              MON DIFFUSEUR NATIF DWT (100% SANS APPLICATION EXTERNE)
            </h2>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
              Diffusez DWT vs {match.opponent} ({match.game}) en direct. Vous pourrez ensuite parcourir toutes les pages du site comme visiteur sans interrompre le live.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px', fontSize: '11px' }}>
              <span style={{ padding: '2px 8px', borderRadius: '5px', background: 'rgba(56,189,248,0.12)', color: '#38bdf8', fontWeight: '700' }}>
                {match.tournamentName || 'Tournoi DWT'} • {match.format || 'BO3'}
              </span>
              {getGameScoringConfig(match.game).hasScore ? (
                <span style={{ padding: '2px 8px', borderRadius: '5px', background: 'rgba(230,0,0,0.14)', color: '#ff4d4d', fontWeight: '800' }}>
                  Score Live : DWT {match.scoreDWT ?? 0} - {match.scoreOpponent ?? 0} {match.opponent}
                </span>
              ) : (
                <span style={{ padding: '2px 8px', borderRadius: '5px', background: 'rgba(230,0,0,0.14)', color: '#ff4d4d', fontWeight: '800' }}>
                  Mode Battle Royale (Fights & Kills • Sans Score)
                </span>
              )}
              {Array.isArray(match.confirmedPlayers) && match.confirmedPlayers.length > 0 && (
                <span style={{ padding: '2px 8px', borderRadius: '5px', background: 'rgba(34,197,94,0.12)', color: '#4ade80', fontWeight: '700' }}>
                  Joueurs : {match.confirmedPlayers.join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Onglets de Méthode */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '10px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('screen')}
            style={{
              background: activeTab === 'screen' ? '#e60000' : 'rgba(255,255,255,0.05)',
              border: activeTab === 'screen' ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff',
              fontSize: '12px',
              fontWeight: '800',
              padding: '8px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Monitor size={15} />
            <span>Capture Directe Écran / Jeu</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            style={{
              background: activeTab === 'upload' ? '#e60000' : 'rgba(255,255,255,0.05)',
              border: activeTab === 'upload' ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff',
              fontSize: '12px',
              fontWeight: '800',
              padding: '8px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Upload size={15} />
            <span>Téléverser un Fichier Vidéo (.MP4 / .WEBM)</span>
          </button>
        </div>

        {/* CONTENU ONGLET 1 : CAPTURE DIRECTE */}
        {activeTab === 'screen' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                position: 'relative',
                width: '100%',
                paddingTop: '56.25%',
                background: '#04060a',
                borderRadius: '12px',
                overflow: 'hidden',
                border: isBroadcasting ? '2px solid #e60000' : '1px solid rgba(255,255,255,0.1)',
                boxShadow: isBroadcasting ? '0 0 35px rgba(230,0,0,0.4)' : 'none'
              }}
            >
              <video
                ref={screenVideoRef}
                playsInline
                muted
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  background: '#04060a'
                }}
              />

              {!isCapturing && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'radial-gradient(circle at center, #151b29 0%, #04060a 80%)',
                    padding: '20px',
                    textAlign: 'center'
                  }}
                >
                  <Monitor size={48} color="#64748b" style={{ marginBottom: '12px' }} />
                  <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '16px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
                    MONITEUR DE DIFFUSION EN ATTENTE
                  </div>
                  <p style={{ color: '#94a3b8', fontSize: '12px', maxWidth: '460px', lineHeight: 1.5, marginBottom: '16px' }}>
                    Cliquez ci-dessous pour capturer votre écran / jeu : le direct démarre automatiquement, le match est enregistré sur nos serveurs et les résumés highlights sont créés à la fin.
                  </p>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn-rejoindre"
                      onClick={() => broadcast?.captureAndGoLive(match)}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 22px', fontSize: '13px', cursor: 'pointer' }}
                    >
                      <Radio size={16} />
                      <span>Capturer & Lancer le Direct Immédiatement</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondaire"
                      onClick={() => broadcast?.startCapture(match)}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px', fontSize: '12px', cursor: 'pointer' }}
                    >
                      <Play size={14} />
                      <span>Test Capture Uniquement</span>
                    </button>
                  </div>
                </div>
              )}

              {isBroadcasting && (
                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    left: '12px',
                    background: 'rgba(230,0,0,0.9)',
                    color: '#fff',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: '900',
                    fontFamily: '"Orbitron", monospace',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#fff', animation: 'pulse 1s infinite' }}></span>
                  <span>EN DIRECT : {formatTimer(elapsedTime)}</span>
                </div>
              )}
            </div>

            {isUploading && (
              <div style={{ background: '#0a0e17', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#cbd5e1', marginBottom: '6px', fontWeight: '700' }}>
                  <span>Enregistrement du match et création automatique des highlights Broadcast...</span>
                  <span style={{ color: '#e60000' }}>{uploadProgress}%</span>
                </div>
                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${uploadProgress}%`, height: '100%', background: 'linear-gradient(90deg, #e60000, #ff4d4d)', transition: 'width 0.2s' }}></div>
                </div>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '14px 18px',
                background: '#0d121f',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.08)'
              }}
            >
              <button
                type="button"
                onClick={() => broadcast?.setUseMic(!useMic)}
                style={{
                  background: useMic ? 'rgba(34, 197, 94, 0.15)' : 'rgba(255,255,255,0.06)',
                  border: useMic ? '1px solid #22c55e' : '1px solid rgba(255,255,255,0.15)',
                  color: useMic ? '#22c55e' : '#94a3b8',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {useMic ? <Mic size={14} /> : <MicOff size={14} />}
                <span>{useMic ? 'Micro Commentateur Activé' : 'Micro Désactivé'}</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {!isBroadcasting ? (
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={() => broadcast?.startLiveBroadcast(match)}
                    disabled={isUploading}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 22px', fontSize: '13px', cursor: 'pointer' }}
                  >
                    <Radio size={16} />
                    <span>Lancer le Direct sur le Site</span>
                  </button>
                ) : (
                  <>
                    {onVisitSite && (
                      <button
                        type="button"
                        onClick={() => {
                          handleCloseOnly();
                          onVisitSite();
                        }}
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          border: '1px solid rgba(56, 189, 248, 0.45)',
                          color: '#38bdf8',
                          borderRadius: '6px',
                          padding: '10px 16px',
                          fontSize: '12px',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <Eye size={14} />
                        <span>Réduire & Visiter le Site (Mode Visiteur)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        await broadcast?.stopBroadcastAndSave();
                        onMatchUpdated?.();
                      }}
                      disabled={isUploading}
                      style={{
                        background: '#ef4444',
                        border: '1px solid #dc2626',
                        color: '#fff',
                        borderRadius: '6px',
                        padding: '10px 20px',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 0 20px rgba(239, 68, 68, 0.4)'
                      }}
                    >
                      <Square size={14} fill="#fff" />
                      <span>Arrêter & Créer Highlights</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CONTENU ONGLET 2 : UPLOAD DIRECT */}
        {activeTab === 'upload' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                if (e.dataTransfer.files?.[0]) {
                  handleFileUpload(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: isDragOver ? '2px dashed #e60000' : '2px dashed rgba(255,255,255,0.15)',
                borderRadius: '12px',
                padding: '40px 20px',
                textAlign: 'center',
                background: isDragOver ? 'rgba(230,0,0,0.06)' : 'rgba(0,0,0,0.3)',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/mkv,video/mov,video/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    handleFileUpload(e.target.files[0]);
                  }
                }}
              />

              <Video size={44} color="#e60000" style={{ margin: '0 auto 12px' }} />
              <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '15px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
                GLISSEZ-DÉPOSEZ VOTRE FICHIER VIDÉO DE MATCH
              </div>
              <p style={{ color: '#94a3b8', fontSize: '12px', maxWidth: '420px', margin: '0 auto 14px', lineHeight: 1.5 }}>
                Formats acceptés : MP4, WebM, MKV jusqu'à 500 Mo. Le fichier sera découpé automatiquement en highlights.
              </p>
              <button
                type="button"
                className="btn-secondaire"
                style={{ padding: '8px 18px', fontSize: '12px', pointerEvents: 'none' }}
              >
                Parcourir mes fichiers locaux
              </button>
            </div>

            {isUploading && (
              <div style={{ background: '#0a0e17', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#cbd5e1', marginBottom: '6px', fontWeight: '700' }}>
                  <span>Téléversement du fichier vidéo vers le serveur...</span>
                  <span style={{ color: '#e60000' }}>{uploadProgress}%</span>
                </div>
                <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${uploadProgress}%`, height: '100%', background: 'linear-gradient(90deg, #e60000, #ff4d4d)', transition: 'width 0.2s' }}></div>
                </div>
              </div>
            )}

            {(uploadedVideoUrl || match.vodUrl || match.streamUrl) && (
              <div
                style={{
                  background: 'rgba(34, 197, 94, 0.08)',
                  border: '1px solid rgba(34, 197, 94, 0.3)',
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#22c55e', fontSize: '12px', fontWeight: '800' }}>
                    <Check size={14} />
                    <span>Vidéo native actuellement associée au match</span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px', wordBreak: 'break-all' }}>
                    {uploadedVideoUrl || match.vodUrl || match.streamUrl}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default NativeBroadcasterModal;
