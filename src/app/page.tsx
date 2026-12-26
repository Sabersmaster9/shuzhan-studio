import { Home } from "@/features/home";
import { currentEdition } from "@/server/catalog";
import { trialCards, initialCatalog } from "@/domain/studio";
export const dynamic = "force-dynamic";
export default async function Page() {
  const { version, data } = await currentEdition().catch(() => {
    console.error(JSON.stringify({ event: "catalog_unavailable" }));
    return { version: 0, data: initialCatalog };
  });
  return <Home library={trialCards(data)} version={version} />;
}
