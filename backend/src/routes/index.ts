import { Router } from "express";
import vaultRoutes from "./vault.routes";
import proposalRoutes from "./proposal.routes";
import authRoutes from "./auth.routes";
import analyticsRoutes from "./analytics.routes";
import rebalancingRoutes from "./rebalancing.routes";
import kycRoutes from "./kyc.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/vaults", vaultRoutes);
router.use("/proposals", proposalRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/rebalancing", rebalancingRoutes);
router.use("/kyc", kycRoutes);

export default router;
