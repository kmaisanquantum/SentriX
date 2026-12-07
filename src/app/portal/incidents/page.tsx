import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Shared incidents — Customer Portal" };

const SEVERITY_TONE: Record<string, "slate" | "blue" | "amber" | "red"> = {
  LOW: "slate",
  MEDIUM: "blue",
  HIGH: "amber",
  CRITICAL: "red",
};

export default async function PortalIncidentsPage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const incidents = await prisma.incident.findMany({
    where: {
      companyId: scope.companyId,
      customerId: { in: scope.customerIds },
      sharedWithCustomer: true,
      deletedAt: null,
    },
    include: { customer: { select: { name: true } }, site: { select: { name: true } } },
    orderBy: { occurredAt: "desc" },
  });

  return (
    <>
      <PageHeader title="Shared incidents" description="Incidents your security provider has shared with you." />

      <Card>
        {incidents.length === 0 ? (
          <EmptyState title="No shared incidents" description="Incidents shared with you will appear here." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Incident</TH>
                  <TH>Company</TH>
                  <TH>Site</TH>
                  <TH>Severity</TH>
                  <TH>Status</TH>
                  <TH>Occurred</TH>
                </TR>
              </THead>
              <TBody>
                {incidents.map((incident) => (
                  <TR key={incident.id}>
                    <TD>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{incident.title}</span>
                        {incident.isDemo ? <DemoBadge /> : null}
                      </div>
                      {incident.description ? (
                        <p className="max-w-xl text-xs text-slate-500">{incident.description}</p>
                      ) : null}
                    </TD>
                    <TD>{incident.customer.name}</TD>
                    <TD className="text-slate-500">{incident.site?.name ?? "—"}</TD>
                    <TD>
                      <Badge tone={SEVERITY_TONE[incident.severity] ?? "slate"}>{incident.severity}</Badge>
                    </TD>
                    <TD>
                      <Badge tone="slate">{incident.status}</Badge>
                    </TD>
                    <TD className="text-slate-500">{formatDateTime(incident.occurredAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </>
  );
}
