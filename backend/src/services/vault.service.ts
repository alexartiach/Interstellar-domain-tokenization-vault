import prisma from "../config/database";
import fireblocksService from "./fireblocks.service";
import { vaultFactoryContract, getVaultContract } from "../config/contracts";
import { logger } from "../config/logger";
import { VaultRole, VaultStatus } from "@prisma/client";

/**
 * Vault Service
 * Handles vault creation, management, and operations
 */
class VaultService {
  /**
   * Create a new institutional vault
   * @param userId Creator user ID
   * @param name Vault name
   * @param description Vault description
   * @param threshold Approval threshold
   * @param totalSigners Total number of signers
   * @returns Created vault details
   */
  async createVault(
    userId: string,
    name: string,
    description: string,
    threshold: number,
    totalSigners: number
  ) {
    try {
      // 1. Verify user KYC status
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.kycStatus !== "APPROVED") {
        throw new Error("KYC verification required");
      }

      // 2. Create Fireblocks vault
      const fireblocksVaultId = await fireblocksService.createVault(name);

      // 3. Create wallet in Fireblocks vault
      const fireblocksWalletAddress = await fireblocksService.createWallet(
        fireblocksVaultId,
        "ETH"
      );

      // 4. Deploy vault contract via factory
      const tx = await vaultFactoryContract.createVault(
        name,
        description,
        fireblocksWalletAddress,
        threshold,
        totalSigners,
        {
          value: await vaultFactoryContract.vaultCreationFee(),
        }
      );

      const receipt = await tx.wait();

      // Extract vault address from VaultCreated event
      const event = receipt.logs.find((log: any) => {
        try {
          return vaultFactoryContract.interface.parseLog(log)?.name === "VaultCreated";
        } catch {
          return false;
        }
      });

      if (!event) {
        throw new Error("Vault creation event not found");
      }

      const parsedEvent = vaultFactoryContract.interface.parseLog(event);
      const vaultAddress = parsedEvent?.args[0];

      // 5. Store in database
      const vault = await prisma.vault.create({
        data: {
          contractAddress: vaultAddress,
          name,
          description,
          fireblocksVaultId,
          fireblocksWalletId: fireblocksWalletAddress,
          approvalThreshold: threshold,
          totalSigners,
          status: VaultStatus.ACTIVE,
          members: {
            create: {
              userId,
              role: VaultRole.ADMIN,
            },
          },
        },
        include: {
          members: {
            include: {
              user: true,
            },
          },
        },
      });

      // 6. Log audit trail
      await this.logAudit(vault.id, userId, "VAULT_CREATED", {
        vaultAddress,
        name,
        threshold,
        totalSigners,
      });

      logger.info(`Vault created: ${vault.id} at ${vaultAddress}`);

      return vault;
    } catch (error) {
      logger.error("Failed to create vault:", error);
      throw error;
    }
  }

  /**
   * Get vault by ID
   */
  async getVaultById(vaultId: string) {
    const vault = await prisma.vault.findUnique({
      where: { id: vaultId },
      include: {
        members: {
          include: {
            user: true,
          },
        },
        holdings: true,
      },
    });

    if (!vault) {
      throw new Error("Vault not found");
    }

    return vault;
  }

  /**
   * Get vaults for a user
   */
  async getUserVaults(userId: string) {
    const vaults = await prisma.vault.findMany({
      where: {
        members: {
          some: {
            userId,
          },
        },
      },
      include: {
        members: {
          include: {
            user: true,
          },
        },
        holdings: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return vaults;
  }

  /**
   * Add member to vault
   */
  async addMember(vaultId: string, requestorId: string, memberAddress: string, role: VaultRole) {
    // Verify requestor has admin role
    await this.requireRole(vaultId, requestorId, VaultRole.ADMIN);

    // Find or create user
    let user = await prisma.user.findUnique({
      where: { address: memberAddress },
    });

    if (!user) {
      user = await prisma.user.create({
        data: { address: memberAddress },
      });
    }

    // Add to vault
    const member = await prisma.vaultMember.create({
      data: {
        vaultId,
        userId: user.id,
        role,
        addedBy: requestorId,
      },
    });

    // Add member on-chain
    const vault = await this.getVaultById(vaultId);
    const vaultContract = getVaultContract(vault.contractAddress);

    const roleEnum = { VIEWER: 1, TRADER: 2, ADMIN: 3 }[role];
    const tx = await vaultContract.addMember(memberAddress, roleEnum);
    await tx.wait();

    // Log audit
    await this.logAudit(vaultId, requestorId, "MEMBER_ADDED", {
      memberAddress,
      role,
    });

    return member;
  }

  /**
   * Deposit NFT into vault
   */
  async depositNFT(
    vaultId: string,
    userId: string,
    nftContract: string,
    tokenId: string,
    domainName?: string
  ) {
    // Verify user has trader or admin role
    await this.requireRole(vaultId, userId, VaultRole.TRADER);

    const vault = await this.getVaultById(vaultId);
    const vaultContract = getVaultContract(vault.contractAddress);

    // Deposit on-chain (user must have approved vault first)
    const tx = await vaultContract.depositNFT(nftContract, tokenId);
    const receipt = await tx.wait();

    // Store in database
    const holding = await prisma.vaultHolding.create({
      data: {
        vaultId,
        nftContract,
        tokenId,
        domainName,
        depositedBy: userId,
      },
    });

    // Log audit
    await this.logAudit(vaultId, userId, "NFT_DEPOSITED", {
      nftContract,
      tokenId,
      domainName,
      txHash: receipt.hash,
    });

    return holding;
  }

  /**
   * Get vault holdings
   */
  async getVaultHoldings(vaultId: string) {
    return await prisma.vaultHolding.findMany({
      where: { vaultId },
      orderBy: { depositedAt: "desc" },
    });
  }

  /**
   * Check user role in vault
   */
  async getUserRole(vaultId: string, userId: string): Promise<VaultRole | null> {
    const member = await prisma.vaultMember.findUnique({
      where: {
        vaultId_userId: {
          vaultId,
          userId,
        },
      },
    });

    return member?.role || null;
  }

  /**
   * Require specific role or throw error
   */
  async requireRole(vaultId: string, userId: string, minRole: VaultRole) {
    const userRole = await this.getUserRole(vaultId, userId);

    const roleHierarchy = {
      [VaultRole.VIEWER]: 1,
      [VaultRole.TRADER]: 2,
      [VaultRole.ADMIN]: 3,
    };

    if (!userRole || roleHierarchy[userRole] < roleHierarchy[minRole]) {
      throw new Error("Insufficient permissions");
    }
  }

  /**
   * Log audit trail
   */
  private async logAudit(
    vaultId: string,
    userId: string,
    action: string,
    details: any,
    txHash?: string
  ) {
    await prisma.auditLog.create({
      data: {
        vaultId,
        userId,
        action,
        details,
        txHash,
      },
    });
  }
}

export default new VaultService();
