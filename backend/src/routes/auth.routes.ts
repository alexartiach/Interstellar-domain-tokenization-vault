import { Router } from "express";
import { body } from "express-validator";
import prisma from "../config/database";
import { generateToken } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

const router = Router();

/**
 * POST /api/v1/auth/login
 * Authenticate user (simplified for MVP - use signature verification in production)
 */
router.post(
  "/login",
  [body("address").isEthereumAddress()],
  async (req, res, next) => {
    try {
      const { address } = req.body;

      // Find or create user
      let user = await prisma.user.findUnique({
        where: { address: address.toLowerCase() },
      });

      if (!user) {
        user = await prisma.user.create({
          data: { address: address.toLowerCase() },
        });
      }

      // Generate JWT
      const token = generateToken(user.id);

      res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            address: user.address,
            kycStatus: user.kycStatus,
          },
          token,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/auth/profile
 * Get authenticated user profile
 */
router.get("/profile", async (req, res, next) => {
  try {
    // This would use authenticate middleware in production
    res.json({
      success: true,
      message: "Profile endpoint - implement with authenticate middleware",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
