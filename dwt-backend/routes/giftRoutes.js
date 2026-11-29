const express = require('express');
const router = express.Router();
const {
  getGiftRankings,
  getGifts,
  createGiftPlan,
  updateGiftPlan,
  publishGiftPlan,
  claimGiftReward,
  deleteGiftPlan
} = require('../controllers/giftController');
const { protect, authorize } = require('../middlewares/auth');

router.get('/rankings', protect, getGiftRankings);
router.get('/', protect, getGifts);
router.post('/', protect, authorize('admin', 'moderator'), createGiftPlan);
router.put('/:id', protect, authorize('admin', 'moderator'), updateGiftPlan);
router.post('/:id/publish', protect, authorize('admin', 'moderator'), publishGiftPlan);
router.post('/:id/claim', protect, claimGiftReward);
router.delete('/:id', protect, authorize('admin'), deleteGiftPlan);

module.exports = router;
