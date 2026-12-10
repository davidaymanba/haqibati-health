import { PendingPage, pendingMetadata } from "@/components/site/pending-page";

// TODO(Phase 4): real cart / checkout.
export const generateMetadata = () => pendingMetadata("failedTitle");

export default function Page() {
  return <PendingPage titleKey="failedTitle" />;
}
