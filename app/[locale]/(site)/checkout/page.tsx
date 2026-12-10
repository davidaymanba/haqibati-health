import { PendingPage, pendingMetadata } from "@/components/site/pending-page";

// TODO(Phase 4): real cart / checkout.
export const generateMetadata = () => pendingMetadata("checkoutTitle");

export default function Page() {
  return <PendingPage titleKey="checkoutTitle" />;
}
