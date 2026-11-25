const express = require('express');
const router = express.Router();
const {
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
  deleteHighlight
} = require('../controllers/matchController');
const { protect, authorize } = require('../middlewares/auth');

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/analysis', getMatchAnalysis);

// RSVP pour les joueurs
router.post('/:id/rsvp', protect, rsvpMatch);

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
