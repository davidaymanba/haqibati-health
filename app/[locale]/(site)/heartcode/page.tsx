import { FamilyPage, familyMetadata } from "@/components/site/family-page";
import { getProducts } from "@/lib/data/catalog";

export const generateMetadata = () => familyMetadata("heartcode");

export default async function Page() {
  const videos = await getProducts({ family: "video" });
  return <FamilyPage page="heartcode" products={videos.filter((p) => p.slug === "heartcode")} />;
}
