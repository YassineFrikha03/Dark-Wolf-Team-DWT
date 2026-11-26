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
  Sparkles,
  Check,
  AlertCircle,
  RefreshCw,
  Eye,
  Film,
  Clock,
  ExternalLink
} from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';

const NativeBroadcasterModal = ({ match, isOpen, onClose, onMatchUpdated, showToast }) => {
  const [activeTab, setActiveTab] = useState('screen'); // 'screen' | 'upload'
  const [isCapturing, setIsCapturing] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [useMic, setUseMic] = useState(true);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const screenVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Nettoyage à la fermeture
  useEffect(() => {
    if (!isOpen) {
      stopCapture();
      setElapsedTime(0);
    }
  }, [isOpen]);

  // Chronomètre de diffusion
  useEffect(() => {
    if (isBroadcasting) {
      timerRef.current = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isBroadcasting]);

  if (!isOpen || !match) return null;

  // Démarrer la capture d'écran / jeu directement dans le navigateur (Zéro app externe)
  const startCapture = async () => {
    try {
      // 1. Capture écran / fenêtre de jeu + audio système
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          cursor: 'always',
          frameRate: { ideal: 60, max: 60 },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      // 2. Microphone commentateur optionnel
      let combinedStream = displayStream;
      if (useMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const audioContext = new (window.AudioContext || window.webkitAudioContext)();
          const destination = audioContext.createMediaStreamDestination();

          if (displayStream.getAudioTracks().length > 0) {
            const displaySource = audioContext.createMediaStreamSource(displayStream);
            displaySource.connect(destination);
          }

          if (micStream.getAudioTracks().length > 0) {
            const micSource = audioContext.createMediaStreamSource(micStream);
            micSource.connect(destination);
          }

          const combinedAudioTracks = destination.stream.getAudioTracks();
          combinedStream = new MediaStream([
            ...displayStream.getVideoTracks(),
            ...(combinedAudioTracks.length > 0 ? combinedAudioTracks : displayStream.getAudioTracks())
          ]);
        } catch (micErr) {
          console.warn('Microphone non disponible, poursuite avec audio système :', micErr);
        }
      }

      mediaStreamRef.current = combinedStream;

      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = combinedStream;
        screenVideoRef.current.play().catch(() => {});
      }

      // Détecter si l'utilisateur arrête le partage via l'UI du navigateur
      displayStream.getVideoTracks()[0].onended = () => {
        stopBroadcastAndSave();
      };

      setIsCapturing(true);
      showToast?.('Capture de la fenêtre de jeu initialisée avec succès', 'success');
    } catch (err) {
      console.error('Erreur getDisplayMedia :', err);
      showToast?.('Impossible d\'accéder à la capture d\'écran (autorisation refusée ou annulée)', 'error');
    }
  };

  // Arrêter la capture
  const stopCapture = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    setIsCapturing(false);
    setIsBroadcasting(false);
  };

  // Lancer la diffusion en direct sur le site (avec écriture temps réel sur le serveur)
  const startLiveBroadcast = async () => {
    if (!mediaStreamRef.current) {
      await startCapture();
    }

    if (!mediaStreamRef.current) return;

    try {
      recordedChunksRef.current = [];

      // Initialiser le fichier flux live sur le serveur et passer le match en statut LIVE
      await API.post(`/matches/${match._id}/live-start`);

      const options = { mimeType: 'video/webm;codecs=vp9,opus' };
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options.mimeType = 'video/webm';
      }

      const recorder = new MediaRecorder(mediaStreamRef.current, options);
      mediaRecorderRef.current = recorder;

      const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`dwt_match_stream_${match._id}`) : null;
      if (bc) {
        bc.postMessage({ type: 'LIVE_STARTED', matchId: match._id });
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);

          // Envoyer le segment en direct au serveur pour les spectateurs
          const chunkFd = new FormData();
          chunkFd.append('chunk', event.data, 'chunk.webm');
          API.post(`/matches/${match._id}/live-chunk`, chunkFd, {
            headers: { 'Content-Type': 'multipart/form-data' }
          }).catch(() => {});

          if (bc) {
            event.data.arrayBuffer().then((buf) => {
              bc.postMessage({ type: 'LIVE_CHUNK', buffer: buf });
            }).catch(() => {});
          }
        }
      };

      recorder.start(2000); // Segment temps réel toutes les 2 secondes
      setIsBroadcasting(true);

      showToast?.('Match publié EN DIRECT sur le site ! Enregistrement et diffusion actifs.', 'success');
      onMatchUpdated?.();
    } catch (err) {
      console.error('Erreur démarrage recorder :', err);
      showToast?.('Erreur lors du démarrage du flux de diffusion direct', 'error');
    }
  };

  // Arrêter la diffusion, enregistrer le match et générer automatiquement les highlights Broadcast
  const stopBroadcastAndSave = async () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      await new Promise((resolve) => {
        recorder.onstop = () => resolve();
        try {
          recorder.stop();
        } catch {
          resolve();
        }
      });
    }

    stopCapture();
    setIsBroadcasting(false);

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(`dwt_match_stream_${match._id}`);
      bc.postMessage({ type: 'LIVE_ENDED', matchId: match._id });
      bc.close();
    }

    const chunks = recordedChunksRef.current;
    const recordedDurationSeconds = Math.max(elapsedTime, 1);

    try {
      showToast?.('Fin du match live : enregistrement et création automatique des highlights...', 'info');
      setIsUploading(true);

      let uploadedVodUrl = '';
      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const formData = new FormData();
        formData.append('file', blob, `match-vod-${match._id}-${Date.now()}.webm`);

        const uploadRes = await API.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (progressEvent) => {
            const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
            setUploadProgress(percent);
          }
        });
        uploadedVodUrl = uploadRes.data?.path || uploadRes.data?.url || '';
      }

      // Finaliser le match, sauvegarder la VOD et générer automatiquement les highlights style Broadcast prêts à publier
      await API.post(`/matches/${match._id}/live-finish`, {
        vodUrl: uploadedVodUrl,
        recordingDuration: recordedDurationSeconds
      });

      showToast?.('Match enregistré et highlights Broadcast générés ! Prêts à être publiés.', 'success');
      onMatchUpdated?.();
      onClose();
    } catch (err) {
      console.error('Erreur sauvegarde VOD :', err);
      showToast?.('Erreur lors de la sauvegarde du match et de la création des highlights', 'error');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Téléversement direct d'un fichier vidéo existant (.mp4, .webm)
  const handleFileUpload = async (file) => {
    if (!file) return;

    if (!/\.(mp4|webm|mkv|mov|m4v|avi)$/i.test(file.name) && !file.type.startsWith('video/')) {
      showToast?.('Format non supporté. Veuillez sélectionner une vidéo MP4 ou WebM.', 'error');
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(0);

      const formData = new FormData();
      formData.append('file', file);

      const res = await API.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
          setUploadProgress(percent);
        }
      });

      const uploadedPath = res.data?.path || res.data?.url;
      setUploadedVideoUrl(uploadedPath);

      // Lire la durée réelle du fichier vidéo sélectionné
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

      // Mettre à jour le match avec vidéo et durée réelle
      await API.put(`/matches/${match._id}`, {
        streamUrl: uploadedPath,
        vodUrl: uploadedPath,
        isRecorded: true,
        ...(detectedDuration > 0 ? { recordingDuration: detectedDuration } : {}),
        recordedAt: new Date().toISOString()
      });

      if (detectedDuration > 0) {
        await API.post(`/matches/${match._id}/analyze`, {
          recordingDuration: detectedDuration
        }).catch(() => {});
      }

      showToast?.('Fichier vidéo du match téléversé avec succès sur le serveur DWT !', 'success');
      onMatchUpdated?.();
    } catch (err) {
      console.error('Erreur upload vidéo match :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors du téléversement de la vidéo', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
      onClick={() => {
        if (!isBroadcasting) onClose();
      }}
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
        {/* Bouton Fermer */}
        <button
          onClick={() => {
            if (isBroadcasting) {
              if (window.confirm('Une diffusion est en cours. Voulez-vous vraiment l\'interrompre ?')) {
                stopBroadcastAndSave();
                onClose();
              }
            } else {
              stopCapture();
              onClose();
            }
          }}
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
          <X size={16} />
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
              STUDIO DE DIFFUSION NATIF (100% SANS APPLICATION EXTERNE)
            </h2>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
              Diffusez votre match DWT vs {match.opponent} ({match.game}) directement depuis votre navigateur ou téléversez votre fichier vidéo.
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
            <span>Capture Directe Écran / Jeu (Sans OBS)</span>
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
            <span>Téléverser un Fichier Vidéo Direct (.MP4 / .WEBM)</span>
          </button>
        </div>

        {/* CONTENU ONGLET 1 : CAPTURE DIRECTE D'ÉCRAN / FENÊTRE DE JEU */}
        {activeTab === 'screen' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Moniteur de Prévisualisation Vidéo 16:9 */}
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
                    Aucun logiciel externe requis. Cliquez sur « Démarrer la Capture » ci-dessous, puis sélectionnez la fenêtre de votre jeu ou votre écran complet avec l'audio.
                  </p>
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={startCapture}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 22px', fontSize: '13px', cursor: 'pointer' }}
                  >
                    <Play size={16} fill="#fff" />
                    <span>Démarrer la Capture d'Écran / Jeu</span>
                  </button>
                </div>
              )}

              {/* Badge d'état Live en surimpression */}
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

            {/* Barre de Commandes du Caster */}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setUseMic(!useMic)}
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
                  title="Activer ou désactiver votre micro commentateur"
                >
                  {useMic ? <Mic size={14} /> : <MicOff size={14} />}
                  <span>{useMic ? 'Micro Commentateur Activé' : 'Micro Désactivé'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {!isBroadcasting ? (
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={startLiveBroadcast}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 22px', fontSize: '13px', cursor: 'pointer' }}
                  >
                    <Radio size={16} />
                    <span>Lancer la Diffusion Directe sur le Site</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopBroadcastAndSave}
                    style={{
                      background: '#ef4444',
                      border: '1px solid #dc2626',
                      color: '#fff',
                      borderRadius: '6px',
                      padding: '10px 22px',
                      fontSize: '13px',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 0 20px rgba(239, 68, 68, 0.4)'
                    }}
                  >
                    <Square size={14} fill="#fff" />
                    <span>Arrêter la Diffusion & Sauvegarder la VOD</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CONTENU ONGLET 2 : TÉLÉVERSEMENT DE FICHIER VIDÉO DIRECT */}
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
                Formats acceptés : <strong>MP4, WebM, MKV</strong> jusqu'à <strong>500 Mo</strong>. Le fichier sera hébergé directement sur le serveur de la Dark Wolf Team.
              </p>
              <button
                type="button"
                className="btn-secondaire"
                style={{ padding: '8px 18px', fontSize: '12px', pointerEvents: 'none' }}
              >
                Parcourir mes fichiers locaux
              </button>
            </div>

            {/* Barre de progression du téléversement */}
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

            {/* Confirmation de vidéo liée */}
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

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn-secondaire"
                    onClick={() => {
                      API.put(`/matches/${match._id}`, { status: 'live' }).then(() => {
                        showToast?.('Match défini en DIRECT avec diffusion du fichier vidéo', 'success');
                        onMatchUpdated?.();
                      });
                    }}
                    style={{ padding: '6px 12px', fontSize: '11px', cursor: 'pointer' }}
                  >
                    Diffuser en LIVE
                  </button>
                  <button
                    type="button"
                    className="btn-secondaire"
                    onClick={() => {
                      API.put(`/matches/${match._id}`, { status: 'finished' }).then(() => {
                        showToast?.('Match défini en REPLAY TERMINÉ', 'success');
                        onMatchUpdated?.();
                      });
                    }}
                    style={{ padding: '6px 12px', fontSize: '11px', cursor: 'pointer' }}
                  >
                    Définir comme Replay
                  </button>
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
