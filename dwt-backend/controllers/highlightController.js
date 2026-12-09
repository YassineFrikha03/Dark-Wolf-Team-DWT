const path = require('path');
const fs = require('fs');
const Highlight = require('../models/Highlight');
const Match = require('../models/Match');
const { resolveLocalUploadPath } = require('../utils/videoHighlights');
const { saveFileToGridFS, deleteGridFSFile, streamGridFSFile } = require('../utils/gridfsStorage');
const { generateAndSyncPlayerPerformancesForMatch } = require('../utils/playerPerformanceEngine');

const MAX_GRIDFS_FILE_BYTES = 45 * 1024 * 1024; // 45 Mo max par highlight en GridFS (protège le quota Atlas)

/**
 * Synchronise tous les highlights d'un match vers la collection MongoDB Highlight
 * et stocke les nouveaux extraits compacts (.mp4) dans GridFS en supprimant les anciens clips remplacés.
 */
const syncMatchHighlightsToCollection = async (match) => {
  if (!match || !match._id) return [];

  const embeddedHighlights = Array.isArray(match.analysis?.highlights) ? match.analysis.highlights : [];
  const currentIds = embeddedHighlights.map((h) => h.highlightId).filter(Boolean);

  // Nettoyer les highlights supprimés de la collection Highlight et leurs anciens médias GridFS
  const orphaned = await Highlight.find({
    match: match._id,
    highlightId: { $nin: currentIds }
  });

  for (const orphan of orphaned) {
    if (orphan.gridfsFileId) {
      await deleteGridFSFile(orphan.gridfsFileId);
    }
  }
  await Highlight.deleteMany({
    match: match._id,
    highlightId: { $nin: currentIds }
  });

  if (embeddedHighlights.length === 0) {
    return [];
  }

  const syncedDocs = [];
  let matchEmbeddedChanged = false;

  for (const hl of embeddedHighlights) {
    const existingDoc = await Highlight.findOne({ highlightId: hl.highlightId });
    const rawUrl = (hl.videoUrl || '').trim();
    const hashIdx = rawUrl.indexOf('#');
    const urlFragment = hashIdx !== -1 ? rawUrl.slice(hashIdx) : '';
    const baseUrl = hashIdx !== -1 ? rawUrl.slice(0, hashIdx) : rawUrl;

    let finalVideoUrl = hl.videoUrl || '';
    let sourceUploadUrl = hl.sourceUploadUrl || '';
    let gridfsFileId = hl.gridfsFileId || '';
    let storageType = hl.storageType || 'external';
    let mimeType = existingDoc?.mimeType || '';
    let fileSizeBytes = existingDoc?.fileSizeBytes || 0;

    if (baseUrl.includes('/uploads/')) {
      sourceUploadUrl = baseUrl;
      const localPath = resolveLocalUploadPath(baseUrl);

      if (localPath && fs.existsSync(localPath)) {
        const stat = fs.statSync(localPath);
        fileSizeBytes = stat.size;
        storageType = 'local_upload';

        // Vérifier si ce nouveau fichier local est déjà en GridFS ; sinon supprimer l'ancien GridFS et uploader le nouveau
        const isSameFileAlreadyInGridFS =
          Boolean(existingDoc?.gridfsFileId) && existingDoc?.sourceUploadUrl === baseUrl;

        if (isSameFileAlreadyInGridFS) {
          gridfsFileId = existingDoc.gridfsFileId;
          storageType = 'gridfs';
          const ext = path.extname(localPath) || '.mp4';
          finalVideoUrl = `/api/highlights/media/${gridfsFileId}${ext}${urlFragment}`;
        } else {
          if (existingDoc?.gridfsFileId) {
            await deleteGridFSFile(existingDoc.gridfsFileId);
            gridfsFileId = '';
          }

          if (stat.size > 0 && stat.size <= MAX_GRIDFS_FILE_BYTES) {
            try {
              const stored = await saveFileToGridFS(localPath, path.basename(localPath), {
                matchId: String(match._id),
                highlightId: hl.highlightId,
                game: match.game,
                opponent: match.opponent
              });
              if (stored?.fileId) {
                gridfsFileId = stored.fileId;
                mimeType = stored.mimeType;
                fileSizeBytes = stored.size;
                storageType = 'gridfs';
                finalVideoUrl = `/api/highlights/media/${stored.fileId}${stored.ext}${urlFragment}`;
              }
            } catch (err) {
              console.error('Erreur stockage GridFS highlight :', err.message);
            }
          }
        }
      }
    } else if (baseUrl.includes('/api/highlights/media/')) {
      storageType = 'gridfs';
      if (!gridfsFileId) {
        gridfsFileId = baseUrl.split('/api/highlights/media/')[1]?.split('.')[0] || '';
      }
      sourceUploadUrl = existingDoc?.sourceUploadUrl || sourceUploadUrl;
    } else if (baseUrl) {
      if (existingDoc?.gridfsFileId) {
        await deleteGridFSFile(existingDoc.gridfsFileId);
      }
      gridfsFileId = '';
      storageType = 'external';
    }

    if (
      hl.videoUrl !== finalVideoUrl ||
      hl.gridfsFileId !== gridfsFileId ||
      hl.storageType !== storageType ||
      hl.sourceUploadUrl !== sourceUploadUrl
    ) {
      hl.videoUrl = finalVideoUrl;
      hl.gridfsFileId = gridfsFileId;
      hl.storageType = storageType;
      hl.sourceUploadUrl = sourceUploadUrl;
      hl.fileSizeBytes = fileSizeBytes;
      matchEmbeddedChanged = true;
    }

    const payload = {
      highlightId: hl.highlightId,
      match: match._id,
      tournamentName: match.tournamentName || 'Tournoi Officiel DWT',
      game: match.game,
      matchMode: match.matchMode || 'versus',
      hasOpponent: match.hasOpponent !== false && Boolean(String(match.opponent || '').trim()),
      opponent: match.opponent || '',
      opponentLogo: match.opponentLogo || '',
      matchDate: match.matchDate,
      format: match.format || 'BO3',
      scoreEnabled: Boolean(match.scoreEnabled && typeof match.scoreDWT === 'number'),
      scoreDWT: typeof match.scoreDWT === 'number' ? match.scoreDWT : null,
      scoreOpponent: typeof match.scoreOpponent === 'number' ? match.scoreOpponent : null,
      placement: match.placement || '',
      broadcastMode: match.broadcastMode || 'native',
      confirmedPlayers: Array.isArray(match.confirmedPlayers) ? match.confirmedPlayers : [],
      mvp: match.mvpVoting?.status === 'closed' ? (match.mvp || '') : '',
      mvpVoting: {
        status: match.mvpVoting?.status || 'open',
        closedAt: match.mvpVoting?.closedAt || null,
        votesCount: Array.isArray(match.mvpVoting?.votes) ? match.mvpVoting.votes.length : 0
      },
      title: hl.title,
      description: hl.description || '',
      duration: hl.duration || '05:00',
      totalMatchDurationSeconds: Number(match.recordingDuration || 0),
      startSeconds: Number(hl.startSeconds || 0),
      endSeconds: Number(hl.endSeconds || 300),
      clipTimestamp: hl.clipTimestamp || '',
      player: hl.player || '',
      impactScore: Number(hl.impactScore || 90),
      category: hl.category || 'Action Clé',
      videoUrl: finalVideoUrl,
      sourceUploadUrl,
      gridfsFileId,
      storageType,
      mimeType,
      fileSizeBytes,
      thumbnailUrl: hl.thumbnailUrl || match.opponentLogo || '',
      isPublishedToVideos: Boolean(hl.isPublishedToVideos),
      publishedVideoId: hl.publishedVideoId || null,
      isPublishedToNews: Boolean(hl.isPublishedToNews),
      publishedNewsId: hl.publishedNewsId || null,
      isPublishedToYoutube: Boolean(hl.isPublishedToYoutube),
      youtubeUrl: hl.youtubeUrl || '',
      publishedAt: hl.publishedAt || null
    };

    const upserted = await Highlight.findOneAndUpdate(
      { highlightId: hl.highlightId },
      { $set: payload },
      { upsert: true, returnDocument: 'after' }
    );
    syncedDocs.push(upserted);
  }

  if (matchEmbeddedChanged) {
    match.markModified('analysis');
    await match.save();
  }

  return syncedDocs;
};

// @desc    Lister tous les highlights enregistrés en tant que data dans la collection Highlight
// @route   GET /api/highlights
// @access  Public
const getHighlights = async (req, res, next) => {
  try {
    const { matchId, game, publishedToVideos, publishedToNews, storageType, limit } = req.query;
    const query = {};
    if (matchId) query.match = matchId;
    if (game) query.game = { $regex: new RegExp(game, 'i') };
    if (publishedToVideos === 'true') query.isPublishedToVideos = true;
    if (publishedToNews === 'true') query.isPublishedToNews = true;
    if (storageType) query.storageType = storageType;

    const cursor = Highlight.find(query).sort({ createdAt: -1 });
    if (limit) {
      cursor.limit(parseInt(limit, 10));
    }

    const highlights = await cursor;
    res.status(200).json({
      success: true,
      count: highlights.length,
      highlights
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir un highlight par ID ou highlightId
// @route   GET /api/highlights/:id
// @access  Public
const getHighlightById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const highlight =
      (await Highlight.findOne({ highlightId: id })) ||
      (await Highlight.findById(id).catch(() => null));

    if (!highlight) {
      return res.status(404).json({ success: false, message: 'Highlight introuvable' });
    }

    res.status(200).json({
      success: true,
      highlight
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Lire la vidéo d'un highlight depuis MongoDB GridFS (streaming HTTP Range)
// @route   GET /api/highlights/media/:fileId
// @access  Public
const streamHighlightMedia = async (req, res) => {
  return streamGridFSFile(req, res, req.params.fileId);
};

// @desc    Synchroniser les highlights de tous les matchs existants vers la collection Highlight + GridFS
// @route   POST /api/highlights/sync-all
// @access  Privé (Admin)
const syncAllHighlights = async (req, res, next) => {
  try {
    const matches = await Match.find({ 'analysis.highlights.0': { $exists: true } });
    let totalSynced = 0;

    for (const match of matches) {
      const docs = await syncMatchHighlightsToCollection(match);
      totalSynced += docs.length;
      await generateAndSyncPlayerPerformancesForMatch(match).catch((err) => {
        console.error('Erreur sync highlights prives joueurs :', err.message);
      });
    }

    const highlights = await Highlight.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      message: `${totalSynced} highlights synchronisés dans la collection MongoDB et GridFS`,
      count: highlights.length,
      highlights
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  syncMatchHighlightsToCollection,
  getHighlights,
  getHighlightById,
  streamHighlightMedia,
  syncAllHighlights
};
