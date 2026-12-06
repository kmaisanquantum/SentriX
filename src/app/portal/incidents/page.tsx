import { requirePortal } from "@/lib/tenant";
import { Card } from "@/components/ui/card";
import { ComingSoon } from "@/components/ui/empty-state";

export const metadata = { title: "Shared incidents — Customer Portal" };

export default async function PortalIncidentsPage() {
  await requirePortal();

  return (
    <Card>
      <ComingSoon title="Shared incidents" description="Incident sharing is not part of Phase 1." />
    </Card>
  );
}
