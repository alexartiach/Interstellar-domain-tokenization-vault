import { PrismaClient } from "@prisma/client";
import { logger } from "./logger";

const prisma = new PrismaClient({
  log: [
    { level: "query", emit: "event" },
    { level: "error", emit: "stdout" },
    { level: "warn", emit: "stdout" },
  ],
});

// Log queries in development
if (process.env.NODE_ENV !== "production") {
  prisma.$on("query" as never, (e: any) => {
    logger.debug(`Query: ${e.query}`);
    logger.debug(`Duration: ${e.duration}ms`);
  });
}

// Test connection
prisma.$connect()
  .then(() => logger.info("✅ Database connected"))
  .catch((err) => logger.error("❌ Database connection failed:", err));

export default prisma;
