const express = require('express');
const router = express.Router();
const {
  getMyPerformances,
  getMyPerformanceById,
  getMatchPlayerPerformancesAdmin,
  regenerateMatchPlayerPerformances
} = require('../controllers/playerPerformanceController');
const { protect, authorize } = require('../middlewares/auth');

router.use(protect);

router.get('/my', getMyPerformances);
router.get('/my/:id', getMyPerformanceById);

router.get('/match/:matchId', authorize('admin', 'moderator'), getMatchPlayerPerformancesAdmin);
router.post('/match/:matchId/generate', authorize('admin', 'moderator'), regenerateMatchPlayerPerformances);

module.exports = router;
