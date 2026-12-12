import "server-only";

import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { databaseUrlKeyForRole, type ResolvedSiteRole } from "./site-config";

/**
 * The schema uses the Rust-free client (`engineType = "client"`), so every
 * PrismaClient needs a driver adapter. The Neon adapter talks to Neon over
 * WebSockets.
 *
 * The site is a static export: the database is only read in Node, by
 * `next build` (and `next dev`), never from Cloudflare. One client per
 * connection string is reused for the whole process.
 */

function createClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
}

const globalForPrisma = globalThis as unknown as {
  prismaByUrl?: Map<string, PrismaClient>;
};

function clientFor(connectionString: string): PrismaClient {
  if (!globalForPrisma.prismaByUrl) {
    globalForPrisma.prismaByUrl = new Map();
  }

  const cached = globalForPrisma.prismaByUrl.get(connectionString);
  if (cached) return cached;

  const client = createClient(connectionString);
  globalForPrisma.prismaByUrl.set(connectionString, client);
  return client;
}

/**
 * Growth and backup must never read each other's database. When both roles live
 * in one deployment the datasource is selected per role at runtime; a role with
 * no dedicated URL falls back to DATABASE_URL, which is only safe in the
 * single-role (one Worker per site) topology.
 */
export function getPrismaForRole(role: ResolvedSiteRole): PrismaClient {
  const key = databaseUrlKeyForRole(role);
  const url = process.env[key]?.trim() || process.env.DATABASE_URL?.trim();

  if (!url) {
    throw new Error(`No database URL configured for site role "${role}" (looked at ${key}).`);
  }

  return clientFor(url);
}
