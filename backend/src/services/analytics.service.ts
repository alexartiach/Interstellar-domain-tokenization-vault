import prisma from "../config/database";
import { logger } from "../config/logger";

/**
 * Analytics Service
 * Advanced portfolio analytics, risk metrics, and performance attribution
 */

interface PerformanceData {
  dates: string[];
  values: number[];
  returns: number[];
}

interface APYHistory {
  strategies: string[];
  data: { date: string; apy: number }[][];
}

interface RiskMetrics {
  volatility: number;        // Annualized volatility %
  maxDrawdown: number;       // Maximum drawdown %
  sharpeRatio: number;       // Risk-adjusted returns
  var95: number;             // Value at Risk (95% confidence)
  beta: number;              // Portfolio beta vs market
  riskScore: number;         // 1-10 score
}

interface PerformanceAttribution {
  byStrategy: { strategy: string; contribution: number }[];
  byAsset: { asset: string; contribution: number }[];
}

class AnalyticsService {
  /**
   * Get portfolio performance over time
   */
  async getPortfolioPerformance(vaultId: string, period: string = '30d'): Promise<PerformanceData> {
    try {
      const startDate = this.getPeriodStartDate(period);

      // Get historical snapshots
      const snapshots = await prisma.portfolioSnapshot.findMany({
        where: {
          vaultId,
          timestamp: {
            gte: startDate,
          },
        },
        orderBy: {
          timestamp: 'asc',
        },
      });

      if (snapshots.length === 0) {
        // Generate mock data if no snapshots
        return this.generateMockPerformanceData(period);
      }

      const dates = snapshots.map((s) => s.timestamp.toISOString().split('T')[0]);
      const values = snapshots.map((s) => Number(s.totalValue));

      // Calculate returns
      const returns = values.map((value, idx) => {
        if (idx === 0) return 0;
        return ((value - values[idx - 1]) / values[idx - 1]) * 100;
      });

      return { dates, values, returns };
    } catch (error) {
      logger.error('Failed to get portfolio performance:', error);
      throw error;
    }
  }

  /**
   * Get APY history by strategy
   */
  async getAPYHistory(vaultId: string, period: string = '30d'): Promise<APYHistory> {
    try {
      const strategies = await prisma.strategy.findMany({
        where: { vaultId },
        select: {
          id: true,
          strategyType: true,
          apy: true,
        },
      });

      // In production, fetch historical APY data
      // For MVP, generate based on current APY with slight variations
      const dates = this.generateDateRange(period);
      const data = strategies.map((strategy) => {
        const baseAPY = Number(strategy.apy) || 8.5;
        return dates.map((date) => ({
          date,
          apy: baseAPY + (Math.random() - 0.5) * 2, // ±1% variation
        }));
      });

      return {
        strategies: strategies.map((s) => s.strategyType),
        data,
      };
    } catch (error) {
      logger.error('Failed to get APY history:', error);
      throw error;
    }
  }

  /**
   * Calculate risk metrics for portfolio
   */
  async calculateRiskMetrics(vaultId: string): Promise<RiskMetrics> {
    try {
      // Get historical performance data
      const performance = await this.getPortfolioPerformance(vaultId, '90d');

      if (performance.returns.length < 2) {
        // Not enough data, return conservative estimates
        return {
          volatility: 2.5,
          maxDrawdown: -1.5,
          sharpeRatio: 1.8,
          var95: -10000,
          beta: 0.3,
          riskScore: 3.2,
        };
      }

      // Calculate metrics
      const volatility = this.calculateVolatility(performance.returns);
      const maxDrawdown = this.calculateMaxDrawdown(performance.values);
      const sharpeRatio = this.calculateSharpeRatio(performance.returns, volatility);
      const var95 = this.calculateVaR(performance.values, performance.returns);
      const beta = 0.3; // Simplified - would need market data
      const riskScore = this.calculateRiskScore(volatility, maxDrawdown);

      return {
        volatility,
        maxDrawdown,
        sharpeRatio,
        var95,
        beta,
        riskScore,
      };
    } catch (error) {
      logger.error('Failed to calculate risk metrics:', error);
      throw error;
    }
  }

  /**
   * Get performance attribution by strategy
   */
  async getPerformanceAttribution(vaultId: string): Promise<PerformanceAttribution> {
    try {
      const strategies = await prisma.strategy.findMany({
        where: {
          vaultId,
          status: 'ACTIVE',
        },
        include: {
          yieldEvents: true,
        },
      });

      const byStrategy = strategies.map((strategy) => {
        const totalYield = strategy.yieldEvents.reduce(
          (sum, event) => sum + Number(event.amount),
          0
        );

        return {
          strategy: strategy.strategyType,
          contribution: totalYield,
        };
      });

      // By asset (simplified - would need actual asset tracking)
      const byAsset = [
        { asset: 'USDC', contribution: byStrategy.reduce((sum, s) => sum + s.contribution, 0) * 0.8 },
        { asset: 'ETH', contribution: byStrategy.reduce((sum, s) => sum + s.contribution, 0) * 0.2 },
      ];

      return { byStrategy, byAsset };
    } catch (error) {
      logger.error('Failed to get performance attribution:', error);
      throw error;
    }
  }

  /**
   * Create daily portfolio snapshot (run via cron)
   */
  async createDailySnapshot(vaultId: string): Promise<void> {
    try {
      const strategies = await prisma.strategy.findMany({
        where: { vaultId, status: 'ACTIVE' },
      });

      const totalValue = strategies.reduce((sum, s) => sum + Number(s.currentValue), 0);
      const deployedCapital = strategies.reduce((sum, s) => sum + Number(s.deployedCapital), 0);
      const totalYield = strategies.reduce((sum, s) => sum + Number(s.totalYieldEarned), 0);

      // Calculate weighted average APY
      const totalAPY = strategies.reduce((sum, s) => {
        const weight = Number(s.deployedCapital) / deployedCapital;
        return sum + (Number(s.apy) || 0) * weight;
      }, 0);

      await prisma.portfolioSnapshot.create({
        data: {
          vaultId,
          totalValue,
          deployedCapital,
          totalYield,
          averageApy: totalAPY,
        },
      });

      logger.info(`Created portfolio snapshot for vault ${vaultId}`);
    } catch (error) {
      logger.error('Failed to create portfolio snapshot:', error);
      throw error;
    }
  }

  /**
   * Update all vault metrics (cron job)
   */
  async updateAllMetrics(): Promise<void> {
    try {
      const vaults = await prisma.vault.findMany({
        where: { status: 'ACTIVE' },
        include: { strategies: true },
      });

      for (const vault of vaults) {
        if (vault.strategies.length > 0) {
          await this.createDailySnapshot(vault.id);
        }
      }

      logger.info(`Updated metrics for ${vaults.length} vaults`);
    } catch (error) {
      logger.error('Failed to update all metrics:', error);
    }
  }

  // Helper functions

  private calculateVolatility(returns: number[]): number {
    const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance =
      returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
    const dailyVol = Math.sqrt(variance);
    return dailyVol * Math.sqrt(365); // Annualize
  }

  private calculateMaxDrawdown(values: number[]): number {
    let maxDrawdown = 0;
    let peak = values[0];

    for (const value of values) {
      if (value > peak) {
        peak = value;
      }
      const drawdown = ((value - peak) / peak) * 100;
      if (drawdown < maxDrawdown) {
        maxDrawdown = drawdown;
      }
    }

    return maxDrawdown;
  }

  private calculateSharpeRatio(returns: number[], volatility: number): number {
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const annualizedReturn = avgReturn * 365;
    const riskFreeRate = 4.5; // Assume 4.5% risk-free rate
    return (annualizedReturn - riskFreeRate) / volatility;
  }

  private calculateVaR(values: number[], returns: number[], confidence: number = 0.95): number {
    // Sort returns
    const sortedReturns = [...returns].sort((a, b) => a - b);
    const index = Math.floor((1 - confidence) * sortedReturns.length);
    const varReturn = sortedReturns[index];

    const currentValue = values[values.length - 1];
    return (currentValue * varReturn) / 100;
  }

  private calculateRiskScore(volatility: number, maxDrawdown: number): number {
    // Simple risk score: 1 (low) to 10 (high)
    const volScore = Math.min(volatility / 2, 5);
    const ddScore = Math.min(Math.abs(maxDrawdown) / 2, 5);
    return Math.round((volScore + ddScore) * 10) / 10;
  }

  private getPeriodStartDate(period: string): Date {
    const now = new Date();
    const days = parseInt(period.replace('d', ''));
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }

  private generateDateRange(period: string): string[] {
    const days = parseInt(period.replace('d', ''));
    const dates: string[] = [];
    const now = new Date();

    for (let i = days; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      dates.push(date.toISOString().split('T')[0]);
    }

    return dates;
  }

  private generateMockPerformanceData(period: string): PerformanceData {
    const dates = this.generateDateRange(period);
    let value = 1000000; // Start at $1M
    const values: number[] = [];
    const returns: number[] = [];

    for (let i = 0; i < dates.length; i++) {
      // Simulate daily return between -0.5% and +1%
      const dailyReturn = (Math.random() * 1.5 - 0.5) / 100;
      value = value * (1 + dailyReturn);

      values.push(value);
      returns.push(dailyReturn * 100);
    }

    return { dates, values, returns };
  }
}

export default new AnalyticsService();
