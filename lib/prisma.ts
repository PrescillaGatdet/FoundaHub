import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Postgres (Supabase).
//
// Node (local `next dev`, `next start`): one client for the whole process,
// connecting with DATABASE_URL.
//
// Cloudflare Workers: a Worker may not reuse a socket opened by another request,
// so each request gets its own client, connecting through the Hyperdrive
// binding (which keeps the real connection pool warm next to Supabase). The
// request's ExecutionContext is the key, so pages, server actions and route
// handlers in the same request share one client.

const isWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

function createClient(connectionString: string, workers: boolean) {
  // On Workers the pool lives for one request; keep it to a single connection.
  const pool = workers ? { connectionString, max: 1 } : { connectionString };
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

const perRequest = new WeakMap<object, PrismaClient>();

function workersClient(): PrismaClient {
  const { env, ctx } = getCloudflareContext();
  const existing = perRequest.get(ctx);
  if (existing) return existing;
  const hyperdrive = (env as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
  const connectionString = hyperdrive?.connectionString ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("No database: bind HYPERDRIVE or set DATABASE_URL.");
  const client = createClient(connectionString, true);
  perRequest.set(ctx, client);
  return client;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function nodeClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set.");
    globalForPrisma.prisma = createClient(connectionString, false);
  }
  return globalForPrisma.prisma;
}

/** Resolves to the right client for the current runtime and request on every access. */
export const prisma = new Proxy({} as PrismaClient, {
  get(_, prop) {
    const client = isWorkers ? workersClient() : nodeClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
