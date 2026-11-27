const express = require('express');
const router = express.Router();
const {
  getHighlights,
  getHighlightById,
  streamHighlightMedia,
  syncAllHighlights
} = require('../controllers/highlightController');
const { protect, authorize } = require('../middlewares/auth');

router.get('/', getHighlights);
router.get('/media/:fileId', streamHighlightMedia);
router.post('/sync-all', protect, authorize('admin', 'moderator'), syncAllHighlights);
router.get('/:id', getHighlightById);

module.exports = router;
