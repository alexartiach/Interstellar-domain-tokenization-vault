import prisma from "../config/database";
import vedaService from "./veda.service";
import { logger } from "../config/logger";
import { StrategyType, StrategyStatus, TransactionType, TxStatus } from "@prisma/client";

/**
 * Strategy Service
 * Manages DeFi yield strategies for institutional vaults
 */
class StrategyService {
  /**
   * Enable a yield strategy for a vault
   */
  async enableStrategy(
    vaultId: string,
    userId: string,
    strategyType: StrategyType,
    allocation: number, // Percentage (0-100)
    autoCompound: boolean = true
  ) {
    try {
      const vault = await prisma.vault.findUnique({
        where: { id: vaultId },
        include: { strategies: true },
      });

      if (!vault) {
        throw new Error("Vault not found");
      }

      // Check total allocation doesn't exceed 100%
      const totalAllocated = vault.strategies.reduce(
        (sum, s) => sum + Number(s.allocation),
        0
      );

      if (totalAllocated + allocation > 100) {
        throw new Error("Total allocation would exceed 100%");
      }

      // Create Veda vault
      const vedaVault = await vedaService.createVault({
        name: `${vault.name} - ${strategyType}`,
        asset: "USDC",
        strategies: [this.getVedaStrategyType(strategyType)],
        riskProfile: this.getRiskProfile(strategyType),
      });

      // Create strategy record
      const strategy = await prisma.strategy.create({
        data: {
          vaultId,
          strategyType,
          vedaVaultAddress: vedaVault.address,
          vedaVaultId: vedaVault.id,
          allocation,
          autoCompound,
          status: StrategyStatus.ACTIVE,
        },
      });

      // Log audit trail
      await prisma.auditLog.create({
        data: {
          vaultId,
          userId,
          action: "STRATEGY_ENABLED",
          details: {
            strategyId: strategy.id,
            strategyType,
            allocation,
            vedaVaultId: vedaVault.id,
          },
        },
      });

      logger.info(`Strategy enabled: ${strategy.id} for vault ${vaultId}`);

      return strategy;
    } catch (error) {
      logger.error("Failed to enable strategy:", error);
      throw error;
    }
  }

  /**
   * Disable a strategy
   */
  async disableStrategy(vaultId: string, strategyId: string, userId: string) {
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
    });

    if (!strategy || strategy.vaultId !== vaultId) {
      throw new Error("Strategy not found");
    }

    // Withdraw all capital first
    if (Number(strategy.deployedCapital) > 0) {
      await this.withdrawCapital(vaultId, strategyId, Number(strategy.deployedCapital));
    }

    // Update strategy status
    await prisma.strategy.update({
      where: { id: strategyId },
      data: { status: StrategyStatus.EXITED },
    });

    // Log audit
    await prisma.auditLog.create({
      data: {
        vaultId,
        userId,
        action: "STRATEGY_DISABLED",
        details: { strategyId },
      },
    });

    logger.info(`Strategy disabled: ${strategyId}`);
  }

  /**
   * Deploy capital to a strategy
   */
  async deployCapital(vaultId: string, strategyId: string, amount: number) {
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
    });

    if (!strategy || strategy.vaultId !== vaultId) {
      throw new Error("Strategy not found");
    }

    if (strategy.status !== StrategyStatus.ACTIVE) {
      throw new Error("Strategy not active");
    }

    // Deposit to Veda vault
    const txHash = await vedaService.depositToVault(
      strategy.vedaVaultId || strategy.vedaVaultAddress,
      amount.toString(),
      "USDC"
    );

    // Update strategy
    await prisma.strategy.update({
      where: { id: strategyId },
      data: {
        deployedCapital: {
          increment: amount,
        },
        currentValue: {
          increment: amount,
        },
      },
    });

    // Record transaction
    await prisma.strategyTransaction.create({
      data: {
        strategyId,
        vaultId,
        type: TransactionType.DEPOSIT,
        amount,
        txHash,
        status: TxStatus.CONFIRMED,
      },
    });

    logger.info(`Deployed ${amount} to strategy ${strategyId}`);

    return { txHash, amount };
  }

  /**
   * Withdraw capital from a strategy
   */
  async withdrawCapital(vaultId: string, strategyId: string, amount: number) {
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
    });

    if (!strategy || strategy.vaultId !== vaultId) {
      throw new Error("Strategy not found");
    }

    if (Number(strategy.deployedCapital) < amount) {
      throw new Error("Insufficient deployed capital");
    }

    // Withdraw from Veda vault
    const shares = amount.toString(); // Simplified: 1:1 ratio
    const txHash = await vedaService.withdrawFromVault(
      strategy.vedaVaultId || strategy.vedaVaultAddress,
      shares
    );

    // Update strategy
    await prisma.strategy.update({
      where: { id: strategyId },
      data: {
        deployedCapital: {
          decrement: amount,
        },
        currentValue: {
          decrement: amount,
        },
      },
    });

    // Record transaction
    await prisma.strategyTransaction.create({
      data: {
        strategyId,
        vaultId,
        type: TransactionType.WITHDRAWAL,
        amount,
        txHash,
        status: TxStatus.CONFIRMED,
      },
    });

    logger.info(`Withdrew ${amount} from strategy ${strategyId}`);

    return { txHash, amount };
  }

  /**
   * Harvest yield from a strategy
   */
  async harvestYield(vaultId: string, strategyId: string) {
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
    });

    if (!strategy || strategy.vaultId !== vaultId) {
      throw new Error("Strategy not found");
    }

    // Get yield data from Veda
    const yieldData = await vedaService.getYieldEarned(
      strategy.vedaVaultId || strategy.vedaVaultAddress
    );

    const yieldAmount = yieldData.pendingRewards;

    if (yieldAmount <= 0) {
      return { yieldAmount: 0, message: "No yield to harvest" };
    }

    // Harvest from Veda
    const txHash = await vedaService.harvestYield(
      strategy.vedaVaultId || strategy.vedaVaultAddress
    );

    // Record yield event
    await prisma.yieldEvent.create({
      data: {
        strategyId,
        vaultId,
        amount: yieldAmount,
        source: "interest",
        txHash,
      },
    });

    // Update strategy
    const updateData: any = {
      totalYieldEarned: {
        increment: yieldAmount,
      },
      lastHarvestAt: new Date(),
    };

    if (strategy.autoCompound) {
      // Add yield back to deployed capital
      updateData.deployedCapital = {
        increment: yieldAmount,
      };
      updateData.currentValue = {
        increment: yieldAmount,
      };

      // Record compound transaction
      await prisma.strategyTransaction.create({
        data: {
          strategyId,
          vaultId,
          type: TransactionType.COMPOUND,
          amount: yieldAmount,
          txHash,
          status: TxStatus.CONFIRMED,
        },
      });
    }

    await prisma.strategy.update({
      where: { id: strategyId },
      data: updateData,
    });

    logger.info(`Harvested ${yieldAmount} yield from strategy ${strategyId}`);

    return { yieldAmount, txHash, autoCompounded: strategy.autoCompound };
  }

  /**
   * Get active strategies for a vault
   */
  async getVaultStrategies(vaultId: string) {
    return await prisma.strategy.findMany({
      where: {
        vaultId,
        status: { in: [StrategyStatus.ACTIVE, StrategyStatus.PAUSED] },
      },
      include: {
        yieldEvents: {
          orderBy: { timestamp: "desc" },
          take: 10,
        },
        transactions: {
          orderBy: { timestamp: "desc" },
          take: 10,
        },
      },
    });
  }

  /**
   * Get strategy performance
   */
  async getStrategyPerformance(strategyId: string, period: string = "30d") {
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
      include: {
        yieldEvents: {
          where: {
            timestamp: {
              gte: this.getPeriodStartDate(period),
            },
          },
        },
      },
    });

    if (!strategy) {
      throw new Error("Strategy not found");
    }

    const totalYield = strategy.yieldEvents.reduce(
      (sum, event) => sum + Number(event.amount),
      0
    );

    const apy = await vedaService.getAPY(
      strategy.vedaVaultId || strategy.vedaVaultAddress
    );

    return {
      strategyId,
      strategyType: strategy.strategyType,
      deployedCapital: Number(strategy.deployedCapital),
      currentValue: Number(strategy.currentValue),
      totalYield: Number(strategy.totalYieldEarned),
      periodYield: totalYield,
      apy,
      roi:
        Number(strategy.deployedCapital) > 0
          ? (Number(strategy.totalYieldEarned) / Number(strategy.deployedCapital)) * 100
          : 0,
    };
  }

  /**
   * Create portfolio snapshot
   */
  async createPortfolioSnapshot(vaultId: string) {
    const strategies = await prisma.strategy.findMany({
      where: { vaultId, status: StrategyStatus.ACTIVE },
    });

    const totalValue = strategies.reduce(
      (sum, s) => sum + Number(s.currentValue),
      0
    );
    const deployedCapital = strategies.reduce(
      (sum, s) => sum + Number(s.deployedCapital),
      0
    );
    const totalYield = strategies.reduce(
      (sum, s) => sum + Number(s.totalYieldEarned),
      0
    );

    // Calculate weighted average APY
    const totalAPY = strategies.reduce((sum, s) => {
      const weight = Number(s.deployedCapital) / deployedCapital;
      return sum + (Number(s.apy) || 0) * weight;
    }, 0);

    const snapshot = await prisma.portfolioSnapshot.create({
      data: {
        vaultId,
        totalValue,
        deployedCapital,
        totalYield,
        averageApy: totalAPY,
      },
    });

    return snapshot;
  }

  /**
   * Helper: Get Veda strategy type
   */
  private getVedaStrategyType(strategyType: StrategyType): string {
    switch (strategyType) {
      case StrategyType.CONSERVATIVE_STABLECOIN:
        return "aave-v3-usdc-lending";
      case StrategyType.MODERATE_MIXED:
        return "compound-v3-mixed";
      case StrategyType.AGGRESSIVE_FARMING:
        return "curve-3pool-farming";
      default:
        return "custom";
    }
  }

  /**
   * Helper: Get risk profile
   */
  private getRiskProfile(strategyType: StrategyType): "conservative" | "moderate" | "aggressive" {
    switch (strategyType) {
      case StrategyType.CONSERVATIVE_STABLECOIN:
        return "conservative";
      case StrategyType.MODERATE_MIXED:
        return "moderate";
      case StrategyType.AGGRESSIVE_FARMING:
        return "aggressive";
      default:
        return "moderate";
    }
  }

  /**
   * Helper: Get period start date
   */
  private getPeriodStartDate(period: string): Date {
    const now = new Date();
    const days = parseInt(period.replace("d", ""));
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }
}

export default new StrategyService();
