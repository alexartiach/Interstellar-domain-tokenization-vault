import { Router } from "express";
import vaultRoutes from "./vault.routes";
import proposalRoutes from "./proposal.routes";
import authRoutes from "./auth.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/vaults", vaultRoutes);
router.use("/proposals", proposalRoutes);

export default router;
