import { Router } from 'express';
import rebalancingService from '../services/rebalancing.service';
import { logger } from '../config/logger';

const router = Router();

/**
 * @route   POST /api/v1/rebalancing/analyze/:vaultId
 * @desc    Analyze if rebalancing is needed
 * @access  Private (Vault members only)
 */
router.post('/analyze/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;
    const { config } = req.body;

    const decision = await rebalancingService.analyzeRebalanceNeed(vaultId, config);

    res.json({
      success: true,
      data: decision,
    });
  } catch (error) {
    logger.error('Failed to analyze rebalancing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze rebalancing',
    });
  }
});

/**
 * @route   POST /api/v1/rebalancing/simulate/:vaultId
 * @desc    Simulate a rebalance before execution
 * @access  Private (Vault members only)
 */
router.post('/simulate/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;
    const { actions } = req.body;

    if (!actions || !Array.isArray(actions)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid rebalancing actions',
      });
    }

    const simulation = await rebalancingService.simulateRebalance(vaultId, actions);

    res.json({
      success: true,
      data: simulation,
    });
  } catch (error) {
    logger.error('Failed to simulate rebalance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to simulate rebalance',
    });
  }
});

/**
 * @route   POST /api/v1/rebalancing/propose/:vaultId
 * @desc    Propose a rebalance (creates multi-sig proposal)
 * @access  Private (Trader or Admin only)
 */
router.post('/propose/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;
    const { actions } = req.body;
    const userId = (req as any).user?.id; // From auth middleware

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    if (!actions || !Array.isArray(actions)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid rebalancing actions',
      });
    }

    const proposal = await rebalancingService.proposeRebalance(
      vaultId,
      userId,
      actions
    );

    res.json({
      success: true,
      data: proposal,
      message: 'Rebalancing proposal created. Awaiting approvals.',
    });
  } catch (error) {
    logger.error('Failed to propose rebalance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to propose rebalance',
    });
  }
});

/**
 * @route   POST /api/v1/rebalancing/execute/:proposalId
 * @desc    Execute an approved rebalance
 * @access  Private (System/Approved proposal only)
 */
router.post('/execute/:proposalId', async (req, res) => {
  try {
    const { proposalId } = req.params;

    await rebalancingService.executeRebalance(proposalId);

    res.json({
      success: true,
      message: 'Rebalance executed successfully',
    });
  } catch (error) {
    logger.error('Failed to execute rebalance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute rebalance',
    });
  }
});

/**
 * @route   POST /api/v1/rebalancing/check-all
 * @desc    Check all vaults and rebalance if needed (cron job)
 * @access  Private (System only)
 */
router.post('/check-all', async (req, res) => {
  try {
    await rebalancingService.checkAndRebalanceAll();

    res.json({
      success: true,
      message: 'Rebalancing check completed',
    });
  } catch (error) {
    logger.error('Failed to check and rebalance all:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check and rebalance all',
    });
  }
});

export default router;
