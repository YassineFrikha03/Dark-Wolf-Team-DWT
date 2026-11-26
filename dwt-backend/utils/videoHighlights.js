const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const PUBLIC_UPLOADS_DIR = path.join(__dirname, '..', '..', 'dwt-frontend', 'public', 'uploads');

/**
 * Résout le chemin local sur disque d'une URL pointant vers /uploads/...
 */
const resolveLocalUploadPath = (videoUrl = '') => {
  if (!videoUrl || typeof videoUrl !== 'string') return null;
  const cleanUrl = videoUrl.split('#')[0].split('?')[0].trim();
  const marker = '/uploads/';
  const idx = cleanUrl.indexOf(marker);
  if (idx === -1) return null;

  const fileName = path.basename(cleanUrl.slice(idx + marker.length));
  if (!fileName) return null;

  const backendCandidate = path.join(UPLOADS_DIR, fileName);
  if (fs.existsSync(backendCandidate)) return backendCandidate;

  const publicCandidate = path.join(PUBLIC_UPLOADS_DIR, fileName);
  if (fs.existsSync(publicCandidate)) return publicCandidate;

  return null;
};

/**
 * Convertit une chaîne HH:MM:SS.xx en secondes décimales
 */
const parseTimestampToSeconds = (ts = '') => {
  const parts = ts.trim().split(':').map((p) => parseFloat(p));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
};

/**
 * Mesure la durée réelle exacte d'un fichier vidéo en secondes (compatible .webm MediaRecorder sans header)
 */
const getExactVideoDurationSeconds = (filePath) => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve(0);
    }

    execFile(ffmpegPath, ['-i', filePath, '-f', 'null', '-'], { maxBuffer: 1024 * 1024 * 4 }, (err, stdout, stderr) => {
      const output = `${stdout || ''}\n${stderr || ''}`;

      // 1. Chercher la dernière ligne "time=HH:MM:SS.xx" (durée réelle décodée)
      const timeMatches = [...output.matchAll(/time=(\d{2}:\d{2}:\d{2}(?:\.\d+)?)/g)];
      if (timeMatches.length > 0) {
        const lastTs = timeMatches[timeMatches.length - 1][1];
        const sec = parseTimestampToSeconds(lastTs);
        if (sec > 0) return resolve(sec);
      }

      // 2. Fallback vers Duration: HH:MM:SS.xx dans le header
      const durMatch = output.match(/Duration:\s*(\d{2}:\d{2}:\d{2}(?:\.\d+)?)/);
      if (durMatch) {
        const sec = parseTimestampToSeconds(durMatch[1]);
        if (sec > 0) return resolve(sec);
      }

      return resolve(0);
    });
  });
};

/**
 * Découpe un extrait réel (.mp4) depuis le fichier vidéo du match
 */
const cutHighlightClip = (inputPath, startSeconds, durationSeconds, outputFileName) => {
  return new Promise((resolve) => {
    if (!inputPath || !fs.existsSync(inputPath) || !ffmpegPath) {
      return resolve(null);
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const outputPath = path.join(UPLOADS_DIR, outputFileName);
    const safeStart = Math.max(0, Number(startSeconds) || 0).toFixed(2);
    const safeDuration = Math.max(1, Number(durationSeconds) || 2).toFixed(2);

    const runCut = (withAudio) => {
      const args = [
        '-y',
        '-ss',
        safeStart,
        '-i',
        inputPath,
        '-t',
        safeDuration,
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-crf',
        '24',
        ...(withAudio ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']),
        '-movflags',
        '+faststart',
        outputPath
      ];

      execFile(ffmpegPath, args, { maxBuffer: 1024 * 1024 * 8 }, (err) => {
        if (!err && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
          return resolve(`/uploads/${outputFileName}`);
        }
        if (withAudio) {
          // Réessayer sans piste audio si la capture écran ne contenait pas d'audio
          return runCut(false);
        }
        console.error('Echec decoupage highlight ffmpeg :', err?.message);
        return resolve(null);
      });
    };

    runCut(true);
  });
};

module.exports = {
  resolveLocalUploadPath,
  getExactVideoDurationSeconds,
  cutHighlightClip
};
