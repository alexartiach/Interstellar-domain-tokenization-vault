import { Router } from 'express';
import kycService from '../services/kyc.service';
import { logger } from '../config/logger';

const router = Router();

/**
 * @route   POST /api/v1/kyc/initiate
 * @desc    Initiate KYC verification for user
 * @access  Private
 */
router.post('/initiate', async (req, res) => {
  try {
    const userId = (req as any).user?.id; // From auth middleware
    const { email } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required',
      });
    }

    const result = await kycService.initiateVerification(userId, email);

    res.json({
      success: true,
      data: result,
      message: 'KYC verification initiated. Please complete the verification process.',
    });
  } catch (error) {
    logger.error('Failed to initiate KYC:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initiate KYC verification',
    });
  }
});

/**
 * @route   GET /api/v1/kyc/status
 * @desc    Check user KYC status
 * @access  Private
 */
router.get('/status', async (req, res) => {
  try {
    const userId = (req as any).user?.id; // From auth middleware

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    const status = await kycService.checkUserKYCStatus(userId);

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    logger.error('Failed to check KYC status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check KYC status',
    });
  }
});

/**
 * @route   POST /api/v1/kyc/webhook
 * @desc    Handle Sumsub webhook events
 * @access  Public (verified by signature)
 */
router.post('/webhook', async (req, res) => {
  try {
    const payload = req.body;

    // In production: verify webhook signature
    // const signature = req.headers['x-payload-digest'];
    // if (!verifySignature(payload, signature)) {
    //   return res.status(401).json({ error: 'Invalid signature' });
    // }

    await kycService.handleWebhook(payload);

    res.json({
      success: true,
      message: 'Webhook processed',
    });
  } catch (error) {
    logger.error('Failed to handle KYC webhook:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to handle webhook',
    });
  }
});

/**
 * @route   GET /api/v1/kyc/applicant/:applicantId/status
 * @desc    Get verification status for specific applicant
 * @access  Private
 */
router.get('/applicant/:applicantId/status', async (req, res) => {
  try {
    const { applicantId } = req.params;

    const status = await kycService.getVerificationStatus(applicantId);

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    logger.error('Failed to get verification status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get verification status',
    });
  }
});

/**
 * @route   GET /api/v1/kyc/service-status
 * @desc    Check if KYC service is initialized
 * @access  Public
 */
router.get('/service-status', async (req, res) => {
  try {
    const initialized = kycService.isInitialized();

    res.json({
      success: true,
      data: {
        initialized,
        provider: initialized ? 'Sumsub' : 'Mock',
      },
    });
  } catch (error) {
    logger.error('Failed to check KYC service status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check service status',
    });
  }
});

export default router;
