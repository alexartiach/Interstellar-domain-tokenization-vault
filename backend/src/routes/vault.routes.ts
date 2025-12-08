import { Router } from "express";
import { body, param } from "express-validator";
import vaultService from "../services/vault.service";
import { authenticate, AuthRequest } from "../middleware/auth";
import { VaultRole } from "@prisma/client";

const router = Router();

/**
 * POST /api/v1/vaults
 * Create a new vault
 */
router.post(
  "/",
  // authenticate, // Uncomment for production
  [
    body("name").notEmpty().trim(),
    body("description").optional().trim(),
    body("threshold").isInt({ min: 1 }),
    body("totalSigners").isInt({ min: 1 }),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const { name, description, threshold, totalSigners } = req.body;

      // For MVP, use a default user ID - replace with req.user.id in production
      const userId = req.user?.id || "default-user-id";

      const vault = await vaultService.createVault(
        userId,
        name,
        description || "",
        threshold,
        totalSigners
      );

      res.status(201).json({
        success: true,
        data: vault,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/vaults
 * Get all vaults for authenticated user
 */
router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user?.id || "default-user-id";

    const vaults = await vaultService.getUserVaults(userId);

    res.json({
      success: true,
      data: vaults,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/vaults/:id
 * Get vault details
 */
router.get("/:id", [param("id").isUUID()], async (req, res, next) => {
  try {
    const vault = await vaultService.getVaultById(req.params.id);

    res.json({
      success: true,
      data: vault,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/vaults/:id/members
 * Add member to vault
 */
router.post(
  "/:id/members",
  [
    param("id").isUUID(),
    body("address").isEthereumAddress(),
    body("role").isIn(["VIEWER", "TRADER", "ADMIN"]),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const userId = req.user?.id || "default-user-id";
      const { address, role } = req.body;

      const member = await vaultService.addMember(
        req.params.id,
        userId,
        address,
        role as VaultRole
      );

      res.status(201).json({
        success: true,
        data: member,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/vaults/:id/deposit
 * Deposit NFT into vault
 */
router.post(
  "/:id/deposit",
  [
    param("id").isUUID(),
    body("nftContract").isEthereumAddress(),
    body("tokenId").notEmpty(),
    body("domainName").optional(),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const userId = req.user?.id || "default-user-id";
      const { nftContract, tokenId, domainName } = req.body;

      const holding = await vaultService.depositNFT(
        req.params.id,
        userId,
        nftContract,
        tokenId,
        domainName
      );

      res.status(201).json({
        success: true,
        data: holding,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/vaults/:id/holdings
 * Get vault holdings
 */
router.get("/:id/holdings", [param("id").isUUID()], async (req, res, next) => {
  try {
    const holdings = await vaultService.getVaultHoldings(req.params.id);

    res.json({
      success: true,
      data: holdings,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
