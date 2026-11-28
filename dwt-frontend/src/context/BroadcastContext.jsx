import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import API from '../services/api';

const BroadcastContext = createContext(null);

export const useBroadcast = () => useContext(BroadcastContext);

export const BroadcastProvider = ({ children }) => {
  const [activeMatch, setActiveMatch] = useState(null);
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [useMic, setUseMic] = useState(true);
  const [broadcastMessage, setBroadcastMessage] = useState(null);

  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const chunksStreamedBytesRef = useRef(0);
  const chunkErrorsRef = useRef(0);
  const pendingChunkUploadsRef = useRef([]);
  const activeMatchRef = useRef(null);
  const isBroadcastingRef = useRef(false);
  const timerRef = useRef(null);
  const previewVideoElRef = useRef(null);

  const syncActiveMatch = (matchObj) => {
    activeMatchRef.current = matchObj || null;
    setActiveMatch(matchObj || null);
  };

  const syncIsBroadcasting = (val) => {
    isBroadcastingRef.current = Boolean(val);
    setIsBroadcasting(Boolean(val));
  };

  const notifyStatus = (text, type = 'info') => {
    setBroadcastMessage({ text, type, id: Date.now() });
    window.dispatchEvent(new CustomEvent('dwt_broadcast_toast', { detail: { text, type } }));
  };

  // Chronomètre persistant tant que la diffusion est en cours (même en naviguant sur d'autres pages)
  useEffect(() => {
    if (isBroadcasting) {
      timerRef.current = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isBroadcasting]);

  // Réattacher le flux vidéo quand la modale du studio est rouverte
  const attachPreviewVideo = (videoEl) => {
    previewVideoElRef.current = videoEl;
    if (videoEl && mediaStreamRef.current) {
      videoEl.srcObject = mediaStreamRef.current;
      videoEl.play().catch(() => {});
    }
  };

  const stopCapture = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (previewVideoElRef.current) {
      previewVideoElRef.current.srcObject = null;
    }
    setIsCapturing(false);
    syncIsBroadcasting(false);
  };

  const startCapture = async (matchObj = null) => {
    if (matchObj) syncActiveMatch(matchObj);
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          cursor: 'always',
          frameRate: { ideal: 60, max: 60 },
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      const primaryVideoTrack = displayStream.getVideoTracks()[0];
      if (primaryVideoTrack && 'contentHint' in primaryVideoTrack) {
        primaryVideoTrack.contentHint = 'motion';
      }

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
      if (previewVideoElRef.current) {
        previewVideoElRef.current.srcObject = combinedStream;
        previewVideoElRef.current.play().catch(() => {});
      }

      displayStream.getVideoTracks()[0].onended = () => {
        stopBroadcastAndSave();
      };

      setIsCapturing(true);
      notifyStatus('Capture écran / jeu initialisée avec succès', 'success');
      return combinedStream;
    } catch (err) {
      console.error('Erreur getDisplayMedia :', err);
      notifyStatus('Impossible d\'accéder à la capture d\'écran (autorisation refusée ou annulée)', 'error');
      return null;
    }
  };

  const stopBroadcastAndSave = async () => {
    const targetMatch = activeMatchRef.current || activeMatch;
    const wasBroadcasting = isBroadcastingRef.current;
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

    if (pendingChunkUploadsRef.current.length > 0) {
      await Promise.allSettled(pendingChunkUploadsRef.current);
      pendingChunkUploadsRef.current = [];
    }

    const chunks = recordedChunksRef.current;
    const streamedBytes = chunksStreamedBytesRef.current;

    if (!targetMatch?._id || (!wasBroadcasting && chunks.length === 0 && streamedBytes === 0)) {
      setElapsedTime(0);
      return null;
    }

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(`dwt_match_stream_${targetMatch._id}`);
      bc.postMessage({ type: 'LIVE_ENDED', matchId: targetMatch._id });
      bc.close();
    }

    const recordedDurationSeconds = Math.max(elapsedTime, 1);

    try {
      notifyStatus('Fin du stream : enregistrement du match et création des highlights Broadcast...', 'info');
      setIsUploading(true);
      setUploadProgress(streamedBytes > 0 && chunkErrorsRef.current === 0 ? 85 : 0);

      let uploadedVodUrl = '';
      const needFallbackFullUpload = chunks.length > 0 && (streamedBytes === 0 || chunkErrorsRef.current > 0);
      if (needFallbackFullUpload) {
        try {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const formData = new FormData();
          formData.append('file', blob, `match-vod-${targetMatch._id}-${Date.now()}.webm`);

          const uploadRes = await API.post('/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
              const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
              setUploadProgress(percent);
            }
          });
          uploadedVodUrl = uploadRes.data?.path || uploadRes.data?.url || '';
        } catch (uploadErr) {
          console.warn('Upload complet fallback échoué, bascule sur live-match serveur :', uploadErr?.message);
          uploadedVodUrl = '';
        }
      }

      const finishRes = await API.post(`/matches/${targetMatch._id}/live-finish`, {
        vodUrl: uploadedVodUrl,
        recordingDuration: recordedDurationSeconds
      });

      if (finishRes.data?.match) {
        syncActiveMatch(finishRes.data.match);
      }
      setUploadProgress(100);
      notifyStatus('Match terminé, enregistré et highlights créés (prêts à publier)', 'success');
      setElapsedTime(0);
      setIsStudioOpen(false);
      syncActiveMatch(null);
      window.dispatchEvent(new Event('dwt_matches_updated'));
      return finishRes.data?.match || null;
    } catch (err) {
      console.error('Erreur sauvegarde VOD :', err);
      notifyStatus(
        err.response?.data?.message || 'Erreur lors de la sauvegarde du match et des highlights',
        'error'
      );
      return null;
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      recordedChunksRef.current = [];
      chunksStreamedBytesRef.current = 0;
      chunkErrorsRef.current = 0;
    }
  };

  const startLiveBroadcast = async (matchObj = null, overrideStream = null) => {
    const targetMatch = matchObj || activeMatchRef.current || activeMatch;
    if (!targetMatch?._id) return;
    syncActiveMatch(targetMatch);

    let activeStream = overrideStream || mediaStreamRef.current;
    if (!activeStream) {
      activeStream = await startCapture(targetMatch);
      if (!activeStream) return;
    }

    try {
      recordedChunksRef.current = [];
      chunksStreamedBytesRef.current = 0;
      chunkErrorsRef.current = 0;
      pendingChunkUploadsRef.current = [];
      setElapsedTime(0);

      const candidateMimes = [
        'video/webm;codecs=h264,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp8',
        'video/webm;codecs=vp9,opus',
        'video/webm'
      ];
      const chosenMimeType = candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      const liveStartRes = await API.post(`/matches/${targetMatch._id}/live-start`, {
        mimeType: chosenMimeType
      });
      if (liveStartRes.data?.match) {
        syncActiveMatch(liveStartRes.data.match);
      }

      const recorder = new MediaRecorder(activeStream, {
        mimeType: chosenMimeType,
        videoBitsPerSecond: 3500000,
        audioBitsPerSecond: 128000
      });
      mediaRecorderRef.current = recorder;

      const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`dwt_match_stream_${targetMatch._id}`) : null;
      if (bc) {
        bc.postMessage({ type: 'LIVE_STARTED', matchId: targetMatch._id, mimeType: chosenMimeType });
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);

          const chunkFd = new FormData();
          chunkFd.append('chunk', event.data, 'chunk.webm');
          const reqPromise = API.post(`/matches/${targetMatch._id}/live-chunk`, chunkFd, {
            headers: {
              'Content-Type': 'multipart/form-data',
              'X-Stream-MimeType': chosenMimeType
            }
          })
            .then(() => {
              chunksStreamedBytesRef.current += event.data.size;
            })
            .catch(() => {
              chunkErrorsRef.current += 1;
            });
          pendingChunkUploadsRef.current.push(reqPromise);
        }
      };

      recorder.start(1000);
      syncIsBroadcasting(true);
      notifyStatus('Match publié EN DIRECT et enregistrement démarré ! Vous pouvez visiter le site sans couper le stream.', 'success');
      window.dispatchEvent(new Event('dwt_matches_updated'));
    } catch (err) {
      console.error('Erreur démarrage recorder :', err);
      notifyStatus(err.response?.data?.message || 'Erreur lors du démarrage du stream direct', 'error');
    }
  };

  const captureAndGoLive = async (matchObj = null) => {
    const stream = await startCapture(matchObj);
    if (stream) {
      await startLiveBroadcast(matchObj, stream);
    }
  };

  const openStudio = (matchObj) => {
    if (matchObj) {
      syncActiveMatch(matchObj);
    }
    setIsStudioOpen(true);
  };

  const closeStudioModal = () => {
    // Ne coupe PAS la diffusion si un stream ou une capture est en cours
    setIsStudioOpen(false);
  };

  return (
    <BroadcastContext.Provider
      value={{
        activeMatch,
        setActiveMatch,
        isStudioOpen,
        openStudio,
        closeStudioModal,
        isCapturing,
        isBroadcasting,
        isUploading,
        uploadProgress,
        elapsedTime,
        useMic,
        setUseMic,
        broadcastMessage,
        mediaStreamRef,
        attachPreviewVideo,
        startCapture,
        stopCapture,
        startLiveBroadcast,
        captureAndGoLive,
        stopBroadcastAndSave
      }}
    >
      {children}
    </BroadcastContext.Provider>
  );
};
