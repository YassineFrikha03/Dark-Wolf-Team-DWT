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
 * Calcule la médiane d'un tableau numérique pour obtenir une ligne de base robuste au bruit
 */
const computeMedian = (values = []) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

/**
 * Extrait une chronologie audio RMS + Peak_level (par tranches de 0.5s) pour repérer tirs/explosions/kills ou clameur/commentaires/buts
 */
const extractAudioRmsTimeline = (filePath) => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve([]);
    }

    execFile(
      ffmpegPath,
      [
        '-vn',
        '-i',
        filePath,
        '-af',
        'aresample=16000,asetnsamples=n=8000,astats=metadata=1:reset=1,ametadata=print:file=-',
        '-f',
        'null',
        '-'
      ],
      { maxBuffer: 1024 * 1024 * 32, timeout: 60000 },
      (_err, stdout, stderr) => {
        const output = `${stdout || ''}\n${stderr || ''}`;
        const rows = [];
        let curT = 0;
        let rms = -90;
        let peak = -90;
        for (const line of output.split('\n')) {
          const tm = line.match(/pts_time:([0-9.]+)/);
          if (tm) {
            if (rms > -90) rows.push({ t: curT, rms, peak });
            curT = parseFloat(tm[1]);
            rms = -90;
            peak = -90;
          }
          const rm = line.match(/Overall\.RMS_level=(-?[0-9.inf]+)/i);
          if (rm) {
            const val = parseFloat(rm[1]);
            rms = Number.isFinite(val) ? Math.max(-90, val) : -90;
          }
          const pm = line.match(/Overall\.Peak_level=(-?[0-9.inf]+)/i);
          if (pm) {
            const val = parseFloat(pm[1]);
            peak = Number.isFinite(val) ? Math.max(-90, val) : -90;
          }
        }
        if (rms > -90) rows.push({ t: curT, rms, peak });
        resolve(rows);
      }
    );
  });
};

/**
 * Extrait en un seul décodage vidéo le mouvement central (terrain/combat), la luminosité globale (détection noir/transition) et la saturation HUD
 */
const extractVisualActionTimeline = (filePath, gameCategory = 'combat') => {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
      return resolve({ scd: [], yavg: [], sat: [] });
    }

    // Football : bandeau haut complet (scores des 2 équipes + bannière GOAL)
    // Combat/FPS/MOBA : haut-centre à haut-droite (kill feed + bannières d'élimination)
    const hudCrop = gameCategory === 'football' ? '200:54:20:0' : '140:56:85:0';
    const filterGraph = `[0:v]fps=2,scale=240:135,split=3[vf][vb][vh];[vf]crop=160:90:40:22,scdet=t=2.2:sc_pass=1,metadata=print:file=-[vs];[vb]signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-[vy];[vh]crop=${hudCrop},signalstats,metadata=print:key=lavfi.signalstats.SATAVG:file=-[vsat]`;

    execFile(
      ffmpegPath,
      ['-an', '-i', filePath, '-filter_complex', filterGraph, '-map', '[vs]', '-map', '[vy]', '-map', '[vsat]', '-f', 'null', '-'],
      { maxBuffer: 1024 * 1024 * 36, timeout: 110000 },
      (_err, stdout, stderr) => {
        const output = `${stdout || ''}\n${stderr || ''}`;
        const scd = [];
        const yavg = [];
        const sat = [];
        let curT = 0;
        for (const line of output.split('\n')) {
          const tm = line.match(/pts_time:([0-9.]+)/);
          if (tm) curT = parseFloat(tm[1]);
          const sm = line.match(/lavfi\.scd\.score=([0-9.]+)/);
          if (sm) scd.push({ t: curT, score: parseFloat(sm[1]) });
          const ym = line.match(/lavfi\.signalstats\.YAVG=([0-9.]+)/);
          if (ym) yavg.push({ t: curT, y: parseFloat(ym[1]) });
          const stm = line.match(/lavfi\.signalstats\.SATAVG=([0-9.]+)/);
          if (stm) sat.push({ t: curT, sat: parseFloat(stm[1]) });
        }
        resolve({ scd, yavg, sat });
      }
    );
  });
};

/**
 * Évalue le potentiel "Fight/Kill" (Combat) ou "Grosse Action / But des 2 équipes" (Football) à chaque seconde
 * en filtrant strictement les menus, lobbys, transitions noires et phases AFK statiques.
 */
const scoreActionTimelineBins = (bins, totalSec, baselineRms, baselineSat, gameCategory) => {
  const getSlice = (from, to) => bins.slice(Math.max(0, from), Math.min(bins.length, to + 1));
  const isLongMatch = totalSec >= 60;

  return bins.map((_, t) => {
    const core = getSlice(t - 2, t + 2);
    const wide = getSlice(t - 8, t + 8);
    const wideActiveSec = wide.filter((b) => b.scdCount > 0 || b.scdSum >= 2.2).length;
    const coreActiveSec = core.filter((b) => b.scdCount > 0 || b.scdSum >= 2.2).length;
    const minBright = core.length ? Math.min(...core.map((b) => b.yMin)) : 128;
    const brightSlice = getSlice(t - 1, t + 1);
    const maxBrightJump = brightSlice.length ? Math.max(...brightSlice.map((b) => b.yMax - b.yMin), 0) : 0;

    if (gameCategory === 'football') {
      const impact = getSlice(t - 1, t + 4);
      const buildUp = getSlice(t - 6, t);
      const replayWin = getSlice(t + 2, t + 12);
      const preHud = getSlice(t - 6, t - 2);

      const isGameplay = isLongMatch
        ? wideActiveSec >= 8 && minBright >= 32 && t >= 8 && t <= totalSec - 8
        : minBright >= 25;

      const maxRmsBoost = Math.max(0, ...impact.map((b) => (b.hasAudio ? b.rmsMax - baselineRms : 0)));
      const avgRmsBoost =
        impact.reduce((s, b) => s + Math.max(0, b.hasAudio ? b.rmsMax - baselineRms : 0), 0) / Math.max(1, impact.length);
      const peakBoost = Math.max(0, ...impact.map((b) => (b.hasAudio ? b.peakMax - (baselineRms + 8) : 0)));
      const roarScore = avgRmsBoost * 2.6 + maxRmsBoost * 1.7 + peakBoost * 1.1;

      const buildUpFlux = buildUp.reduce((s, b) => s + Math.min(24, b.scdSum), 0) / Math.max(1, buildUp.length);
      const impactFlux = impact.reduce((s, b) => s + Math.min(28, b.scdSum), 0) / Math.max(1, impact.length);

      // Ralentis / coupures de célébration déclenchés après un but ou grosse parade (des deux équipes)
      const replayCuts = replayWin.filter((b) => b.scdMax >= 12).length;
      const preSat = preHud.length ? preHud.reduce((s, b) => s + b.satMax, 0) / preHud.length : baselineSat;
      const hudJump = Math.min(18, Math.max(0, Math.max(...impact.map((b) => b.satMax), baselineSat) - Math.max(baselineSat, preSat)));

      const replayScore = Math.min(4, replayCuts) * 10.0;
      const goalSynergy = roarScore >= 3.5 && (replayCuts >= 2 || hudJump >= 5) ? 16 : 0;

      let totalScore = roarScore + buildUpFlux * 0.45 + impactFlux * 0.4 + replayScore + hudJump * 1.7 + goalSynergy;
      if (!isGameplay) totalScore = 0;

      const isGoalOrMajorChance = isGameplay && ((replayCuts >= 2 && roarScore >= 3.5) || (hudJump >= 5 && roarScore >= 3));
      return {
        time: t,
        score: Number(totalScore.toFixed(2)),
        isRealGameplay: isGameplay,
        tag: isGoalOrMajorChance ? 'goal_or_major_chance' : 'big_play',
        audioBoost: Number(maxRmsBoost.toFixed(1)),
        visualActivity: Number((buildUpFlux + impactFlux).toFixed(1)),
        hudPop: Number(hudJump.toFixed(1)),
        windowBefore: 5,
        windowAfter: 5
      };
    }

    // Combat / FPS / BR / MOBA : détection chirurgicale des fights, rafales de tirs et éliminations (kills)
    const abruptMenuCut = Math.max(...core.map((b) => b.scdMax), 0) >= 36 && wideActiveSec <= 10;
    const isGameplay = isLongMatch
      ? wideActiveSec >= 10 && coreActiveSec >= 3 && minBright >= 38 && maxBrightJump < 45 && !abruptMenuCut && t >= 15 && t <= totalSec - 15
      : minBright >= 25 && maxBrightJump < 60;

    const audioCore = core.filter((b) => b.hasAudio);
    const avgRmsCore = audioCore.length ? audioCore.reduce((s, b) => s + b.rmsMax, 0) / audioCore.length : baselineRms;
    const maxPeakCore = Math.max(...audioCore.map((b) => b.peakMax), baselineRms);
    const rmsAboveGlobal = Math.max(0, avgRmsCore - baselineRms);
    const peakBoost = Math.max(0, maxPeakCore - (baselineRms + 8));
    const gunfireShots = audioCore.filter((b) => b.peakMax - b.rmsMax >= 9 && b.peakMax >= baselineRms + 10).length;

    const motionCore = core.reduce((s, b) => s + Math.min(18, b.scdSum), 0) / Math.max(1, core.length);
    const transientSat = isGameplay
      ? Math.min(10, Math.max(0, Math.max(...core.map((b) => b.satMax), baselineSat) - baselineSat))
      : 0;

    let totalScore =
      rmsAboveGlobal * 3.8 +
      peakBoost * 2.2 +
      gunfireShots * 5.5 +
      Math.min(16, motionCore) * 1.4 +
      transientSat * 1.4;

    if (!isGameplay) totalScore = 0;

    const isKillCluster = isGameplay && ((gunfireShots >= 4 && transientSat >= 4) || rmsAboveGlobal >= 6);
    return {
      time: t,
      score: Number(totalScore.toFixed(2)),
      isRealGameplay: isGameplay,
      tag: isKillCluster ? 'kill_cluster' : 'fight',
      audioBoost: Number(rmsAboveGlobal.toFixed(1)),
      visualActivity: Number(motionCore.toFixed(1)),
      hudPop: Number(transientSat.toFixed(1)),
      windowBefore: 4,
      windowAfter: 5
    };
  });
};

/**
 * Calcule une fenêtre de découpe serrée autour du pic réel (concentrée sur l'action sans longue marche/attente).
 */
const buildTightEnvelopeForPeak = (scored, peakCand, totalSec, gameCategory) => {
  const isFootball = gameCategory === 'football';
  const minDur = totalSec < 20 ? Math.max(2, Math.round(totalSec / 3)) : isFootball ? 9 : 7;
  const maxDur = totalSec < 20 ? totalSec : isFootball ? 13 : 11;
  const maxPre = isFootball ? 6 : 4;
  const maxPost = isFootball ? 6 : 5;
  const minPre = isFootball ? 4 : 3;
  const minPost = isFootball ? 4 : 3;

  const threshold = Math.max(18, peakCand.score * 0.45);
  let pre = minPre;
  for (let d = minPre + 1; d <= maxPre; d++) {
    const idx = peakCand.time - d;
    if (idx >= 0 && scored[idx]?.score >= threshold) pre = d;
    else break;
  }

  let post = minPost;
  for (let d = minPost + 1; d <= maxPost; d++) {
    const idx = peakCand.time + d;
    if (idx < scored.length && scored[idx]?.score >= threshold) post = d;
    else break;
  }

  let startSec = Math.max(0, peakCand.time - pre);
  let endSec = Math.min(totalSec, peakCand.time + post);
  if (endSec - startSec < minDur) {
    endSec = Math.min(totalSec, startSec + minDur);
    startSec = Math.max(0, endSec - minDur);
  }
  if (endSec - startSec > maxDur) {
    startSec = Math.max(0, peakCand.time - Math.floor(maxDur / 2));
    endSec = Math.min(totalSec, startSec + maxDur);
  }

  return {
    clipStart: startSec,
    clipDuration: Math.max(1, endSec - startSec)
  };
};

/**
 * Sélectionne les meilleurs temps forts non chevauchants en excluant menus/AFK et en resserrant chaque extrait sur l'action pure.
 */
const detectGameActionMoments = async (filePath, options = {}) => {
  if (!filePath || !fs.existsSync(filePath) || !ffmpegPath) {
    return [];
  }

  const gameCategory = options.gameCategory === 'football' ? 'football' : 'combat';
  const targetCount = Math.max(2, Math.min(8, Number(options.targetCount) || 6));

  const [audioRows, visualData] = await Promise.all([
    extractAudioRmsTimeline(filePath),
    extractVisualActionTimeline(filePath, gameCategory)
  ]);

  const maxDetectedT = Math.max(
    Number(options.totalDurationSec) || 0,
    audioRows.length ? audioRows[audioRows.length - 1].t : 0,
    visualData.scd.length ? visualData.scd[visualData.scd.length - 1].t : 0,
    visualData.sat.length ? visualData.sat[visualData.sat.length - 1].t : 0
  );

  const totalSec = Math.floor(maxDetectedT);
  if (totalSec < 3) return [];

  const bins = Array.from({ length: totalSec + 1 }, () => ({
    hasAudio: false,
    rmsMax: -90,
    peakMax: -90,
    scdSum: 0,
    scdMax: 0,
    scdCount: 0,
    yMin: 255,
    yMax: 0,
    satMax: 0
  }));

  for (const r of audioRows) {
    const idx = Math.min(totalSec, Math.max(0, Math.floor(r.t)));
    if (!bins[idx].hasAudio || r.rms > bins[idx].rmsMax) {
      bins[idx].rmsMax = r.rms;
      bins[idx].hasAudio = true;
    }
    if (r.peak > bins[idx].peakMax) {
      bins[idx].peakMax = r.peak;
    }
  }
  for (const r of visualData.scd) {
    const idx = Math.min(totalSec, Math.max(0, Math.floor(r.t)));
    bins[idx].scdSum += r.score;
    bins[idx].scdMax = Math.max(bins[idx].scdMax, r.score);
    bins[idx].scdCount += 1;
  }
  for (const r of visualData.yavg) {
    const idx = Math.min(totalSec, Math.max(0, Math.floor(r.t)));
    bins[idx].yMin = Math.min(bins[idx].yMin, r.y);
    bins[idx].yMax = Math.max(bins[idx].yMax, r.y);
  }
  for (const r of visualData.sat) {
    const idx = Math.min(totalSec, Math.max(0, Math.floor(r.t)));
    bins[idx].satMax = Math.max(bins[idx].satMax, r.sat);
  }

  // Fallback propre si aucune frame YAVG n'a été captée sur une piste très courte
  bins.forEach((b) => {
    if (b.yMin === 255) {
      b.yMin = 128;
      b.yMax = 128;
    }
  });

  const audioSamples = bins.filter((b) => b.hasAudio).map((b) => b.rmsMax);
  const satSamples = bins.filter((b) => b.satMax > 0).map((b) => b.satMax);
  const baselineRms = audioSamples.length ? computeMedian(audioSamples) : -35;
  const baselineSat = satSamples.length ? computeMedian(satSamples) : 14;

  const scored = scoreActionTimelineBins(bins, totalSec, baselineRms, baselineSat, gameCategory);
  const minGap = totalSec >= 120 ? Math.max(22, Math.min(28, Math.floor(totalSec / (targetCount * 3)))) : Math.max(6, Math.floor(totalSec / (targetCount * 1.5)));

  const sortedDesc = [...scored].sort((a, b) => b.score - a.score);
  const picked = [];
  for (const cand of sortedDesc) {
    if (picked.length >= targetCount) break;
    if (cand.score <= 0) break;
    if (cand.time < 2 && totalSec > 20) continue;
    const tooClose = picked.some((p) => Math.abs(p.time - cand.time) < minGap);
    if (!tooClose) picked.push(cand);
  }

  // Si aucune seconde n'a franchi le filtre strict (cas d'un clip court ou très calme), prendre les meilleurs scores bruts espacés
  if (picked.length === 0) {
    const rawFallback = [...scored].filter((c) => totalSec <= 20 || (c.time >= 4 && c.time <= totalSec - 4));
    rawFallback.sort((a, b) => b.visualActivity + b.audioBoost - (a.visualActivity + a.audioBoost));
    for (const cand of rawFallback) {
      if (picked.length >= Math.min(targetCount, 4)) break;
      if (!picked.some((p) => Math.abs(p.time - cand.time) < minGap)) picked.push(cand);
    }
  }

  // N'inclure le final que s'il s'agit d'un vrai moment d'action actif (jamais un écran AFK ou menu de fin)
  const topScore = picked[0]?.score || 0;
  const lateStart = Math.floor(totalSec * 0.72);
  if (totalSec >= 60 && topScore > 0 && !picked.some((p) => p.time >= lateStart)) {
    const bestLate = sortedDesc.find(
      (c) =>
        c.time >= lateStart &&
        c.isRealGameplay &&
        c.score >= topScore * 0.65 &&
        !picked.some((p) => Math.abs(p.time - c.time) < Math.max(16, minGap * 0.7))
    );
    if (bestLate && picked.length > 0) {
      picked[picked.length - 1] = bestLate;
    }
  }

  return picked
    .sort((a, b) => a.time - b.time)
    .map((m) => ({
      ...m,
      ...buildTightEnvelopeForPeak(scored, m, totalSec, gameCategory)
    }));
};

/**
 * Détecte rapidement les pics d'action sur toute la durée de la vidéo (enveloppe compatible).
 */
const detectScenePeakTimestamps = async (filePath) => {
  const moments = await detectGameActionMoments(filePath, { gameCategory: 'combat', targetCount: 8 });
  return moments.map((m) => m.time);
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
        'superfast',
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
  detectGameActionMoments,
  cutHighlightClip,
  concatHighlightClips
};
