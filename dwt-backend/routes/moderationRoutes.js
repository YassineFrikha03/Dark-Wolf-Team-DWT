const express = require('express');
const router = express.Router();
const {
  getTeamRules,
  createTeamRule,
  updateTeamRule,
  deleteTeamRule,
  getMyModerationStatus,
  getAllPlayerConversations,
  getConversationMessagesForAdmin,
  moderateConversationMessage,
  getPlayersDisciplineOverview,
  issuePlayerWarning,
  revokePlayerWarning
} = require('../controllers/moderationController');
const { protect, authorize, optionalAuth } = require('../middlewares/auth');

router.get('/rules', optionalAuth, getTeamRules);
router.post('/rules', protect, authorize('admin', 'moderator'), createTeamRule);
router.put('/rules/:id', protect, authorize('admin', 'moderator'), updateTeamRule);
router.delete('/rules/:id', protect, authorize('admin', 'moderator'), deleteTeamRule);

router.get('/my-status', protect, getMyModerationStatus);

router.get('/conversations', protect, authorize('admin', 'moderator'), getAllPlayerConversations);
router.get('/conversations/:userAId/:userBId/messages', protect, authorize('admin', 'moderator'), getConversationMessagesForAdmin);
router.delete('/messages/:messageId', protect, authorize('admin', 'moderator'), moderateConversationMessage);

router.get('/players-discipline', protect, authorize('admin', 'moderator'), getPlayersDisciplineOverview);
router.post('/warnings', protect, authorize('admin', 'moderator'), issuePlayerWarning);
router.post('/warnings/:id/revoke', protect, authorize('admin', 'moderator'), revokePlayerWarning);

module.exports = router;
