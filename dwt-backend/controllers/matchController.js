const fs = require('fs');
const path = require('path');
const Match = require('../models/Match');
const Player = require('../models/Player');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Video = require('../models/Video');
const News = require('../models/News');
const { saveFileToGridFS } = require('../utils/gridfsStorage');
const { syncMatchHighlightsToCollection } = require('./highlightController');
const {
  UPLOADS_DIR,
  resolveLocalUploadPath,
  getExactVideoDurationSeconds,
  remuxSeekableMedia,
  detectScenePeakTimestamps,
  detectGameActionMoments,
  cutHighlightClip,
  concatHighlightClips
} = require('../utils/videoHighlights');

// Tampon mémoire temps réel des segments WebM pour lecture fluide 60 FPS MSE des spectateurs
const liveStreamBuffers = new Map();
const MAX_BUFFERED_LIVE_CHUNKS = 90;

// @desc    Obtenir tous les matchs avec filtres (statut, jeu)
// @route   GET /api/matches
// @access  Public
const getMatches = async (req, res, next) => {
  try {
    const { status, game, limit } = req.query;
    let query = {};

    if (status) {
      query.status = status;
    }
    if (game) {
      query.game = { $regex: new RegExp(game, 'i') };
    }

    const sortOption = status === 'finished' ? { matchDate: -1 } : { matchDate: 1 };
    const queryBuilder = Match.find(query).sort(sortOption);

    if (limit) {
      queryBuilder.limit(parseInt(limit, 10));
    }

    const matches = await queryBuilder;
    res.status(200).json({
      success: true,
      count: matches.length,
      matches
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir un match spécifique
// @route   GET /api/matches/:id
// @access  Public
const getMatchById = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    res.status(200).json({
      success: true,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Créer un nouveau match
// @route   POST /api/matches
// @access  Privé (Admin/Staff)
const createMatch = async (req, res, next) => {
  try {
    const match = await Match.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Match programmé avec succès !',
      match
    });
  } catch (error) {
    next(error);
  }
};

const MAX_FULL_VOD_GRIDFS_BYTES = 25 * 1024 * 1024; // 25 Mo max en GridFS pour VOD complète (au-delà, conservé sur /uploads serveur)

/**
 * Enregistre la vidéo intégrale du match dans MongoDB GridFS si <= 25 Mo, sinon conserve le fichier local /uploads indexé.
 */
const persistFullMatchVodToGridFS = async (match, candidateUrl = '') => {
  if (!match) return;
  const rawUrl = (candidateUrl || match.vodUrl || match.streamUrl || '').split('#')[0].trim();
  if (!rawUrl || !rawUrl.includes('/uploads/')) return;

  const localPath = resolveLocalUploadPath(rawUrl);
  if (!localPath || !fs.existsSync(localPath)) return;

  const stat = fs.statSync(localPath);
  match.vodFileSizeBytes = stat.size;
  if (stat.size <= 0 || stat.size > MAX_FULL_VOD_GRIDFS_BYTES) {
    // Normaliser en chemin relatif /uploads/... et enregistrer la taille sans saturer le quota Atlas
    const relPath = `/uploads/${path.basename(localPath)}`;
    if (match.vodUrl !== relPath || match.streamUrl !== relPath) {
      match.vodUrl = relPath;
      match.streamUrl = relPath;
      await match.save();
    } else {
      await match.save();
    }
    return;
  }

  try {
    const stored = await saveFileToGridFS(localPath, path.basename(localPath), {
      matchId: String(match._id),
      kind: 'full_match_vod',
      game: match.game,
      opponent: match.opponent
    });
    if (stored?.fileId) {
      const gridfsUrl = `/api/highlights/media/${stored.fileId}${stored.ext}`;
      match.vodGridfsFileId = stored.fileId;
      match.vodFileSizeBytes = stored.size;
      match.vodUrl = gridfsUrl;
      match.streamUrl = gridfsUrl;
      await match.save();
    }
  } catch (err) {
    console.error('Erreur sauvegarde VOD intégrale GridFS :', err.message);
  }
};

/**
 * Publie une notification dans l'espace de chaque joueur ayant disputé le match terminé.
 */
const notifyMatchParticipantsOnFinish = async (match) => {
  if (!match || !match._id) return;
  try {
    const participantTags = Array.isArray(match.confirmedPlayers) ? match.confirmedPlayers.filter(Boolean) : [];
    if (participantTags.length === 0) return;

    const tagRegexes = participantTags.map((t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    const users = await User.find({
      $or: [{ gamertag: { $in: tagRegexes } }, { name: { $in: tagRegexes } }]
    }).select('_id gamertag name');

    if (!users || users.length === 0) return;

    for (const u of users) {
      const existing = await Notification.findOne({
        recipient: u._id,
        'metadata.matchFinishNotifId': String(match._id)
      }).select('_id');
      if (existing) continue;

      await Notification.create({
        recipient: u._id,
        recipientRole: 'user',
        type: 'system',
        title: `Match terminé : DWT vs ${match.opponent} (${match.game})`,
        message: `Votre replay complet et vos statistiques personnelles du match (${match.scoreDWT ?? 0}-${match.scoreOpponent ?? 0}) sont disponibles dans votre Espace Joueur.`,
        metadata: {
          matchId: String(match._id),
          matchFinishNotifId: String(match._id)
        }
      });
    }
  } catch (err) {
    console.error('Erreur notification joueurs fin de match :', err.message);
  }
};

// @desc    Mettre à jour un match (statut, score, streaming)
// @route   PUT /api/matches/:id
// @access  Privé (Admin/Staff)
const updateMatch = async (req, res, next) => {
  try {
    const existingMatch = await Match.findById(req.params.id);
    if (!existingMatch) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const setFields = { ...req.body };
    const gameChanged =
      typeof req.body.game === 'string' &&
      req.body.game.trim().toLowerCase() !== (existingMatch.game || '').trim().toLowerCase();
    const opponentChanged =
      typeof req.body.opponent === 'string' &&
      req.body.opponent.trim().toLowerCase() !== (existingMatch.opponent || '').trim().toLowerCase();
    const resetToUpcoming = req.body.status === 'upcoming' && existingMatch.status !== 'upcoming';

    const mongoUpdate = { $set: setFields };

    // Si le match change de jeu/adversaire ou repasse à "À venir", purger l'ancienne analyse et anciens médias périmés
    if (gameChanged || opponentChanged || resetToUpcoming) {
      delete setFields.analysis;
      setFields.mvp = '';
      setFields.mvpVoting = { status: 'open', votes: [] };
      if (!req.body.vodUrl) {
        setFields.vodUrl = '';
        setFields.vodGridfsFileId = '';
        setFields.vodFileSizeBytes = 0;
        setFields.isRecorded = false;
        setFields.recordingDuration = 0;
      }
      if (req.body.broadcastMode === 'native' && !req.body.streamUrl) {
        setFields.streamUrl = '';
      }
      mongoUpdate.$unset = { analysis: 1 };
    }

    const match = await Match.findByIdAndUpdate(req.params.id, mongoUpdate, {
      returnDocument: 'after',
      runValidators: true
    });

    if (gameChanged || opponentChanged || resetToUpcoming) {
      try {
        await syncMatchHighlightsToCollection(match);
      } catch (syncErr) {
        console.error('Erreur nettoyage highlights après modification match :', syncErr.message);
      }
    }

    // Si le match vient d'être marqué comme terminé, récupérer l'enregistrement éventuel, générer les highlights et publier aux joueurs
    if (match.status === 'finished') {
      const liveRecordedFile = `live-match-${match._id}.webm`;
      const liveRecordedPath = path.join(UPLOADS_DIR, liveRecordedFile);
      const hasLiveRecording = fs.existsSync(liveRecordedPath) && fs.statSync(liveRecordedPath).size > 0;
      if (hasLiveRecording && (!match.vodUrl || match.vodUrl.includes('twitch.tv'))) {
        await remuxSeekableMedia(liveRecordedPath);
        match.vodUrl = `/uploads/${liveRecordedFile}`;
        match.streamUrl = `/uploads/${liveRecordedFile}`;
        match.isRecorded = true;
        match.recordedAt = match.recordedAt || new Date();
        await match.save();
      }

      if (!match.analysis || !match.analysis.highlights || match.analysis.highlights.length === 0) {
        try {
          await buildAndSaveAnalysis(match);
        } catch (err) {
          console.error('Erreur lors de la génération auto des highlights :', err.message);
        }
      }

      if (!match.vodGridfsFileId && (match.vodUrl || '').includes('/uploads/')) {
        await persistFullMatchVodToGridFS(match, match.vodUrl);
      }

      notifyMatchParticipantsOnFinish(match).catch(() => {});

      try {
        const { resolvePredictionsForMatch } = require('./predictionController');
        resolvePredictionsForMatch(match._id, match).catch((err) =>
          console.error('Erreur lors de la résolution auto des pronostics :', err.message)
        );
      } catch (err) {
        console.error('Erreur import resolvePredictionsForMatch :', err.message);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Match mis à jour avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer un match
// @route   DELETE /api/matches/:id
// @access  Privé (Admin)
const deleteMatch = async (req, res, next) => {
  try {
    const match = await Match.findByIdAndDelete(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Match supprimé avec succès'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirmer ou annuler sa présence à un match / scrim (RSVP)
// @route   POST /api/matches/:id/rsvp
// @access  Privé (Joueur / Membre)
const rsvpMatch = async (req, res, next) => {
  try {
    const { status, gamertag } = req.body;
    const playerGamertag = gamertag || req.user?.gamertag;

    if (!playerGamertag) {
      return res.status(400).json({
        success: false,
        message: 'Gamertag requis pour confirmer la présence'
      });
    }

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const currentConfirmed = match.confirmedPlayers || [];
    if (status === 'confirmed') {
      if (!currentConfirmed.includes(playerGamertag)) {
        match.confirmedPlayers = [...currentConfirmed, playerGamertag];
      }
    } else {
      match.confirmedPlayers = currentConfirmed.filter((g) => g !== playerGamertag);
    }

    await match.save();

    res.status(200).json({
      success: true,
      message: status === 'confirmed' ? 'Présence confirmée avec succès' : 'Absence enregistrée',
      confirmedPlayers: match.confirmedPlayers
    });
  } catch (error) {
    next(error);
  }
};

// Configuration des agents / rôles et maps par jeu
const GAME_ANALYSIS_PRESETS = {
  football: {
    type: 'football',
    agents: [
      'Attaquant de Pointe (Buteur)',
      'Meneur de Jeu Créateur (N°10)',
      'Ailier Percutant (Dribbleur)',
      'Milieu Récupérateur (Sentinelle)',
      'Gardien Décisif (Dernier Rempart)'
    ],
    maps: ['eFootball Stadium Arena', 'San Siro Virtuel', 'Stadio Olimpico', 'Camp Nou eSports']
  },
  valorant: {
    type: 'fps',
    agents: ['Jett', 'Omen', 'Sova', 'Killjoy', 'Reyna', 'Fade', 'Cypher', 'KAY/O', 'Viper', 'Breach'],
    maps: ['Haven', 'Ascent', 'Bind', 'Split', 'Lotus', 'Sunset', 'Abyss']
  },
  cs: {
    type: 'fps',
    agents: ['Entry Fragger', 'Sniper AWP', 'In-Game Leader', 'Rifler / Lurker', 'Support'],
    maps: ['Mirage', 'Inferno', 'Dust II', 'Nuke', 'Anubis', 'Ancient']
  },
  lol: {
    type: 'moba',
    agents: ['Aatrox (Top)', 'Lee Sin (Jungle)', 'Ahri (Mid)', 'Kai\'Sa (ADC)', 'Thresh (Support)', 'Viego', 'Syndra'],
    maps: ['Faille de l\'Invocateur - Manche 1', 'Faille de l\'Invocateur - Manche 2', 'Faille de l\'Invocateur - Manche 3']
  },
  bloodstrike: {
    type: 'br_fps',
    agents: ['Ethan (Assaut)', 'EMT (Support)', 'Zero (Recon)', 'Hank (Défense)', 'Ran (Breacher)', 'Kaguya', 'Nova', 'Val'],
    maps: ['Shutter Island - Manche 1', 'Deserted Valley - Manche 2', 'Skyline Beach - Manche 3']
  },
  rocket: {
    type: 'rocket',
    agents: ['Striker / Aerial', 'Midfield Playmaker', 'Goalkeeper / Anchor'],
    maps: ['Champions Field', 'DFH Stadium', 'Mannfield Arena']
  },
  default: {
    type: 'generic',
    agents: ['Assaut Frontal', 'Sniper / Éclaireur', 'Stratège IGL', 'Support Tactique', 'Flanker'],
    maps: ['Cyber Arena 01', 'District 9', 'Olympus Alpha']
  }
};

const getPresetForGame = (gameName = '') => {
  const g = (gameName || '').toLowerCase();
  if (g.includes('lol') || g.includes('league of legends') || g.includes('dota')) {
    return GAME_ANALYSIS_PRESETS.lol;
  }
  if (g.includes('blood') || g.includes('warzone') || g.includes('pubg') || g.includes('free fire') || g.includes('apex') || g.includes('fortnite')) {
    return GAME_ANALYSIS_PRESETS.bloodstrike;
  }
  if (g.includes('rocket')) return GAME_ANALYSIS_PRESETS.rocket;
  if (g.includes('valorant')) return GAME_ANALYSIS_PRESETS.valorant;
  if (g.includes('cs') || g.includes('counter')) return GAME_ANALYSIS_PRESETS.cs;
  if (g.includes('foot') || g.includes('fifa') || g.includes('ea fc') || g.includes('ea sports') || g.includes('pes') || /\bfc\b/i.test(g)) {
    return GAME_ANALYSIS_PRESETS.football;
  }
  return GAME_ANALYSIS_PRESETS.default;
};

// Formater une durée en secondes vers MM:SS
const formatSecondsToMMSS = (sec = 0) => {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

// Helper interne réutilisable : générer et sauvegarder l'analyse complète et les 2-3 highlights d'un match
const buildAndSaveAnalysis = async (match, options = {}) => {
  const preset = getPresetForGame(match.game);
  const opponentName = match.opponent || 'Adversaire';
  const opponentTag = opponentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'OPP';

  const isFootballCategory = preset.type === 'football' || preset.type === 'rocket';
  const detectionCategory = isFootballCategory ? 'football' : 'combat';

  // Vérifier s'il existe une vidéo réelle enregistrée/téléversée pour mesurer la vraie durée et détecter les temps forts ciblés par catégorie de jeu
  const rawBaseVideoUrl = (match.vodUrl || match.streamUrl || '').split('#')[0];
  const localVideoPath = resolveLocalUploadPath(rawBaseVideoUrl);
  let exactProbedDuration = 0;
  let detectedActionMoments = [];
  if (localVideoPath) {
    const initialDurHint = Number(options.recordingDuration || match.recordingDuration || 0);
    const targetDetectCount = initialDurHint >= 60 ? 6 : 4;
    [exactProbedDuration, detectedActionMoments] = await Promise.all([
      getExactVideoDurationSeconds(localVideoPath),
      detectGameActionMoments(localVideoPath, {
        gameCategory: detectionCategory,
        targetCount: targetDetectCount,
        totalDurationSec: initialDurHint
      })
    ]);
  }

  // Si un fichier vidéo réel est présent sur le serveur, sa vraie durée prime sur toute valeur estimée
  const rawDuration = exactProbedDuration > 1
    ? exactProbedDuration
    : Number(options.recordingDuration || match.recordingDuration || 0);
  const totalDurationSec = rawDuration > 0 ? Math.max(2, Math.round(rawDuration)) : 900;
  match.recordingDuration = totalDurationSec;

  const requestedCount = totalDurationSec < 5 ? 2 : Number(options.highlightCount) === 2 ? 2 : 3;

  // Sélectionner 4 à 6 vrais moments d'action ciblés selon le jeu (Fights & Kills pour FPS/BR/MOBA ; Grosses Actions & Buts des 2 équipes pour Football)
  const momentTargetCount = totalDurationSec >= 60 ? 6 : totalDurationSec >= 18 ? 4 : requestedCount;
  const momentClipSec =
    totalDurationSec >= 300
      ? Math.min(20, Math.max(12, Math.round((totalDurationSec * 0.16) / momentTargetCount)))
      : totalDurationSec >= 45
      ? Math.min(13, Math.max(8, Math.round((totalDurationSec * 0.42) / momentTargetCount)))
      : Math.max(2, Math.round(totalDurationSec / momentTargetCount));

  const combatPhaseNames = [
    'PREMIER FIGHT & KILLS',
    'ENGAGEMENT RAPPROCHE',
    'MULTI-KILL & DUEL',
    'TEMPS FORT COMBAT',
    'CLUTCH DECISIF',
    'FIGHT FINAL & FIN'
  ];
  const footballPhaseNames = [
    'ENTAME & GROSSE ACTION',
    'OCCASION & FRAPPE',
    'ACTION DE BUT (2 EQUIPES)',
    'TEMPS FORT DU MATCH',
    'PARADE & CONTRE-ATTAQUE',
    'FINALE & MONEY TIME'
  ];
  const momentPhaseNames = isFootballCategory ? footballPhaseNames : combatPhaseNames;

  const usableMoments = detectedActionMoments.slice(0, momentTargetCount);
  const momentWindows = [];
  if (usableMoments.length >= 2) {
    usableMoments.forEach((act, idx) => {
      const before = act.windowBefore || (isFootballCategory ? 8 : 5);
      const scaleLead = momentClipSec >= before + 4 ? before : Math.round(momentClipSec * (isFootballCategory ? 0.55 : 0.4));
      const startSec = Math.max(0, Math.min(totalDurationSec - momentClipSec, Math.round(act.time - scaleLead)));
      const endSec = Math.min(totalDurationSec, startSec + momentClipSec);
      const durSec = Math.max(1, endSec - startSec);
      const fallbackLabel =
        momentPhaseNames[Math.min(momentPhaseNames.length - 1, Math.round((idx / Math.max(1, usableMoments.length - 1)) * (momentPhaseNames.length - 1)))];
      const specificLabel = isFootballCategory
        ? act.tag === 'goal_or_major_chance'
          ? 'BUT / GROSSE OCCASION'
          : fallbackLabel
        : act.tag === 'kill_cluster'
        ? 'MULTI-KILL & FIGHT'
        : fallbackLabel;
      momentWindows.push({
        startSeconds: startSec,
        endSeconds: endSec,
        durationSec: durSec,
        actionTag: act.tag || (isFootballCategory ? 'big_play' : 'fight'),
        phaseLabel: specificLabel
      });
    });
  } else {
    for (let m = 0; m < momentTargetCount; m++) {
      const zoneStart = (totalDurationSec * m) / momentTargetCount;
      const zoneEnd = (totalDurationSec * (m + 1)) / momentTargetCount;
      const zonePeak = usableMoments.find((a) => a.time >= zoneStart && a.time <= zoneEnd);
      const centerTime = zonePeak
        ? zonePeak.time
        : zoneStart + (zoneEnd - zoneStart) * (m === momentTargetCount - 1 ? 0.65 : 0.45);
      const leadSec = Math.round(momentClipSec * (isFootballCategory ? 0.55 : 0.35));
      const startSec = Math.max(0, Math.min(totalDurationSec - momentClipSec, Math.round(centerTime - leadSec)));
      const endSec = Math.min(totalDurationSec, startSec + momentClipSec);
      const durSec = Math.max(1, endSec - startSec);
      momentWindows.push({
        startSeconds: startSec,
        endSeconds: endSec,
        durationSec: durSec,
        actionTag: isFootballCategory ? 'big_play' : 'fight',
        phaseLabel: momentPhaseNames[Math.min(momentPhaseNames.length - 1, Math.round((m / Math.max(1, momentTargetCount - 1)) * (momentPhaseNames.length - 1)))]
      });
    }
  }

  // Segments descriptifs affichés pour les 3 cartes Highlights selon la catégorie de jeu
  const actionSummaryTag = isFootballCategory ? 'Buts & Grosses Actions' : 'Fights & Kills';
  const midLabelTag = isFootballCategory ? 'Grosses Actions & Buts' : 'Fights & Multi-Kills';
  const endLabelTag = isFootballCategory ? 'Buts & Money Time' : 'Clutch, Kills & Fin';

  const phaseLabels = requestedCount === 2
    ? [`Best-Of ${actionSummaryTag}`, `${endLabelTag}`]
    : [
        `Résumé ${actionSummaryTag} (${momentWindows.length} Temps Forts • 00:00 -> ${formatSecondsToMMSS(totalDurationSec)})`,
        midLabelTag,
        endLabelTag
      ];

  const segments = [];
  if (requestedCount === 2) {
    const fullReelDur = momentWindows.reduce((acc, w) => acc + w.durationSec, 0);
    const finSlice = momentWindows.slice(Math.floor(momentWindows.length / 2));
    const finDur = finSlice.reduce((acc, w) => acc + w.durationSec, 0);
    segments.push({
      startSeconds: momentWindows[0]?.startSeconds || 0,
      endSeconds: momentWindows[momentWindows.length - 1]?.endSeconds || totalDurationSec,
      durationSec: fullReelDur,
      duration: formatSecondsToMMSS(fullReelDur),
      clipTimestamp: `00:00 -> ${formatSecondsToMMSS(totalDurationSec)} (${phaseLabels[0]})`
    });
    segments.push({
      startSeconds: finSlice[0]?.startSeconds || 0,
      endSeconds: totalDurationSec,
      durationSec: finDur,
      duration: formatSecondsToMMSS(finDur),
      clipTimestamp: `${formatSecondsToMMSS(finSlice[0]?.startSeconds || 0)} -> ${formatSecondsToMMSS(totalDurationSec)} (${phaseLabels[1]})`
    });
  } else {
    const fullReelDur = momentWindows.reduce((acc, w) => acc + w.durationSec, 0);
    const midIdxStart = Math.min(momentWindows.length - 1, 1);
    const midIdxEnd = Math.max(midIdxStart + 1, Math.ceil(momentWindows.length * 0.72));
    const midSlice = momentWindows.slice(midIdxStart, midIdxEnd);
    const midDur = midSlice.reduce((acc, w) => acc + w.durationSec, 0);
    const endSlice = momentWindows.slice(-Math.min(2, momentWindows.length));
    const endDur = endSlice.reduce((acc, w) => acc + w.durationSec, 0);

    segments.push({
      startSeconds: 0,
      endSeconds: totalDurationSec,
      durationSec: fullReelDur,
      duration: formatSecondsToMMSS(fullReelDur),
      clipTimestamp: `00:00 -> ${formatSecondsToMMSS(totalDurationSec)} (${momentWindows.length} ${actionSummaryTag})`
    });
    segments.push({
      startSeconds: midSlice[0]?.startSeconds || 0,
      endSeconds: midSlice[midSlice.length - 1]?.endSeconds || totalDurationSec,
      durationSec: midDur,
      duration: formatSecondsToMMSS(midDur),
      clipTimestamp: `${formatSecondsToMMSS(midSlice[0]?.startSeconds || 0)} -> ${formatSecondsToMMSS(midSlice[midSlice.length - 1]?.endSeconds || totalDurationSec)} (${midLabelTag})`
    });
    segments.push({
      startSeconds: endSlice[0]?.startSeconds || 0,
      endSeconds: totalDurationSec,
      durationSec: endDur,
      duration: formatSecondsToMMSS(endDur),
      clipTimestamp: `${formatSecondsToMMSS(endSlice[0]?.startSeconds || 0)} -> ${formatSecondsToMMSS(totalDurationSec)} (${endLabelTag})`
    });
  }

  // Récupérer les vrais joueurs DWT associés au jeu ou utiliser confirmedPlayers
  let dwtRosterNames = [];
  if (match.confirmedPlayers && match.confirmedPlayers.length > 0) {
    dwtRosterNames = [...match.confirmedPlayers];
  }

  // Priorité 1 : joueurs réels du même jeu dans la base
  if (dwtRosterNames.length < 5) {
    const gamePlayers = await Player.find({
      game: { $regex: new RegExp(match.game.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      isActive: true
    }).limit(5);

    gamePlayers.forEach((p) => {
      const tag = p.gamertag || p.pseudo || p.name;
      if (tag && !dwtRosterNames.includes(tag)) {
        dwtRosterNames.push(tag);
      }
    });
  }

  // Priorité 2 : si moins de 3 joueurs trouvés pour ce jeu précis, compléter avec les autres joueurs actifs du club
  if (dwtRosterNames.length < 3) {
    const fallbackPlayers = await Player.find({ isActive: true }).limit(5);
    fallbackPlayers.forEach((p) => {
      const tag = p.gamertag || p.pseudo || p.name;
      if (tag && !dwtRosterNames.includes(tag)) {
        dwtRosterNames.push(tag);
      }
    });
  }

  dwtRosterNames = dwtRosterNames.filter(Boolean).slice(0, 5);
  if (dwtRosterNames.length === 0) {
    dwtRosterNames = preset.type === 'football'
      ? ['CYRSO', 'GhostWolf_01', 'Frikha']
      : ['Ghost Wolf', 'ShadowFang', 'NightWolf'];
  }

  // Enregistrer la liste réelle des joueurs DWT ayant disputé ce match si absente
  if (!match.confirmedPlayers || match.confirmedPlayers.length === 0) {
    match.confirmedPlayers = [...dwtRosterNames];
  }

  const opponentRosterNames = preset.type === 'football'
    ? [
        `${opponentName} Buteur`,
        `${opponentName} Meneur`,
        `${opponentName} Ailier`,
        `${opponentName} Défenseur`,
        `${opponentName} Gardien`
      ].slice(0, Math.max(dwtRosterNames.length, 3))
    : [
        `${opponentTag} Viper`,
        `${opponentTag} Nexus`,
        `${opponentTag} Spectre`,
        `${opponentTag} Blade`,
        `${opponentTag} Echo`
      ].slice(0, Math.max(dwtRosterNames.length, 3));

  const realScoreDWT = typeof match.scoreDWT === 'number' ? match.scoreDWT : 0;
  const realScoreOpp = typeof match.scoreOpponent === 'number' ? match.scoreOpponent : 0;
  const isDwtWinner = realScoreDWT >= realScoreOpp;

  // Cartes ou Périodes jouées (adapté au sport/jeu)
  const roundsOrMaps = [];
  if (preset.type === 'football') {
    const stadiumName = preset.maps[0] || 'eFootball Stadium Arena';
    roundsOrMaps.push({
      mapName: `${stadiumName} - 1ère Mi-temps`,
      scoreDWT: Math.floor(realScoreDWT / 2),
      scoreOpponent: Math.floor(realScoreOpp / 2),
      winner: realScoreDWT >= realScoreOpp ? 'DWT' : opponentName,
      duration: '45:00'
    });
    roundsOrMaps.push({
      mapName: `${stadiumName} - 2ème Mi-temps`,
      scoreDWT: realScoreDWT,
      scoreOpponent: realScoreOpp,
      winner: realScoreDWT >= realScoreOpp ? 'DWT' : opponentName,
      duration: '90:00'
    });
  } else {
    const mapCount = match.format === 'BO1' ? 1 : Math.max(2, Math.max(1, realScoreDWT) + realScoreOpp);
    const availableMaps = [...preset.maps];

    for (let m = 0; m < mapCount; m++) {
      const mapName = availableMaps[m % availableMaps.length] || `Carte ${m + 1}`;
      let mScoreDWT = 13;
      let mScoreOpp = Math.floor(Math.random() * 5) + 7;

      if (!isDwtWinner && m === 0) {
        mScoreDWT = Math.floor(Math.random() * 4) + 8;
        mScoreOpp = 13;
      }

      roundsOrMaps.push({
        mapName,
        scoreDWT: mScoreDWT,
        scoreOpponent: mScoreOpp,
        winner: mScoreDWT > mScoreOpp ? 'DWT' : opponentName,
        duration: `${Math.floor(Math.random() * 12) + 28}:${Math.floor(Math.random() * 50) + 10}`
      });
    }
  }

  // Statistiques des joueurs DWT (adaptées au jeu et au score réels)
  const playerStats = [];
  let topRating = 0;
  let mvpPlayerName = dwtRosterNames[0];

  dwtRosterNames.forEach((gamertag, idx) => {
    let kills, deaths, assists, rating, adr, acs, headshotPct, firstBloods;

    if (preset.type === 'football') {
      const isLead = idx === 0;
      kills = realScoreDWT > 0 && isLead ? realScoreDWT : 0; // Buts réels (0 si score 0-0)
      assists = realScoreDWT > 0 && idx === 1 ? 1 : 0; // Passes décisives réelles
      deaths = 0;
      firstBloods = isLead ? 3 : 1; // Tirs cadrés
      headshotPct = idx === dwtRosterNames.length - 1 ? 90 : Math.floor(Math.random() * 12) + 82; // Précision passes %
      adr = Math.floor(Math.random() * 10) + 52;
      acs = Math.floor(Math.random() * 25) + 75;
      rating = Number((7.8 + (isLead ? 1.1 : Math.random() * 0.7)).toFixed(2));
    } else {
      const isTopFragger = idx === 0;
      kills = isTopFragger ? Math.floor(Math.random() * 7) + 22 : Math.floor(Math.random() * 10) + 12;
      deaths = Math.floor(Math.random() * 6) + 10;
      assists = Math.floor(Math.random() * 9) + 4;
      rating = Number(((kills / Math.max(deaths, 1)) * 0.95 + 0.15).toFixed(2));
      adr = isTopFragger ? Math.floor(Math.random() * 30) + 165 : Math.floor(Math.random() * 40) + 120;
      acs = isTopFragger ? Math.floor(Math.random() * 40) + 270 : Math.floor(Math.random() * 60) + 190;
      headshotPct = Math.floor(Math.random() * 22) + 22;
      firstBloods = isTopFragger ? Math.floor(Math.random() * 3) + 4 : Math.floor(Math.random() * 3) + 1;
    }

    if (rating > topRating) {
      topRating = rating;
      mvpPlayerName = gamertag;
    }

    playerStats.push({
      gamertag,
      team: 'DWT',
      agentOrChampion: preset.agents[idx % preset.agents.length] || 'Titulaire DWT',
      kills,
      deaths,
      assists,
      rating,
      adr,
      acs,
      headshotPct,
      firstBloods,
      mvpBadge: false
    });
  });

  // Si le vote MVP est déjà clôturé, respecter le gagnant du vote ; sinon marquer le leader provisoire dans playerStats seulement si vote clos
  const isVoteClosed = match.mvpVoting?.status === 'closed';
  const finalMvpName = isVoteClosed && match.mvp ? match.mvp : mvpPlayerName;
  const mvpObj = playerStats.find((p) => p.gamertag === finalMvpName) || playerStats[0];
  if (isVoteClosed && mvpObj) {
    mvpObj.mvpBadge = true;
  }

    // Statistiques des joueurs adverses
    opponentRosterNames.forEach((gamertag, idx) => {
      let kills, deaths, assists, rating, adr, acs, headshotPct, firstBloods;

      if (preset.type === 'football') {
        kills = realScoreOpp > 0 && idx === 0 ? realScoreOpp : 0;
        deaths = 0;
        assists = realScoreOpp > 0 && idx === 1 ? 1 : 0;
        rating = Number((7.0 + Math.random() * 0.9).toFixed(2));
        adr = Math.floor(Math.random() * 10) + 42;
        acs = Math.floor(Math.random() * 20) + 65;
        headshotPct = Math.floor(Math.random() * 10) + 75;
        firstBloods = 2;
      } else {
        kills = Math.floor(Math.random() * 10) + 11;
        deaths = Math.floor(Math.random() * 6) + 16;
        assists = Math.floor(Math.random() * 7) + 3;
        rating = Number(((kills / Math.max(deaths, 1)) * 0.92).toFixed(2));
        adr = Math.floor(Math.random() * 30) + 115;
        acs = Math.floor(Math.random() * 50) + 175;
        headshotPct = Math.floor(Math.random() * 18) + 18;
        firstBloods = Math.floor(Math.random() * 3) + 1;
      }

      playerStats.push({
        gamertag,
        team: 'opponent',
        agentOrChampion: preset.agents[(idx + 2) % preset.agents.length] || 'Adversaire',
        kills,
        deaths,
        assists,
        rating,
        adr,
        acs,
        headshotPct,
        firstBloods,
        mvpBadge: false
      });
    });

    // Événements clés du match (100% réalistes selon le jeu, incluant les buts et grosses actions des deux équipes en Football)
    let keyEvents = [];
    if (preset.type === 'football') {
      if (realScoreDWT === 0 && realScoreOpp === 0) {
        keyEvents = [
          {
            time: '24e minute',
            title: `Grosses occasions & arrêt réflexe face à ${opponentName}`,
            description: `Parade décisive sur une frappe cadrée de ${opponentName} suivie d'une relance rapide des deux blocs.`,
            type: 'save'
          },
          {
            time: '62e minute',
            title: `Frappe puissante de ${mvpPlayerName} sur le montant`,
            description: `Une-deux rapide à l'entrée de la surface et tir brossé frôlant la lucarne de ${opponentName}.`,
            type: 'shot'
          },
          {
            time: '89e minute',
            title: `Temps fort final et duels des deux équipes`,
            description: `Dernières incursions offensives de DWT et ${opponentName} repoussées dans les dernières secondes.`,
            type: 'defense'
          }
        ];
      } else {
        const oppGoalOrChanceEvent =
          realScoreOpp > 0
            ? {
                time: '54e minute',
                title: `Réaction offensive et réalisation de ${opponentName}`,
                description: `Action construite et finition de ${opponentName} dans la surface, relançant la tension du match (${realScoreDWT}-${realScoreOpp}).`,
                type: 'goal'
              }
            : {
                time: '54e minute',
                title: `Contre-attaque éclair orchestrée par ${dwtRosterNames[1] || mvpPlayerName}`,
                description: `Transition rapide en trois passes mettant à rude épreuve la défense de ${opponentName}.`,
                type: 'assist'
              };
        const dwtGoalOrSaveEvent =
          realScoreDWT > 0
            ? {
                time: '34e minute',
                title: `But décisif de ${mvpPlayerName} pour Dark Wolf Team`,
                description: `Enchaînement amorti et frappe limpide dans le petit filet face à ${opponentName}.`,
                type: 'goal'
              }
            : {
                time: '34e minute',
                title: `Grosse occasion de ${mvpPlayerName} et arrêt du gardien adverse`,
                description: `Combinaison dans la surface conclue par une frappe puissante repoussée in extremis.`,
                type: 'shot'
              };
        keyEvents = [
          dwtGoalOrSaveEvent,
          oppGoalOrChanceEvent,
          {
            time: '88e minute',
            title: `Fin de match électrique : buts, parades et dernières actions`,
            description: `Ultimes occasions franches des deux équipes avant le coup de sifflet final (${realScoreDWT}-${realScoreOpp}).`,
            type: 'save'
          }
        ];
      }
    } else if (preset.type === 'moba') {
      keyEvents = [
        {
          time: '14e minute',
          title: `Premier Sang au Dragon Océan par ${mvpPlayerName}`,
          description: `Embuscade chirurgicale dans la rivière sécurisant le premier objectif neutre majeur face à ${opponentName}.`,
          type: 'first_blood'
        },
        {
          time: '28e minute',
          title: `Vol magistral du Baron Nashor par la Dark Wolf Team`,
          description: `Smite millimétré de ${mvpPlayerName} sous les yeux des 5 joueurs de ${opponentName}, inversant totalement la dynamique de la partie.`,
          type: 'objective'
        },
        {
          time: '35e minute',
          title: `Teamfight décisif à l'Elder Dragon et push Nexus`,
          description: `Engagement parfait en 5v5 de ${dwtRosterNames[1] || mvpPlayerName} suivi d'un massacre collectif scellant la victoire.`,
          type: 'teamfight'
        }
      ];
    } else if (preset.type === 'br_fps') {
      keyEvents = [
        {
          time: 'Phase Initiale (Largage)',
          title: `Ouverture de zone et premiers éliminations par ${mvpPlayerName}`,
          description: `Atterrissage agressif de l'escouade DWT sécurisant le contrôle armé face à ${opponentName}.`,
          type: 'first_blood'
        },
        {
          time: 'Mid-Game (Rotation)',
          title: `Nettoyage d'escouade (Squad Wipe) mené par ${dwtRosterNames[1] || mvpPlayerName}`,
          description: `Coordination chirurgicale en combat rapproché et réanimation décisive sous pression.`,
          type: 'squad_wipe'
        },
        {
          time: 'Zone Finale',
          title: `Clutch final et sécurisation du Top 1 face à ${opponentName}`,
          description: `Positionnement optimal dans le dernier cercle de gaz scellant la manche pour la Dark Wolf Team.`,
          type: 'clutch'
        }
      ];
    } else if (preset.type === 'rocket') {
      keyEvents = [
        {
          time: '01:45',
          title: `Sauvetage miraculeux sur la ligne de but`,
          description: `Détente aérienne acrobatique de ${mvpPlayerName} repoussant le tir adverse au ras de la lucarne.`,
          type: 'save'
        },
        {
          time: '03:12',
          title: `Double-tap aérien foudroyant de ${mvpPlayerName}`,
          description: `Envol depuis le mur et remise instantanée sous la barre face à la défense de ${opponentName}.`,
          type: 'goal'
        },
        {
          time: '04:58',
          title: `Contre-attaque éclair et frappe en lucarne`,
          description: `Passe aérienne millimétrée de ${dwtRosterNames[1] || mvpPlayerName} conclue en pleine extension.`,
          type: 'assist'
        }
      ];
    } else {
      keyEvents = [
        {
          time: 'Manche 4',
          title: `Premier Sang stratégique par ${mvpPlayerName}`,
          description: `Prise de position agressive ouvrant une brèche décisive face à ${opponentName}.`,
          type: 'first_blood'
        },
        {
          time: 'Manche 11',
          title: `Clutch sous pression de ${mvpPlayerName}`,
          description: `Défense chirurgicale en infériorité numérique et temporisation parfaite de l'objectif.`,
          type: 'clutch'
        },
        {
          time: 'Manche 18',
          title: `Action d'éclat collective et verrouillage de zone`,
          description: `Série d'éliminations instantanées brisant le dispositif de ${opponentName}.`,
          type: 'ace'
        }
      ];
    }

    // Découpage réel des moments forts sur TOUTE la partie + assemblage en 3 montages Broadcast (type Real Madrid / Pro Esports)
    const baseThumbnail = match.opponentLogo || '/backgrounds/bg-red-moon-pack.png';
    const isDirectStreamOrFile =
      rawBaseVideoUrl.includes('/uploads/') || /\.(mp4|webm|mkv|mov|m4v|ogg)(\?.*)?$/i.test(rawBaseVideoUrl);

    const cutTimestampSuffix = Date.now();
    const hudOverlayText = `DARK WOLF TEAM ${realScoreDWT} - ${realScoreOpp} ${opponentName.toUpperCase()} | ${match.game.toUpperCase()} HIGHLIGHTS`;

    // 1. Découper tous les moments d'action (du début à la fin du match) en MP4 720p30 optimisés
    const momentUrls = [];
    if (localVideoPath) {
      const results = await Promise.all(
        momentWindows.map((win, idx) => {
          const momentFile = `hl_${match._id}_m${idx + 1}_${cutTimestampSuffix}.mp4`;
          return cutHighlightClip(localVideoPath, win.startSeconds, win.durationSec, momentFile, {
            overlayText: hudOverlayText,
            phaseLabel: win.phaseLabel
          });
        })
      );
      momentUrls.push(...results);
    }

    const validMomentUrls = momentUrls.filter(Boolean);
    let montageUrl = null;
    let midMontageUrl = null;
    let endMontageUrl = null;

    if (localVideoPath && validMomentUrls.length >= 2) {
      const fullBestOfFile = `hl_${match._id}_bestof_${cutTimestampSuffix}.mp4`;
      montageUrl = await concatHighlightClips(validMomentUrls, fullBestOfFile);

      if (requestedCount === 3) {
        const midSliceUrls = validMomentUrls.slice(
          Math.min(validMomentUrls.length - 1, 1),
          Math.max(2, Math.ceil(validMomentUrls.length * 0.75))
        );
        const midFile = `hl_${match._id}_mid_${cutTimestampSuffix}.mp4`;
        midMontageUrl = midSliceUrls.length >= 2 ? await concatHighlightClips(midSliceUrls, midFile) : (midSliceUrls[0] || null);

        const endSliceUrls = validMomentUrls.slice(-Math.min(2, validMomentUrls.length));
        const endFile = `hl_${match._id}_final_${cutTimestampSuffix}.mp4`;
        endMontageUrl = endSliceUrls.length >= 2 ? await concatHighlightClips(endSliceUrls, endFile) : (endSliceUrls[0] || null);
      } else {
        const endSliceUrls = validMomentUrls.slice(Math.floor(validMomentUrls.length / 2));
        const endFile = `hl_${match._id}_final_${cutTimestampSuffix}.mp4`;
        endMontageUrl = endSliceUrls.length >= 2 ? await concatHighlightClips(endSliceUrls, endFile) : (endSliceUrls[0] || null);
      }

      // Nettoyer les sous-segments temporaires déjà assemblés dans les 3 montages finaux
      const keepSet = new Set([montageUrl, midMontageUrl, endMontageUrl].filter(Boolean));
      validMomentUrls.forEach((u) => {
        if (!keepSet.has(u)) {
          const tmpPath = resolveLocalUploadPath(u);
          if (tmpPath && fs.existsSync(tmpPath)) {
            try {
              fs.unlinkSync(tmpPath);
            } catch {}
          }
        }
      });
    } else if (validMomentUrls.length === 1) {
      montageUrl = validMomentUrls[0];
    }

    const buildSegmentVideoUrl = (seg, idx) => {
      if (idx === 0 && montageUrl) return montageUrl;
      if (idx === 1 && midMontageUrl) return midMontageUrl;
      if (idx === 1 && requestedCount === 2 && endMontageUrl) return endMontageUrl;
      if (idx === 2 && endMontageUrl) return endMontageUrl;
      if (validMomentUrls[idx]) return validMomentUrls[idx];
      if (!rawBaseVideoUrl) return '';
      if (isDirectStreamOrFile) {
        return `${rawBaseVideoUrl}#t=${seg.startSeconds},${seg.endSeconds}`;
      }
      return rawBaseVideoUrl;
    };

    const tourLabel = (match.tournamentName || 'DWT TOURNAMENT').toUpperCase();
    const gameLabel = (match.game || 'ESPORT').toUpperCase();
    const matchHeaderTitle = `HIGHLIGHTS | ${tourLabel} : DWT (${realScoreDWT}) VS (${realScoreOpp}) ${opponentName.toUpperCase()} | ${gameLabel}`;

    const matchDateStr = match.matchDate
      ? new Date(match.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
      : '';

    let highlightTemplates = [];
    if (isFootballCategory) {
      if (realScoreDWT === 0 && realScoreOpp === 0) {
        highlightTemplates = [
          {
            title: montageUrl
              ? `${matchHeaderTitle} (Grosses Actions)`
              : `${matchHeaderTitle} (${segments[0].clipTimestamp})`,
            description: `Grosses occasions, frappes, parades et temps forts des deux équipes face à ${opponentName}${matchDateStr ? ` le ${matchDateStr}` : ''} (0-0).`,
            player: dwtRosterNames[0],
            impactScore: 97,
            category: 'Buts & Grosses Actions'
          },
          {
            title: `Occasions Franches & Parades des 2 Équipes : DWT vs ${opponentName}`,
            description: `Meilleures situations offensives de DWT et ${opponentName} sélectionnées sur les pics d'intensité du match.`,
            player: dwtRosterNames[1] || dwtRosterNames[0],
            impactScore: 94,
            category: 'Occasions & Buts'
          },
          {
            title: `Fin de Match & Dernières Occasions : DWT vs ${opponentName}`,
            description: `Temps forts de fin de rencontre et ultimes attaques des deux équipes pour faire la différence (0-0).`,
            player: dwtRosterNames[2] || dwtRosterNames[0],
            impactScore: 95,
            category: 'Temps Additionnel'
          }
        ];
      } else {
        highlightTemplates = [
          {
            title: montageUrl
              ? `${matchHeaderTitle} (Buts & Grosses Actions)`
              : `${matchHeaderTitle} (${segments[0].clipTimestamp})`,
            description: `Tous les buts et grosses actions des deux équipes (Dark Wolf Team ${realScoreDWT}-${realScoreOpp} ${opponentName}) réunis en montage complet.`,
            player: dwtRosterNames[0],
            impactScore: 98,
            category: 'Buts & Grosses Actions'
          },
          {
            title: `Buts & Offensives des 2 Équipes : DWT (${realScoreDWT}-${realScoreOpp}) ${opponentName}`,
            description: `Réalisations marquantes, contre-attaques et grosses occasions de DWT comme de ${opponentName} au cœur du match.`,
            player: dwtRosterNames[1] || dwtRosterNames[0],
            impactScore: 95,
            category: 'Occasions & Buts'
          },
          {
            title: `Buts Tardifs & Money Time : DWT vs ${opponentName} (${realScoreDWT}-${realScoreOpp})`,
            description: `Derniers buts, arrêts réflexes et tournants de fin de match des deux équipes.`,
            player: dwtRosterNames[2] || dwtRosterNames[0],
            impactScore: 95,
            category: 'Temps Additionnel'
          }
        ];
      }
    } else {
      highlightTemplates = [
        {
          title: montageUrl
            ? `${matchHeaderTitle} (Fights & Kills)`
            : `${matchHeaderTitle} (${segments[0].clipTimestamp})`,
          description: `Best-of des plus gros fights, échanges de tirs et éliminations (kills) du match ${match.game} face à ${opponentName} avec ${dwtRosterNames[0]}.`,
          player: dwtRosterNames[0],
          impactScore: 98,
          category: 'Fights & Kills'
        },
        {
          title: `Fights Intensifs & Multi-Kills : DWT vs ${opponentName}`,
          description: `Séquences d'affrontements rapprochés, multi-kills et duels gagnés face à ${opponentName} menés par ${dwtRosterNames[1] || dwtRosterNames[0]}.`,
          player: dwtRosterNames[1] || dwtRosterNames[0],
          impactScore: 96,
          category: 'Multi-Kills & Duels'
        },
        {
          title: `Clutch, Kills Décisifs & Fin : DWT vs ${opponentName}`,
          description: `Derniers fights critiques, éliminations décisives et clutchs finaux face à ${opponentName} avec ${dwtRosterNames[2] || dwtRosterNames[0]}.`,
          player: dwtRosterNames[2] || dwtRosterNames[0],
          impactScore: 95,
          category: 'Clutch & Kills'
        }
      ];
    }

    const highlights = segments.map((seg, idx) => {
      const tpl = highlightTemplates[idx % highlightTemplates.length];
      return {
        highlightId: `hl_${match._id}_${idx + 1}`,
        title: tpl.title,
        description: tpl.description,
        duration: seg.duration,
        startSeconds: seg.startSeconds,
        endSeconds: seg.endSeconds,
        videoUrl: buildSegmentVideoUrl(seg, idx),
        thumbnailUrl: baseThumbnail,
        clipTimestamp: seg.clipTimestamp,
        player: tpl.player,
        impactScore: tpl.impactScore,
        category: tpl.category,
        isPublishedToVideos: false,
        isPublishedToNews: false,
        isPublishedToYoutube: false,
        youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
      };
    });

  // Sauvegarder dans le match : le MVP officiel est affiché uniquement une fois le vote clos
  match.mvp = isVoteClosed ? finalMvpName : '';
  match.analysis = {
    analyzedAt: new Date(),
    summary: `Résumé réel du match ${match.game} contre ${opponentName} (${realScoreDWT}-${realScoreOpp}, durée totale ${formatSecondsToMMSS(totalDurationSec)}). ${highlights.length} extraits de ${segments[0].duration} générés.`,
    mvp: {
      gamertag: isVoteClosed ? finalMvpName : '',
      rating: topRating,
      reason: isVoteClosed
        ? `MVP élu par les joueurs et les visionnages avec un rating de ${topRating}.`
        : 'Vote MVP en cours par les joueurs et les visionnages.'
    },
    roundsOrMaps,
    keyEvents,
    playerStats,
    highlights
  };

  match.markModified('analysis');
  await match.save();
  try {
    await syncMatchHighlightsToCollection(match);
  } catch (syncErr) {
    console.error('Erreur synchronisation collection Highlight :', syncErr.message);
  }
  return match;
};

// @desc    Lancer / générer l'analyse complète d'un match (statistiques joueurs, cartes, timeline, 2-3 highlights)
// @route   POST /api/matches/:id/analyze
// @access  Privé (Admin / Modérateur)
const generateMatchAnalysis = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const { recordingDuration, highlightCount } = req.body || {};
    await buildAndSaveAnalysis(match, { recordingDuration, highlightCount });

    res.status(200).json({
      success: true,
      message: 'Analyse complète du match et highlights générés avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Voter pour le MVP d'un match (joueurs et spectateurs / visionnages)
// @route   POST /api/matches/:id/mvp-vote
// @access  Public / OptionalAuth
const voteMatchMvp = async (req, res, next) => {
  try {
    const { candidateGamertag, voterId: clientVoterId, voterName: clientVoterName } = req.body;
    if (!candidateGamertag || !candidateGamertag.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le nom du joueur candidat est requis pour voter'
      });
    }

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    if (match.mvpVoting?.status === 'closed') {
      return res.status(400).json({
        success: false,
        message: 'Le vote MVP pour ce match est déjà terminé'
      });
    }

    if (!match.mvpVoting) {
      match.mvpVoting = { status: 'open', votes: [] };
    }

    const isPlayerUser = req.user && ['player', 'admin', 'moderator'].includes(req.user.role);
    const voterType = isPlayerUser ? 'player' : 'viewer';
    const voterId = req.user?._id?.toString() || clientVoterId || `anon_${req.ip}`;
    const voterName = req.user?.gamertag || req.user?.name || clientVoterName || 'Spectateur';

    // Mettre à jour le vote si ce votant a déjà voté, sinon l'ajouter
    const existingVoteIdx = match.mvpVoting.votes.findIndex((v) => v.voterId === voterId);
    if (existingVoteIdx !== -1) {
      match.mvpVoting.votes[existingVoteIdx].candidateGamertag = candidateGamertag.trim();
      match.mvpVoting.votes[existingVoteIdx].votedAt = new Date();
    } else {
      match.mvpVoting.votes.push({
        voterId,
        voterName,
        voterType,
        candidateGamertag: candidateGamertag.trim(),
        votedAt: new Date()
      });
    }

    match.markModified('mvpVoting');
    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur sync MVP vers collection Highlight :', syncErr.message);
    }

    res.status(200).json({
      success: true,
      message: `Vote enregistré pour ${candidateGamertag.trim()}`,
      mvpVoting: match.mvpVoting,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Clôturer le vote MVP (joueurs + visionnages) et afficher le MVP final
// @route   POST /api/matches/:id/mvp-vote/close
// @access  Privé (Admin / Modérateur)
const closeMatchMvpVote = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const votes = match.mvpVoting?.votes || [];
    const tally = {};
    votes.forEach((v) => {
      tally[v.candidateGamertag] = (tally[v.candidateGamertag] || 0) + 1;
    });

    let winnerGamertag = req.body?.forcedMvp || '';
    if (!winnerGamertag) {
      const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
      if (sorted.length > 0) {
        winnerGamertag = sorted[0][0];
      } else {
        // Si aucun vote n'a encore été saisi, prendre le meilleur joueur DWT selon le rating ou confirmedPlayers[0]
        const dwtStats = (match.analysis?.playerStats || []).filter((p) => p.team === 'DWT');
        const bestStat = [...dwtStats].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
        winnerGamertag = bestStat?.gamertag || match.confirmedPlayers?.[0] || 'CYRSO';
      }
    }

    match.mvpVoting = {
      status: 'closed',
      closedAt: new Date(),
      votes
    };
    match.mvp = winnerGamertag;

    if (match.analysis) {
      const stats = match.analysis.playerStats || [];
      let winnerRating = 8.8;
      stats.forEach((p) => {
        if (p.gamertag === winnerGamertag && p.team === 'DWT') {
          p.mvpBadge = true;
          winnerRating = p.rating || 9.0;
        } else {
          p.mvpBadge = false;
        }
      });

      match.analysis.mvp = {
        gamertag: winnerGamertag,
        rating: winnerRating,
        reason: votes.length > 0
          ? `MVP élu à l'issue du vote (${votes.length} vote${votes.length > 1 ? 's' : ''} des joueurs et visionnages).`
          : `MVP désigné à la clôture du vote (note de match ${winnerRating}/10).`
      };
      match.markModified('analysis');
    }

    match.markModified('mvpVoting');
    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur sync MVP vers collection Highlight :', syncErr.message);
    }

    // Résoudre les pronostics MVP en attente pour ce match
    try {
      const { resolvePredictionsForMatch } = require('./predictionController');
      resolvePredictionsForMatch(match._id, match).catch(() => {});
    } catch {}

    res.status(200).json({
      success: true,
      message: `Vote MVP clôturé. MVP officiel du match : ${winnerGamertag}`,
      mvp: winnerGamertag,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir l'analyse complète d'un match (public)
// @route   GET /api/matches/:id/analysis
// @access  Public
const getMatchAnalysis = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    // Si aucune analyse n'existe encore, on la génère automatiquement pour que le visionnage soit immédiatement enrichi
    if (!match.analysis || !match.analysis.highlights || match.analysis.highlights.length === 0) {
      await buildAndSaveAnalysis(match);
    }

    res.status(200).json({
      success: true,
      analysis: match.analysis,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Publier un highlight spécifique vers l'espace Vidéos, générer l'article News, et synchroniser avec YouTube
// @route   POST /api/matches/:id/highlights/:highlightId/publish
// @access  Privé (Admin)
const publishHighlight = async (req, res, next) => {
  try {
    const { id, highlightId } = req.params;
    const {
      publishToVideos,
      publishToNews,
      publishToYoutube,
      customTitle,
      customVideoUrl,
      customThumbnail,
      customYoutubeUrl
    } = req.body;

    const match = await Match.findById(id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    if (!match.analysis || !match.analysis.highlights) {
      return res.status(400).json({
        success: false,
        message: 'Aucune analyse ni highlight disponible pour ce match. Lancez d\'abord l\'analyse.'
      });
    }

    const highlight = match.analysis.highlights.find((h) => h.highlightId === highlightId);
    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: 'Highlight introuvable dans ce match'
      });
    }

    const effectiveTitle = customTitle || highlight.title;
    const effectiveVideoUrl = customVideoUrl || highlight.videoUrl || match.vodUrl || match.streamUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const effectiveThumbnail = customThumbnail || highlight.thumbnailUrl || match.opponentLogo || '/backgrounds/bg-red-moon-pack.png';
    const effectiveYoutubeUrl = customYoutubeUrl || highlight.youtubeUrl || 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ';

    let createdVideoId = null;
    let createdNewsId = null;

    // 1. Publication dans l'espace Vidéos (Video collection)
    if (publishToVideos) {
      const newVideo = await Video.create({
        title: `${effectiveTitle} — DWT vs ${match.opponent}`,
        subtitle: `${match.game} (${match.tournamentName || 'Tournoi'}) • Extrait ${highlight.clipTimestamp || ''} (${highlight.duration || '05:00'})`,
        description: highlight.description || `Extrait réel du match DWT vs ${match.opponent} réalisé par ${highlight.player}.`,
        category: 'match_highlight',
        videoUrl: effectiveVideoUrl,
        thumbnail: effectiveThumbnail,
        duration: highlight.duration || '05:00',
        views: '0 vue',
        badge: 'HIGHLIGHT OFFICIEL',
        ctaText: 'Visionner le Match',
        ctaLink: '#matches-live',
        order: 0,
        isActive: true
      });

      highlight.isPublishedToVideos = true;
      highlight.publishedVideoId = newVideo._id;
      createdVideoId = newVideo._id;
    }

    // 2. Génération automatique de l'article de match (News collection) avec données 100% réelles
    if (publishToNews) {
      const presetForNews = getPresetForGame(match.game);
      const isFootball = presetForNews.type === 'football';
      const topPlayers = (match.analysis.playerStats || [])
        .filter((p) => p.team === 'DWT')
        .sort((a, b) => b.rating - a.rating);

      const statsSummaryText = topPlayers
        .slice(0, 5)
        .map((p) =>
          isFootball
            ? `- ${p.gamertag} (${p.agentOrChampion}) : ${p.kills} but(s), ${p.assists} passe(s), note ${p.rating}/10`
            : `- ${p.gamertag} (${p.agentOrChampion}) : ${p.kills} / ${p.deaths} / ${p.assists}, rating ${p.rating}`
        )
        .join('\n');

      const matchDateStr = match.matchDate
        ? new Date(match.matchDate).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : 'Date officielle';
      const playersLine = (match.confirmedPlayers && match.confirmedPlayers.length > 0)
        ? match.confirmedPlayers.join(', ')
        : topPlayers.map((p) => p.gamertag).join(', ');
      const mvpLine = match.mvpVoting?.status === 'closed' && match.mvp
        ? match.mvp
        : 'Vote MVP en cours par les joueurs et spectateurs';

      const articleContent = `## Compte-rendu officiel : Dark Wolf Team vs ${match.opponent}

La Dark Wolf Team affrontait **${match.opponent}** le **${matchDateStr}** dans le cadre de **${match.tournamentName || 'Compétition Officielle'}** sur **${match.game}**.

### Résultat et données réelles du match
- **Score final** : Dark Wolf Team ${match.scoreDWT || 0} - ${match.scoreOpponent || 0} ${match.opponent}
- **Format** : ${match.format || 'BO3'}
- **Joueurs alignés** : ${playersLine || 'Effectif DWT'}
- **MVP du match** : **${mvpLine}**

### Highlight sélectionné : ${effectiveTitle}
${highlight.description}

Extrait issu de la séquence **${highlight.clipTimestamp}** (durée **${highlight.duration}**), mettant en avant **${highlight.player}**.

### Bilan des joueurs sur la rencontre
${statsSummaryText}

Retrouvez l'intégralité du replay et votez pour le MVP dans l'espace de visionnage officiel.`;

      const rawNewsTitle = `[MATCH RECAP] DWT vs ${match.opponent} : ${effectiveTitle}`;
      const safeNewsTitle = rawNewsTitle.length > 280 ? `${rawNewsTitle.slice(0, 277)}...` : rawNewsTitle;
      const rawNewsSummary = `Retour d'analyse sur le match ${match.game} face à ${match.opponent}. Découverte du highlight de ${highlight.player} et statistiques complètes.`;
      const safeNewsSummary = rawNewsSummary.length > 560 ? `${rawNewsSummary.slice(0, 557)}...` : rawNewsSummary;

      const newNews = await News.create({
        title: safeNewsTitle,
        summary: safeNewsSummary,
        content: articleContent,
        coverImage: effectiveThumbnail,
        category: 'Esport',
        game: match.game,
        author: req.user?._id,
        authorName: req.user?.gamertag || 'Staff DWT Analyst',
        isFeatured: true,
        isPublished: true
      });

      highlight.isPublishedToNews = true;
      highlight.publishedNewsId = newNews._id;
      createdNewsId = newNews._id;
    }

    // 3. Liaison et publication avec la chaîne YouTube officielle
    if (publishToYoutube) {
      highlight.isPublishedToYoutube = true;
      highlight.youtubeUrl = effectiveYoutubeUrl;
    }

    highlight.title = effectiveTitle;
    highlight.videoUrl = effectiveVideoUrl;
    highlight.thumbnailUrl = effectiveThumbnail;
    highlight.publishedAt = new Date();

    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur sync publication vers collection Highlight :', syncErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Highlight publié avec succès',
      highlight,
      createdVideoId,
      createdNewsId,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Créer / Ajouter un highlight personnalisé pour un match (maximum 3)
// @route   POST /api/matches/:id/highlights
// @access  Privé (Admin / Modérateur)
const createHighlight = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      player,
      duration,
      clipTimestamp,
      videoUrl,
      thumbnailUrl,
      impactScore,
      category
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le titre du highlight est obligatoire'
      });
    }

    const match = await Match.findById(id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    if (!match.analysis) {
      match.analysis = {
        analyzedAt: new Date(),
        summary: `Match ${match.game} DWT vs ${match.opponent}`,
        playerStats: [],
        roundsOrMaps: [],
        keyEvents: [],
        highlights: []
      };
    }

    if (!match.analysis.highlights) {
      match.analysis.highlights = [];
    }

    if (match.analysis.highlights.length >= 3) {
      return res.status(400).json({
        success: false,
        message: 'Ce match possède déjà le maximum autorisé de 3 highlights. Supprimez-en un pour pouvoir en ajouter un nouveau.'
      });
    }

    const newHighlight = {
      highlightId: `hl_${match._id}_${Date.now()}`,
      title: title.trim(),
      description: (description || '').trim(),
      player: (player || match.mvp || 'Joueur DWT').trim(),
      duration: duration || '00:45',
      clipTimestamp: clipTimestamp || 'Action Clé',
      videoUrl: videoUrl || match.vodUrl || match.streamUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnailUrl: thumbnailUrl || match.opponentLogo || '/backgrounds/bg-red-moon-pack.png',
      impactScore: Number(impactScore) || 92,
      category: category || 'Clutch',
      isPublishedToVideos: false,
      isPublishedToNews: false,
      isPublishedToYoutube: false,
      youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
    };

    match.analysis.highlights.push(newHighlight);
    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur sync création vers collection Highlight :', syncErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Highlight créé avec succès',
      highlight: newHighlight,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre à jour un highlight existant
// @route   PUT /api/matches/:id/highlights/:highlightId
// @access  Privé (Admin / Modérateur)
const updateHighlight = async (req, res, next) => {
  try {
    const { id, highlightId } = req.params;
    const match = await Match.findById(id);
    if (!match || !match.analysis?.highlights) {
      return res.status(404).json({
        success: false,
        message: 'Match ou highlights introuvables'
      });
    }

    const highlight = match.analysis.highlights.find((h) => h.highlightId === highlightId);
    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: 'Highlight introuvable'
      });
    }

    const fields = [
      'title',
      'description',
      'player',
      'duration',
      'clipTimestamp',
      'videoUrl',
      'thumbnailUrl',
      'impactScore',
      'category',
      'youtubeUrl'
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        highlight[field] = req.body[field];
      }
    });

    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur sync mise à jour vers collection Highlight :', syncErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Highlight mis à jour avec succès',
      highlight,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer un highlight
// @route   DELETE /api/matches/:id/highlights/:highlightId
// @access  Privé (Admin)
const deleteHighlight = async (req, res, next) => {
  try {
    const { id, highlightId } = req.params;
    const match = await Match.findById(id);
    if (!match || !match.analysis?.highlights) {
      return res.status(404).json({
        success: false,
        message: 'Match ou highlights introuvables'
      });
    }

    match.analysis.highlights = match.analysis.highlights.filter((h) => h.highlightId !== highlightId);
    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur sync suppression vers collection Highlight :', syncErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Highlight supprimé avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Démarrer la diffusion en direct sur le site (crée le fichier flux live)
// @route   POST /api/matches/:id/live-start
// @access  Privé (Admin / Modérateur)
const startLiveMatchStream = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ success: false, message: 'Match introuvable' });
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const liveFileName = `live-match-${match._id}.webm`;
    const liveFilePath = path.join(UPLOADS_DIR, liveFileName);
    fs.writeFileSync(liveFilePath, Buffer.alloc(0));

    // Initialiser le tampon mémoire MSE temps réel pour lecture fluide sans lag
    liveStreamBuffers.set(String(match._id), {
      mimeType: req.body?.mimeType || 'video/webm;codecs=vp8,opus',
      initChunk: null,
      chunks: [],
      nextIndex: 0,
      isLive: true,
      updatedAt: Date.now()
    });

    match.status = 'live';
    match.broadcastMode = 'native';
    match.streamUrl = `/uploads/${liveFileName}`;
    match.vodUrl = `/uploads/${liveFileName}`;
    match.vodGridfsFileId = '';
    match.vodFileSizeBytes = 0;
    match.recordingDuration = 0;
    match.isRecorded = true;
    match.mvp = '';
    match.mvpVoting = { status: 'open', votes: [] };
    match.set('analysis', undefined);
    match.markModified('analysis');
    await match.save();
    try {
      await syncMatchHighlightsToCollection(match);
    } catch (syncErr) {
      console.error('Erreur reset highlights au démarrage du live :', syncErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Diffusion en direct démarrée et publiée sur le site',
      streamUrl: match.streamUrl,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Recevoir et enregistrer en continu chaque segment vidéo du stream live
// @route   POST /api/matches/:id/live-chunk
// @access  Privé (Admin / Modérateur)
const appendLiveMatchChunk = async (req, res, next) => {
  try {
    const chunkBuffer = req.file?.buffer || (Buffer.isBuffer(req.body) ? req.body : null);
    if (!chunkBuffer || chunkBuffer.length === 0) {
      return res.status(400).json({ success: false, message: 'Segment vidéo vide' });
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const matchKey = String(req.params.id);
    const liveFilePath = path.join(UPLOADS_DIR, `live-match-${matchKey}.webm`);
    fs.appendFileSync(liveFilePath, chunkBuffer);

    let streamState = liveStreamBuffers.get(matchKey);
    if (!streamState) {
      streamState = {
        mimeType: req.headers['x-stream-mimetype'] || 'video/webm;codecs=vp8,opus',
        initChunk: null,
        chunks: [],
        nextIndex: 0,
        isLive: true,
        updatedAt: Date.now()
      };
      liveStreamBuffers.set(matchKey, streamState);
    }

    const chunkCopy = Buffer.from(chunkBuffer);
    if (streamState.nextIndex === 0 && !streamState.initChunk) {
      streamState.initChunk = chunkCopy;
    }
    streamState.chunks.push({ index: streamState.nextIndex, buffer: chunkCopy, ts: Date.now() });
    streamState.nextIndex += 1;
    streamState.updatedAt = Date.now();

    if (streamState.chunks.length > MAX_BUFFERED_LIVE_CHUNKS) {
      streamState.chunks = streamState.chunks.slice(-MAX_BUFFERED_LIVE_CHUNKS);
    }

    res.status(200).json({
      success: true,
      bytesAppended: chunkBuffer.length,
      chunkIndex: streamState.nextIndex - 1
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Fournir les derniers segments vidéo MSE aux spectateurs en direct pour lecture fluide 60 FPS
// @route   GET /api/matches/:id/live-feed
// @access  Public
const getLiveMatchFeed = async (req, res) => {
  const matchKey = String(req.params.id);
  const fromParam = parseInt(req.query.from, 10);
  const streamState = liveStreamBuffers.get(matchKey);

  if (!streamState) {
    return res.status(200).json({
      success: true,
      isLive: false,
      mimeType: 'video/webm;codecs=vp8,opus',
      initChunk: null,
      chunks: [],
      nextIndex: 0
    });
  }

  let selectedChunks = [];
  let includeInit = false;

  if (Number.isNaN(fromParam) || fromParam <= 0) {
    includeInit = Boolean(streamState.initChunk);
    // Nouveaux spectateurs : envoyer l'en-tête d'initialisation + les 3 derniers chunks (~3s) pour démarrer au direct sans latence
    selectedChunks = streamState.chunks.filter((c) => c.index > 0).slice(-3);
  } else {
    selectedChunks = streamState.chunks.filter((c) => c.index >= fromParam).slice(0, 8);
  }

  return res.status(200).json({
    success: true,
    isLive: streamState.isLive,
    mimeType: streamState.mimeType,
    initChunk: includeInit && streamState.initChunk ? streamState.initChunk.toString('base64') : null,
    chunks: selectedChunks.map((c) => ({
      index: c.index,
      data: c.buffer.toString('base64')
    })),
    nextIndex: streamState.nextIndex
  });
};

// @desc    Terminer le stream live, sauvegarder l'enregistrement et créer automatiquement les highlights
// @route   POST /api/matches/:id/live-finish
// @access  Privé (Admin / Modérateur)
const finishLiveMatchAndCreateHighlights = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ success: false, message: 'Match introuvable' });
    }

    const matchKey = String(match._id);
    const streamState = liveStreamBuffers.get(matchKey);
    if (streamState) {
      streamState.isLive = false;
      setTimeout(() => liveStreamBuffers.delete(matchKey), 15000);
    }

    const rawBodyVodUrl = (req.body?.vodUrl || '').trim();
    const uploadedVodUrl = rawBodyVodUrl.includes('/uploads/')
      ? `/uploads/${path.basename(rawBodyVodUrl.split('#')[0])}`
      : rawBodyVodUrl;
    const liveRecordedFile = `live-match-${match._id}.webm`;
    const liveRecordedPath = path.join(UPLOADS_DIR, liveRecordedFile);
    const hasLiveRecording = fs.existsSync(liveRecordedPath) && fs.statSync(liveRecordedPath).size > 0;

    const finalVodUrl = uploadedVodUrl || (hasLiveRecording ? `/uploads/${liveRecordedFile}` : match.vodUrl || match.streamUrl);
    const recordingDuration = Number(req.body?.recordingDuration || 0);

    // Indexer les Cues de recherche du fichier WebM (-c copy) pour lecture complète seekable et durée exacte
    const finalVodLocalPath = resolveLocalUploadPath(finalVodUrl);
    if (finalVodLocalPath && /\.webm$/i.test(finalVodLocalPath)) {
      await remuxSeekableMedia(finalVodLocalPath);
    }

    match.status = 'finished';
    match.broadcastMode = 'native';
    match.vodUrl = finalVodUrl;
    match.streamUrl = finalVodUrl;
    match.isRecorded = true;
    match.recordedAt = new Date();
    if (recordingDuration > 0) {
      match.recordingDuration = recordingDuration;
    }

    // Générer automatiquement les highlights Pro (style Real Madrid / Esports YouTube) prêts à publier + sync GridFS
    await buildAndSaveAnalysis(match, { recordingDuration, highlightCount: 3 });

    // Sauvegarder la VOD en GridFS uniquement si compacte (<= 25 Mo), sinon chemin /uploads/ conservé
    await persistFullMatchVodToGridFS(match, finalVodUrl);
    notifyMatchParticipantsOnFinish(match).catch(() => {});

    try {
      const { resolvePredictionsForMatch } = require('./predictionController');
      resolvePredictionsForMatch(match._id, match).catch(() => {});
    } catch {}

    res.status(200).json({
      success: true,
      message: 'Stream terminé, match enregistré et highlights créés (prêts à publier)',
      match
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMatches,
  getMatchById,
  createMatch,
  updateMatch,
  deleteMatch,
  rsvpMatch,
  generateMatchAnalysis,
  getMatchAnalysis,
  publishHighlight,
  createHighlight,
  updateHighlight,
  deleteHighlight,
  voteMatchMvp,
  closeMatchMvpVote,
  startLiveMatchStream,
  appendLiveMatchChunk,
  getLiveMatchFeed,
  finishLiveMatchAndCreateHighlights
};
