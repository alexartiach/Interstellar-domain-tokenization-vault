import { Router } from "express";
import { body, param, query } from "express-validator";
import proposalService from "../services/proposal.service";
import { AuthRequest } from "../middleware/auth";
import { ProposalStatus } from "@prisma/client";

const router = Router();

/**
 * POST /api/v1/proposals/withdraw
 * Create withdrawal proposal
 */
router.post(
  "/withdraw",
  [
    body("vaultId").isUUID(),
    body("nftContract").isEthereumAddress(),
    body("tokenId").notEmpty(),
    body("targetAddress").isEthereumAddress(),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const userId = req.user?.id || "default-user-id";
      const { vaultId, nftContract, tokenId, targetAddress } = req.body;

      const proposal = await proposalService.createWithdrawalProposal(
        vaultId,
        userId,
        nftContract,
        tokenId,
        targetAddress
      );

      res.status(201).json({
        success: true,
        data: proposal,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/proposals/:id/approve
 * Approve a proposal
 */
router.post(
  "/:id/approve",
  [param("id").isUUID()],
  async (req: AuthRequest, res, next) => {
    try {
      const userId = req.user?.id || "default-user-id";

      const approval = await proposalService.approveProposal(req.params.id, userId);

      res.json({
        success: true,
        data: approval,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/proposals/vault/:vaultId
 * Get proposals for a vault
 */
router.get(
  "/vault/:vaultId",
  [param("vaultId").isUUID(), query("status").optional().isIn(Object.values(ProposalStatus))],
  async (req, res, next) => {
    try {
      const { vaultId } = req.params;
      const status = req.query.status as ProposalStatus | undefined;

      const proposals = await proposalService.getVaultProposals(vaultId, status);

      res.json({
        success: true,
        data: proposals,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/proposals/pending
 * Get pending proposals for authenticated user
 */
router.get("/pending", async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user?.id || "default-user-id";

    const proposals = await proposalService.getUserPendingProposals(userId);

    res.json({
      success: true,
      data: proposals,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
