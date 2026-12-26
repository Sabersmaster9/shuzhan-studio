import type { Prisma } from "@prisma/client";
import { edition, initialCatalog } from "@/domain/studio";
import { db } from "./db";
export async function currentEdition(tx: Prisma.TransactionClient = db) {
  const entry = await tx.studioEdition.findFirst({
    orderBy: { version: "desc" },
  });
  return entry
    ? { version: entry.version, data: edition.parse(entry.data) }
    : { version: 0, data: initialCatalog };
}
