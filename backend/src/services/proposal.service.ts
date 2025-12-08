import prisma from "../config/database";
import { getVaultContract } from "../config/contracts";
import { logger } from "../config/logger";
import { ProposalType, ProposalStatus, VaultRole } from "@prisma/client";
import vaultService from "./vault.service";

/**
 * Proposal Service
 * Handles multi-signature proposal creation and approvals
 */
class ProposalService {
  /**
   * Create a withdrawal proposal
   */
  async createWithdrawalProposal(
    vaultId: string,
    userId: string,
    nftContract: string,
    tokenId: string,
    targetAddress: string
  ) {
    // Verify user role
    await vaultService.requireRole(vaultId, userId, VaultRole.TRADER);

    const vault = await vaultService.getVaultById(vaultId);
    const vaultContract = getVaultContract(vault.contractAddress);

    // Create proposal on-chain
    const tx = await vaultContract.proposeWithdrawal(nftContract, tokenId, targetAddress);
    const receipt = await tx.wait();

    // Extract proposal ID from event
    const event = receipt.logs.find((log: any) => {
      try {
        return vaultContract.interface.parseLog(log)?.name === "ProposalCreated";
      } catch {
        return false;
      }
    });

    const parsedEvent = vaultContract.interface.parseLog(event);
    const onChainProposalId = parsedEvent?.args[0];

    // Calculate expiration
    const proposalDuration = await vaultContract.proposalDuration();
    const expiresAt = new Date(Date.now() + Number(proposalDuration) * 1000);

    // Store in database
    const proposal = await prisma.proposal.create({
      data: {
        vaultId,
        proposalType: ProposalType.WITHDRAWAL,
        proposedBy: userId,
        targetAddress,
        nftContract,
        tokenId,
        data: { onChainProposalId: Number(onChainProposalId) },
        expiresAt,
      },
      include: {
        proposer: true,
        vault: true,
      },
    });

    logger.info(`Withdrawal proposal created: ${proposal.id}`);

    return proposal;
  }

  /**
   * Approve a proposal
   */
  async approveProposal(proposalId: string, userId: string) {
    const proposal = await prisma.proposal.findUnique({
      where: { id: proposalId },
      include: { vault: true },
    });

    if (!proposal) {
      throw new Error("Proposal not found");
    }

    if (proposal.status !== ProposalStatus.PENDING) {
      throw new Error("Proposal is not pending");
    }

    if (new Date() > proposal.expiresAt) {
      await this.expireProposal(proposalId);
      throw new Error("Proposal has expired");
    }

    // Verify user role
    await vaultService.requireRole(proposal.vaultId, userId, VaultRole.TRADER);

    // Check if already approved
    const existing = await prisma.proposalApproval.findUnique({
      where: {
        proposalId_userId: {
          proposalId,
          userId,
        },
      },
    });

    if (existing) {
      throw new Error("Already approved this proposal");
    }

    // Approve on-chain
    const vaultContract = getVaultContract(proposal.vault.contractAddress);
    const onChainProposalId = (proposal.data as any).onChainProposalId;

    const tx = await vaultContract.approveProposal(onChainProposalId);
    const receipt = await tx.wait();

    // Create approval record
    const approval = await prisma.proposalApproval.create({
      data: {
        proposalId,
        userId,
        signature: receipt.hash,
      },
    });

    // Update proposal approval count
    const updatedProposal = await prisma.proposal.update({
      where: { id: proposalId },
      data: {
        approvalsCount: {
          increment: 1,
        },
      },
      include: {
        vault: true,
        approvals: true,
      },
    });

    // Check if threshold reached and auto-execute
    if (updatedProposal.approvalsCount >= updatedProposal.vault.approvalThreshold) {
      logger.info(`Proposal ${proposalId} reached threshold, marking as approved`);

      // The smart contract auto-executes when threshold is reached
      // Update proposal status
      await prisma.proposal.update({
        where: { id: proposalId },
        data: {
          status: ProposalStatus.EXECUTED,
          executedAt: new Date(),
          txHash: receipt.hash,
        },
      });

      // Remove from vault holdings if withdrawal
      if (proposal.proposalType === ProposalType.WITHDRAWAL) {
        await prisma.vaultHolding.deleteMany({
          where: {
            vaultId: proposal.vaultId,
            nftContract: proposal.nftContract || undefined,
            tokenId: proposal.tokenId || undefined,
          },
        });
      }
    }

    return approval;
  }

  /**
   * Get proposals for a vault
   */
  async getVaultProposals(vaultId: string, status?: ProposalStatus) {
    const where: any = { vaultId };

    if (status) {
      where.status = status;
    }

    return await prisma.proposal.findMany({
      where,
      include: {
        proposer: true,
        approvals: {
          include: {
            user: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  /**
   * Get pending proposals for a user (across all vaults they're part of)
   */
  async getUserPendingProposals(userId: string) {
    // Get user's vaults
    const userVaults = await prisma.vaultMember.findMany({
      where: { userId },
      select: { vaultId: true },
    });

    const vaultIds = userVaults.map((v) => v.vaultId);

    return await prisma.proposal.findMany({
      where: {
        vaultId: { in: vaultIds },
        status: ProposalStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      include: {
        vault: true,
        proposer: true,
        approvals: {
          include: {
            user: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  /**
   * Expire a proposal
   */
  private async expireProposal(proposalId: string) {
    await prisma.proposal.update({
      where: { id: proposalId },
      data: { status: ProposalStatus.EXPIRED },
    });
  }

  /**
   * Check and expire old proposals (background task)
   */
  async expireOldProposals() {
    const expiredProposals = await prisma.proposal.updateMany({
      where: {
        status: ProposalStatus.PENDING,
        expiresAt: { lt: new Date() },
      },
      data: {
        status: ProposalStatus.EXPIRED,
      },
    });

    if (expiredProposals.count > 0) {
      logger.info(`Expired ${expiredProposals.count} old proposals`);
    }

    return expiredProposals.count;
  }
}

export default new ProposalService();
