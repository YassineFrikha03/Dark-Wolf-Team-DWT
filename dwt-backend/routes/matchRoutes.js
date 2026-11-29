const express = require('express');
const multer = require('multer');
const router = express.Router();
const chunkUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
const {
  getMatches,
  getMatchById,
  createMatch,
  updateMatch,
  deleteMatch,
  rsvpMatch,
  updateMatchInvitations,
  validateMatchLineup,
  cancelMatch,
  generateMatchAnalysis,
  getMatchAnalysis,
  publishHighlight,
  createHighlight,
  updateHighlight,
  deleteHighlight,
  voteMatchMvp,
  registerLiveMatchWatch,
  closeMatchMvpVote,
  startLiveMatchStream,
  appendLiveMatchChunk,
  getLiveMatchFeed,
  finishLiveMatchAndCreateHighlights
} = require('../controllers/matchController');
const { protect, authorize, optionalAuth } = require('../middlewares/auth');

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/analysis', getMatchAnalysis);
router.get('/:id/live-feed', getLiveMatchFeed);

// Diffusion live directe et enregistrement temps réel sans application externe
router.post('/:id/live-start', protect, authorize('admin', 'moderator'), startLiveMatchStream);
router.post('/:id/live-chunk', protect, authorize('admin', 'moderator'), chunkUpload.single('chunk'), appendLiveMatchChunk);
router.post('/:id/live-finish', protect, authorize('admin', 'moderator'), finishLiveMatchAndCreateHighlights);

// Enregistrement du visionnage live et vote MVP (strictement réservé aux membres regardant le live ou aux joueurs du match, auto-vote interdit)
router.post('/:id/live-watch', protect, registerLiveMatchWatch);
router.post('/:id/mvp-vote', protect, voteMatchMvp);
router.post('/:id/mvp-vote/close', protect, authorize('admin', 'moderator'), closeMatchMvpVote);

// RSVP pour les joueurs (acceptation / refus d'invitation)
router.post('/:id/rsvp', protect, rsvpMatch);

// Invitations, remplacement des joueurs, validation finale et annulation de match (Admin / Staff)
router.put('/:id/invitations', protect, authorize('admin', 'moderator'), updateMatchInvitations);
router.post('/:id/validate-lineup', protect, authorize('admin', 'moderator'), validateMatchLineup);
router.post('/:id/cancel', protect, authorize('admin', 'moderator'), cancelMatch);

// Analyse de match et publication des highlights
router.post('/:id/analyze', protect, authorize('admin', 'moderator'), generateMatchAnalysis);
router.post('/:id/highlights/:highlightId/publish', protect, authorize('admin', 'moderator'), publishHighlight);

// Création, modification et suppression de highlights (2 à 3 max)
router.post('/:id/highlights', protect, authorize('admin', 'moderator'), createHighlight);
router.put('/:id/highlights/:highlightId', protect, authorize('admin', 'moderator'), updateHighlight);
router.delete('/:id/highlights/:highlightId', protect, authorize('admin'), deleteHighlight);

// Gestion des matchs par les admins / staff
router.post('/', protect, authorize('admin', 'moderator'), createMatch);
router.put('/:id', protect, authorize('admin', 'moderator'), updateMatch);
router.delete('/:id', protect, authorize('admin'), deleteMatch);

module.exports = router;
