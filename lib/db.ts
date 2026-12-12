import { PrismaClient } from "@prisma/client";
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
// Reuse one client per process in every environment (including Vercel functions)
// so warm invocations never open a new pool of database connections.
g.prisma = prisma;
