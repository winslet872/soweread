// Shared PrismaClient factory for Node scripts (seed, imports, growth jobs).
//
// The schema uses the Rust-free client (`engineType = "client"`) so the same
// generated client runs on Cloudflare Workers. That client cannot open a
// connection by itself: every PrismaClient needs a driver adapter. Scripts get
// the same Neon adapter the app uses, reading DATABASE_URL as before.
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

export function createPrismaClient(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set; cannot create a Prisma client.");
  }
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
}
