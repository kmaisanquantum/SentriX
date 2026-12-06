import { requirePortal } from "@/lib/tenant";
import { Card } from "@/components/ui/card";
import { ComingSoon } from "@/components/ui/empty-state";

export const metadata = { title: "Reports — Customer Portal" };

export default async function PortalReportsPage() {
  await requirePortal();

  return (
    <Card>
      <ComingSoon
        title="Reports"
        description="Reporting will be available in a future phase. No report data exists in Phase 1."
      />
    </Card>
  );
}
