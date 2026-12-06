import "server-only";

import { cache } from "react";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { databaseUrlKeyForRole, type ResolvedSiteRole } from "./site-config";

/**
 * The schema uses the Rust-free client (`engineType = "client"`), so every
 * PrismaClient needs a driver adapter. The Neon adapter talks to Neon over
 * WebSockets, which also keeps interactive transactions (WordPress sync) working.
 *
 * Cloudflare Workers forbid reusing a socket opened by one request in another
 * request, so on Workers a client lives for one request only: React `cache`
 * shares it within a server render, and route handlers simply get a fresh one.
 * In Node (next dev / next start) a process-wide client is reused as before.
 */
const isWorkers =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

function createClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
}

const globalForPrisma = globalThis as unknown as {
  prismaByUrl?: Map<string, PrismaClient>;
};

const perRequestClient = cache((connectionString: string) => createClient(connectionString));

function clientFor(connectionString: string): PrismaClient {
  if (isWorkers) return perRequestClient(connectionString);

  if (!globalForPrisma.prismaByUrl) {
    globalForPrisma.prismaByUrl = new Map();
  }

  const cached = globalForPrisma.prismaByUrl.get(connectionString);
  if (cached) return cached;

  const client = createClient(connectionString);
  globalForPrisma.prismaByUrl.set(connectionString, client);
  return client;
}

export function getPrisma(): PrismaClient {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not set.");
  }
  return clientFor(url);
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
