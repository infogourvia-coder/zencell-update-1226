import { prismadb } from "@/lib/prisma";

/**
 * Runs a multi-step database mutation inside a real Prisma interactive transaction
 * when supported by the client, or passes the client directly in lightweight unit-test mocks.
 */
export async function runInTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
  const db = prismadb as any;
  if (typeof db.$transaction === "function") {
    return db.$transaction(async (tx: any) => fn(tx));
  }
  return fn(db);
}
