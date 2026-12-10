import { FamilyPage, familyMetadata } from "@/components/site/family-page";
import { getProducts } from "@/lib/data/catalog";

export const generateMetadata = () => familyMetadata("jadah");

export default async function JadahPage() {
  return <FamilyPage page="jadah" products={await getProducts({ family: "jadah" })} />;
}
