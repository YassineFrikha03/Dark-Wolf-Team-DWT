const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const PUBLIC_UPLOADS_DIR = path.join(__dirname, '..', '..', 'dwt-frontend', 'public', 'uploads');
const WINDOWS_BOLD_FONT = 'C:/Windows/Fonts/arialbd.ttf';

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
 * Mesure la durée réelle exacte d'un fichier vidéo en secondes
 */
const getExactVideoDurationSeconds = (filePath) => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve(0);
    }

    execFile(ffmpegPath, ['-i', filePath, '-f', 'null', '-'], { maxBuffer: 1024 * 1024 * 4, timeout: 20000 }, (err, stdout, stderr) => {
      const output = `${stdout || ''}\n${stderr || ''}`;

      const timeMatches = [...output.matchAll(/time=(\d{2}:\d{2}:\d{2}(?:\.\d+)?)/g)];
      if (timeMatches.length > 0) {
        const lastTs = timeMatches[timeMatches.length - 1][1];
        const sec = parseTimestampToSeconds(lastTs);
        if (sec > 0) return resolve(sec);
      }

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
 * Détecte les pics visuels (changements de scène / ralentis / buts / actions majeures) dans la vidéo enregistrée
 */
const detectScenePeakTimestamps = (filePath) => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve([]);
    }

    execFile(
      ffmpegPath,
      ['-i', filePath, '-vf', 'fps=1,scale=320:-1,select=gt(scene\\,0.12),showinfo', '-f', 'null', '-'],
      { maxBuffer: 1024 * 1024 * 6, timeout: 25000 },
      (err, stdout, stderr) => {
        const output = `${stdout || ''}\n${stderr || ''}`;
        const matches = [...output.matchAll(/pts_time:([0-9.]+)/g)].map((m) => parseFloat(m[1]));
        const peaks = matches.filter((t) => Number.isFinite(t) && t > 0.5);
        resolve(peaks);
      }
    );
  });
};

/**
 * Nettoie un texte pour l'incrustation FFmpeg drawtext sans caractère spécial risqué
 */
const sanitizeOverlayText = (text = '') => {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s\-|()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
};

/**
 * Découpe un extrait réel (.mp4) avec habillage broadcast Esport Dark Wolf Team
 */
const cutHighlightClip = (inputPath, startSeconds, durationSeconds, outputFileName, options = {}) => {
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

    const hasFont = fs.existsSync(WINDOWS_BOLD_FONT);
    const cleanText = sanitizeOverlayText(options.overlayText || '');
    const buildVf = (useOverlay) => {
      if (!useOverlay || !hasFont || !cleanText) return [];
      const fontEscaped = WINDOWS_BOLD_FONT.replace(':', '\\:');
      const boxW = Math.min(760, Math.max(360, cleanText.length * 10 + 48));
      const vf = `drawbox=x=20:y=18:w=${boxW}:h=36:color=black@0.75:t=fill,drawbox=x=20:y=18:w=6:h=36:color=#e60000@0.98:t=fill,drawtext=fontfile=${fontEscaped}:text=${cleanText.replace(/ /g, '\\ ')}:fontcolor=white:fontsize=15:x=36:y=28`;
      return ['-vf', vf];
    };

    const runCut = (withAudio, withOverlay) => {
      const args = [
        '-y',
        '-ss',
        safeStart,
        '-i',
        inputPath,
        '-t',
        safeDuration,
        ...buildVf(withOverlay),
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
        if (withOverlay) {
          return runCut(withAudio, false);
        }
        if (withAudio) {
          return runCut(false, false);
        }
        console.error('Echec decoupage highlight ffmpeg :', err?.message);
        return resolve(null);
      });
    };

    runCut(true, Boolean(cleanText));
  });
};

/**
 * Assemble plusieurs extraits découpés en une compilation Montage Highlights complète
 */
const concatHighlightClips = (clipRelativeUrls = [], outputFileName) => {
  return new Promise((resolve) => {
    const validPaths = clipRelativeUrls
      .map((u) => resolveLocalUploadPath(u))
      .filter((p) => p && fs.existsSync(p));

    if (validPaths.length < 2 || !ffmpegPath) {
      return resolve(clipRelativeUrls[0] || null);
    }

    const listFilePath = path.join(UPLOADS_DIR, `concat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.txt`);
    const outputPath = path.join(UPLOADS_DIR, outputFileName);
    const listContent = validPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n');

    try {
      fs.writeFileSync(listFilePath, listContent, 'utf8');
    } catch {
      return resolve(clipRelativeUrls[0] || null);
    }

    execFile(
      ffmpegPath,
      ['-y', '-f', 'concat', '-safe', '0', '-i', listFilePath, '-c', 'copy', '-movflags', '+faststart', outputPath],
      { maxBuffer: 1024 * 1024 * 8 },
      (err) => {
        try {
          if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath);
        } catch {}

        if (!err && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
          return resolve(`/uploads/${outputFileName}`);
        }
        return resolve(clipRelativeUrls[0] || null);
      }
    );
  });
};

module.exports = {
  UPLOADS_DIR,
  resolveLocalUploadPath,
  getExactVideoDurationSeconds,
  detectScenePeakTimestamps,
  cutHighlightClip,
  concatHighlightClips
};
