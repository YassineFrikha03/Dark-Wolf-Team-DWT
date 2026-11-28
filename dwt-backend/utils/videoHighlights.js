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
 * Mesure la durée réelle exacte d'un fichier vidéo en secondes via demux rapide (-c copy, sans décoder les pixels).
 */
const getExactVideoDurationSeconds = (filePath) => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve(0);
    }

    execFile(
      ffmpegPath,
      ['-i', filePath, '-c', 'copy', '-f', 'null', '-'],
      { maxBuffer: 1024 * 1024 * 8, timeout: 25000 },
      (err, stdout, stderr) => {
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
      }
    );
  });
};

/**
 * Réindexe rapidement un fichier WebM enregistré en direct (-c copy) pour activer les Cues/Seek et durée exacte.
 */
const remuxSeekableMedia = (inputPath) => {
  return new Promise((resolve) => {
    if (!inputPath || !fs.existsSync(inputPath) || !ffmpegPath) {
      return resolve(false);
    }
    const ext = path.extname(inputPath) || '.webm';
    const tempOut = `${inputPath}.seekfix${ext}`;

    execFile(
      ffmpegPath,
      ['-y', '-i', inputPath, '-c', 'copy', tempOut],
      { maxBuffer: 1024 * 1024 * 8, timeout: 30000 },
      (err) => {
        try {
          if (!err && fs.existsSync(tempOut) && fs.statSync(tempOut).size > 0) {
            fs.renameSync(tempOut, inputPath);
            return resolve(true);
          }
          if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
        } catch {
          try {
            if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
          } catch {}
        }
        return resolve(false);
      }
    );
  });
};

/**
 * Détecte rapidement les pics visuels (changements de scène / buts / actions majeures) sur toute la durée de la vidéo.
 */
const detectScenePeakTimestamps = (filePath) => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve([]);
    }

    execFile(
      ffmpegPath,
      ['-i', filePath, '-vf', 'fps=1,scale=240:-1,select=gt(scene\\,0.10),showinfo', '-an', '-f', 'null', '-'],
      { maxBuffer: 1024 * 1024 * 8, timeout: 30000 },
      (err, stdout, stderr) => {
        const output = `${stdout || ''}\n${stderr || ''}`;
        const matches = [...output.matchAll(/pts_time:([0-9.]+)/g)].map((m) => parseFloat(m[1]));
        const peaks = matches.filter((t) => Number.isFinite(t) && t >= 0.5);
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
    .replace(/[^a-zA-Z0-9\s\-|():]/g, ' ')
    .replace(/:/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 74);
};

/**
 * Découpe un extrait MP4 720p30 CFR compact et fluide avec habillage Broadcast Esport / Sportif (type Real Madrid / Pro Esports)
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
    const safeDuration = Math.max(1, Number(durationSeconds) || 3).toFixed(2);

    const hasFont = fs.existsSync(WINDOWS_BOLD_FONT);
    const mainText = sanitizeOverlayText(options.overlayText || '');
    const phaseText = sanitizeOverlayText(options.phaseLabel || '');

    const buildVf = (useOverlay) => {
      const scaleFilter = "scale='min(1280,iw)':-2,pad=ceil(iw/2)*2:ceil(ih/2)*2";
      if (!useOverlay || !hasFont || !mainText) {
        return ['-vf', scaleFilter];
      }
      const fontEscaped = WINDOWS_BOLD_FONT.replace(':', '\\:');
      const boxW = Math.min(820, Math.max(400, mainText.length * 10 + 56));
      let vf = `${scaleFilter},drawbox=x=20:y=16:w=${boxW}:h=36:color=black@0.78:t=fill,drawbox=x=20:y=16:w=6:h=36:color=#e60000@0.98:t=fill,drawtext=fontfile=${fontEscaped}:text=${mainText.replace(/ /g, '\\ ')}:fontcolor=white:fontsize=15:x=36:y=26`;
      if (phaseText) {
        const phaseBoxW = Math.min(420, Math.max(180, phaseText.length * 10 + 36));
        vf += `,drawbox=x=20:y=56:w=${phaseBoxW}:h=26:color=#e60000@0.88:t=fill,drawtext=fontfile=${fontEscaped}:text=${phaseText.replace(/ /g, '\\ ')}:fontcolor=white:fontsize=12:x=30:y=63`;
      }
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
        '-r',
        '30',
        '-vsync',
        'cfr',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '23',
        '-maxrate',
        '2400k',
        '-bufsize',
        '4800k',
        '-pix_fmt',
        'yuv420p',
        ...(withAudio ? ['-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2'] : ['-an']),
        '-movflags',
        '+faststart',
        outputPath
      ];

      execFile(ffmpegPath, args, { maxBuffer: 1024 * 1024 * 12, timeout: 90000 }, (err) => {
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

    runCut(true, Boolean(mainText));
  });
};

/**
 * Assemble plusieurs séquences d'action en un véritable Montage Broadcast (style Real Madrid / Pro Esports)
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

    const runConcat = (reencodeFallback = false) => {
      const args = reencodeFallback
        ? [
            '-y',
            '-f',
            'concat',
            '-safe',
            '0',
            '-i',
            listFilePath,
            '-r',
            '30',
            '-vsync',
            'cfr',
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-crf',
            '23',
            '-maxrate',
            '2400k',
            '-bufsize',
            '4800k',
            '-pix_fmt',
            'yuv420p',
            '-an',
            '-movflags',
            '+faststart',
            outputPath
          ]
        : ['-y', '-f', 'concat', '-safe', '0', '-i', listFilePath, '-c', 'copy', '-movflags', '+faststart', outputPath];

      execFile(ffmpegPath, args, { maxBuffer: 1024 * 1024 * 12, timeout: 120000 }, (err) => {
        if (!err && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
          try {
            if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath);
          } catch {}
          return resolve(`/uploads/${outputFileName}`);
        }
        if (!reencodeFallback) {
          return runConcat(true);
        }
        try {
          if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath);
        } catch {}
        return resolve(clipRelativeUrls[0] || null);
      });
    };

    runConcat(false);
  });
};

module.exports = {
  UPLOADS_DIR,
  resolveLocalUploadPath,
  getExactVideoDurationSeconds,
  remuxSeekableMedia,
  detectScenePeakTimestamps,
  cutHighlightClip,
  concatHighlightClips
};
