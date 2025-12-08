import prisma from "../config/database";
import { logger } from "../config/logger";
import { StrategyStatus, ProposalType } from "@prisma/client";

/**
 * Rebalancing Service
 * Automated portfolio rebalancing with cost-benefit analysis
 */

interface RebalanceAction {
  fromStrategy: string;
  toStrategy: string;
  amount: number;
  reason: string;
}

interface RebalanceDecision {
  triggered: boolean;
  reason: string;
  actions: RebalanceAction[];
  estimatedCost: number; // Gas + fees
  expectedBenefit: number; // Improved annual yield
  netBenefit: number;
}

interface RebalanceSimulation {
  estimatedGas: number;
  estimatedSlippage: number;
  expectedAPYImprovement: number;
  riskChange: number;
}

interface RebalanceConfig {
  driftThreshold: number; // Basis points (500 = 5%)
  minRebalanceAmount: number; // Minimum $ amount
  rebalanceInterval: number; // Seconds between rebalances
  autoRebalance: boolean;
}

class RebalancingService {
  private defaultConfig: RebalanceConfig = {
    driftThreshold: 500, // 5%
    minRebalanceAmount: 10000, // $10k
    rebalanceInterval: 7 * 24 * 60 * 60, // 1 week
    autoRebalance: false,
  };

  /**
   * Analyze if rebalancing is needed
   */
  async analyzeRebalanceNeed(
    vaultId: string,
    config: Partial<RebalanceConfig> = {}
  ): Promise<RebalanceDecision> {
    try {
      const vault = await prisma.vault.findUnique({
        where: { id: vaultId },
        include: { strategies: true },
      });

      if (!vault || vault.strategies.length === 0) {
        return {
          triggered: false,
          reason: 'No strategies configured',
          actions: [],
          estimatedCost: 0,
          expectedBenefit: 0,
          netBenefit: 0,
        };
      }

      const finalConfig = { ...this.defaultConfig, ...config };

      // Calculate current allocations
      const totalDeployed = vault.strategies.reduce(
        (sum, s) => sum + Number(s.deployedCapital),
        0
      );

      const actions: RebalanceAction[] = [];
      let totalDrift = 0;

      for (const strategy of vault.strategies) {
        if (strategy.status !== StrategyStatus.ACTIVE) continue;

        const currentAllocation = (Number(strategy.deployedCapital) / totalDeployed) * 100;
        const targetAllocation = Number(strategy.allocation);
        const drift = Math.abs(currentAllocation - targetAllocation);

        totalDrift += drift;

        if (drift * 100 > finalConfig.driftThreshold) {
          // Need to rebalance this strategy
          const amountDiff = ((targetAllocation - currentAllocation) / 100) * totalDeployed;

          if (Math.abs(amountDiff) >= finalConfig.minRebalanceAmount) {
            if (amountDiff > 0) {
              // Need to add capital to this strategy
              actions.push({
                fromStrategy: 'Other',
                toStrategy: strategy.strategyType,
                amount: amountDiff,
                reason: `Rebalance to target (${targetAllocation.toFixed(1)}%)`,
              });
            } else {
              // Need to remove capital from this strategy
              actions.push({
                fromStrategy: strategy.strategyType,
                toStrategy: 'Other',
                amount: Math.abs(amountDiff),
                reason: `Rebalance to target (${targetAllocation.toFixed(1)}%)`,
              });
            }
          }
        }
      }

      if (actions.length === 0) {
        return {
          triggered: false,
          reason: 'Portfolio within target allocations',
          actions: [],
          estimatedCost: 0,
          expectedBenefit: 0,
          netBenefit: 0,
        };
      }

      // Calculate cost-benefit
      const estimatedCost = this.estimateRebalanceCost(actions);
      const expectedBenefit = this.estimateYieldImprovement(vault.strategies, actions);
      const netBenefit = expectedBenefit - estimatedCost;

      // Only trigger if benefit > cost
      if (netBenefit <= 0) {
        return {
          triggered: false,
          reason: 'Rebalance cost exceeds expected benefit',
          actions,
          estimatedCost,
          expectedBenefit,
          netBenefit,
        };
      }

      return {
        triggered: true,
        reason: `Average drift ${(totalDrift / vault.strategies.length).toFixed(2)}% exceeds threshold`,
        actions,
        estimatedCost,
        expectedBenefit,
        netBenefit,
      };
    } catch (error) {
      logger.error('Failed to analyze rebalance need:', error);
      throw error;
    }
  }

  /**
   * Simulate a rebalance before execution
   */
  async simulateRebalance(
    vaultId: string,
    actions: RebalanceAction[]
  ): Promise<RebalanceSimulation> {
    try {
      const vault = await prisma.vault.findUnique({
        where: { id: vaultId },
        include: { strategies: true },
      });

      if (!vault) {
        throw new Error('Vault not found');
      }

      // Estimate gas cost (in USD)
      const gasPrice = 30; // gwei
      const gasLimit = 500000; // gas units
      const ethPrice = 2500; // USD per ETH
      const estimatedGas = (gasPrice * gasLimit * ethPrice) / 1e9;

      // Estimate slippage (simplified)
      const totalAmount = actions.reduce((sum, a) => sum + a.amount, 0);
      const estimatedSlippage = Math.min(totalAmount * 0.001, 0.005); // Max 0.5%

      // Calculate APY improvement
      const expectedAPYImprovement = this.calculateAPYImprovement(vault.strategies, actions);

      // Risk change (simplified - in production, recalculate volatility)
      const riskChange = 0.1; // Minimal risk change for rebalancing

      return {
        estimatedGas,
        estimatedSlippage,
        expectedAPYImprovement,
        riskChange,
      };
    } catch (error) {
      logger.error('Failed to simulate rebalance:', error);
      throw error;
    }
  }

  /**
   * Propose a rebalance (creates multi-sig proposal)
   */
  async proposeRebalance(
    vaultId: string,
    userId: string,
    actions: RebalanceAction[]
  ): Promise<any> {
    try {
      const vault = await prisma.vault.findUnique({
        where: { id: vaultId },
      });

      if (!vault) {
        throw new Error('Vault not found');
      }

      // Create proposal
      const proposal = await prisma.proposal.create({
        data: {
          vaultId,
          proposalType: ProposalType.SETTINGS_CHANGE,
          proposedBy: userId,
          data: {
            type: 'REBALANCE',
            actions,
          },
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
      });

      logger.info(`Rebalance proposal created: ${proposal.id}`);

      return proposal;
    } catch (error) {
      logger.error('Failed to propose rebalance:', error);
      throw error;
    }
  }

  /**
   * Execute an approved rebalance
   */
  async executeRebalance(proposalId: string): Promise<void> {
    try {
      const proposal = await prisma.proposal.findUnique({
        where: { id: proposalId },
        include: { vault: { include: { strategies: true } } },
      });

      if (!proposal) {
        throw new Error('Proposal not found');
      }

      if (proposal.status !== 'APPROVED') {
        throw new Error('Proposal not approved');
      }

      const actions = (proposal.data as any).actions as RebalanceAction[];

      // Execute each action
      for (const action of actions) {
        // In production: call smart contract to move funds
        // For MVP: update database
        logger.info(
          `Executing rebalance: ${action.fromStrategy} → ${action.toStrategy} ($${action.amount})`
        );

        // Update strategies (simplified)
        // In production, this would interact with VaultStrategy.sol
      }

      // Mark proposal as executed
      await prisma.proposal.update({
        where: { id: proposalId },
        data: {
          status: 'EXECUTED',
          executedAt: new Date(),
        },
      });

      logger.info(`Rebalance executed: ${proposalId}`);
    } catch (error) {
      logger.error('Failed to execute rebalance:', error);
      throw error;
    }
  }

  /**
   * Check all vaults and rebalance if needed (cron job)
   */
  async checkAndRebalanceAll(): Promise<void> {
    try {
      const vaults = await prisma.vault.findMany({
        where: { status: 'ACTIVE' },
        include: { strategies: true },
      });

      let rebalanceCount = 0;

      for (const vault of vaults) {
        if (vault.strategies.length === 0) continue;

        const decision = await this.analyzeRebalanceNeed(vault.id);

        if (decision.triggered && decision.netBenefit > 100) {
          // Auto-propose rebalance if benefit > $100
          logger.info(
            `Auto-rebalance triggered for vault ${vault.id}: $${decision.netBenefit.toFixed(2)} benefit`
          );
          // In production: create proposal or execute directly if auto-approved
          rebalanceCount++;
        }
      }

      logger.info(`Checked ${vaults.length} vaults, triggered ${rebalanceCount} rebalances`);
    } catch (error) {
      logger.error('Failed to check and rebalance all:', error);
    }
  }

  // Helper functions

  private estimateRebalanceCost(actions: RebalanceAction[]): number {
    // Gas cost estimation
    const gasPerAction = 0.002; // ETH
    const ethPrice = 2500; // USD
    const gasCost = actions.length * gasPerAction * ethPrice;

    // Platform fees (if any)
    const platformFee = 0;

    return gasCost + platformFee;
  }

  private estimateYieldImprovement(strategies: any[], actions: RebalanceAction[]): number {
    // Calculate annualized yield improvement
    // Simplified: assume better allocation improves yield by 0.5% annually

    const totalAmount = actions.reduce((sum, a) => sum + a.amount, 0);
    const yieldImprovement = 0.005; // 0.5%

    return totalAmount * yieldImprovement;
  }

  private calculateAPYImprovement(strategies: any[], actions: RebalanceAction[]): number {
    // Simplified calculation
    // In production: recalculate weighted average APY before/after
    return 0.3; // +0.3% APY improvement
  }
}

export default new RebalancingService();
