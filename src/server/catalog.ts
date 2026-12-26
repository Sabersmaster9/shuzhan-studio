import type { Prisma } from "@prisma/client";
import { edition, initialCatalog, type Catalog } from "@/domain/studio";
import { db } from "./db";
export async function currentEdition(tx: Prisma.TransactionClient = db) {
  const entry = await tx.studioEdition.findFirst({
    orderBy: { version: "desc" },
  });
  if (!entry) return { version: 0, data: initialCatalog };
  return { version: entry.version, data: readEdition(entry.data) };
}
export function readEdition(raw: unknown) {
  // Adapt previously published twelve-minute trials without mutating the release.
  const data = raw as Catalog | undefined;
  if (!data) return edition.parse(raw);
  return edition.parse({
    ...data,
    trials: data.trials.map((t) =>
      t.steps.length === 12
        ? { ...t, steps: ["reset", ...t.steps.slice(1, 4), "rest"] }
        : t,
    ),
  });
}
