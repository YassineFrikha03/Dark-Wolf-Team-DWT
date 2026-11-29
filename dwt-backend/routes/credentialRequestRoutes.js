const express = require('express');
const router = express.Router();
const {
  createCredentialRequest,
  verifyOldEmailCode,
  resendOldEmailCode,
  cancelMyRequest,
  getMyCredentialRequests,
  getAllCredentialRequests,
  adminApproveCredentialRequest,
  verifyNewEmailCode,
  confirmByToken,
  adminRejectCredentialRequest
} = require('../controllers/credentialRequestController');
const { protect, authorize } = require('../middlewares/auth');

router.post('/confirm-token', confirmByToken);

router.get('/my', protect, getMyCredentialRequests);
router.post('/', protect, createCredentialRequest);
router.post('/:id/verify-old-email', protect, verifyOldEmailCode);
router.post('/:id/resend-old-code', protect, resendOldEmailCode);
router.post('/:id/verify-new-email', protect, verifyNewEmailCode);
router.post('/:id/cancel', protect, cancelMyRequest);

router.get('/', protect, authorize('admin', 'moderator'), getAllCredentialRequests);
router.post('/:id/admin-approve', protect, authorize('admin', 'moderator'), adminApproveCredentialRequest);
router.post('/:id/reject', protect, authorize('admin', 'moderator'), adminRejectCredentialRequest);

module.exports = router;
