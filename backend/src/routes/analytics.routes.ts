import { Router } from 'express';
import analyticsService from '../services/analytics.service';
import { logger } from '../config/logger';

const router = Router();

/**
 * @route   GET /api/v1/analytics/performance/:vaultId
 * @desc    Get portfolio performance metrics
 * @access  Private (Vault members only)
 */
router.get('/performance/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;
    const { period = '30d' } = req.query;

    const performance = await analyticsService.getPortfolioPerformance(
      vaultId,
      period as string
    );

    res.json({
      success: true,
      data: performance,
    });
  } catch (error) {
    logger.error('Failed to get portfolio performance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get portfolio performance',
    });
  }
});

/**
 * @route   GET /api/v1/analytics/risk/:vaultId
 * @desc    Get risk metrics
 * @access  Private (Vault members only)
 */
router.get('/risk/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;

    const riskMetrics = await analyticsService.calculateRiskMetrics(vaultId);

    res.json({
      success: true,
      data: riskMetrics,
    });
  } catch (error) {
    logger.error('Failed to get risk metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get risk metrics',
    });
  }
});

/**
 * @route   GET /api/v1/analytics/attribution/:vaultId
 * @desc    Get performance attribution by strategy
 * @access  Private (Vault members only)
 */
router.get('/attribution/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;

    const attribution = await analyticsService.calculateAttribution(vaultId);

    res.json({
      success: true,
      data: attribution,
    });
  } catch (error) {
    logger.error('Failed to get performance attribution:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get performance attribution',
    });
  }
});

/**
 * @route   GET /api/v1/analytics/apy-history/:vaultId
 * @desc    Get APY history over time
 * @access  Private (Vault members only)
 */
router.get('/apy-history/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;
    const { period = '30d' } = req.query;

    const apyHistory = await analyticsService.getAPYHistory(
      vaultId,
      period as string
    );

    res.json({
      success: true,
      data: apyHistory,
    });
  } catch (error) {
    logger.error('Failed to get APY history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get APY history',
    });
  }
});

/**
 * @route   POST /api/v1/analytics/snapshot/:vaultId
 * @desc    Create daily snapshot for historical tracking
 * @access  Private (Cron job)
 */
router.post('/snapshot/:vaultId', async (req, res) => {
  try {
    const { vaultId } = req.params;

    await analyticsService.createDailySnapshot(vaultId);

    res.json({
      success: true,
      message: 'Snapshot created successfully',
    });
  } catch (error) {
    logger.error('Failed to create snapshot:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create snapshot',
    });
  }
});

export default router;
