const express = require('express');
const router = express.Router();
const {
  getWeeklyMissions,
  trackMissionActivity,
  completeMission,
  claimWeeklyBonus,
  dailyCheckIn,
  getMemberActivities,
  submitActivityChallenge
} = require('../controllers/missionController');
const { protect, optionalAuth } = require('../middlewares/auth');

router.get('/weekly', optionalAuth, getWeeklyMissions);
router.get('/activities', protect, getMemberActivities);
router.post('/track-activity', protect, trackMissionActivity);
router.post('/daily-checkin', protect, dailyCheckIn);
router.post('/activity-challenge', protect, submitActivityChallenge);
router.post('/claim-bonus', protect, claimWeeklyBonus);
router.post('/:code/complete', protect, completeMission);

module.exports = router;
