import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "./errorHandler";
import prisma from "../config/database";

export interface AuthRequest extends Request {
  user?: {
    id: string;
    address: string;
  };
}

/**
 * Authenticate JWT token
 */
export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      throw new AppError("Authentication required", 401);
    }

    const secret = process.env.JWT_SECRET || "dev-secret";
    const decoded = jwt.verify(token, secret) as any;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });

    if (!user) {
      throw new AppError("User not found", 401);
    }

    req.user = {
      id: user.id,
      address: user.address,
    };

    next();
  } catch (error) {
    next(new AppError("Invalid authentication token", 401));
  }
};

/**
 * Generate JWT token
 */
export const generateToken = (userId: string): string => {
  const secret = process.env.JWT_SECRET || "dev-secret";
  const expiration = process.env.JWT_EXPIRATION || "7d";

  return jwt.sign({ userId }, secret, { expiresIn: expiration });
};
