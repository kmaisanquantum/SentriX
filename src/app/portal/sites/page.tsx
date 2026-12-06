import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "My sites — Customer Portal" };

export default async function PortalSitesPage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const sites = await prisma.site.findMany({
    where: { companyId: scope.companyId, deletedAt: null, customerId: { in: scope.customerIds } },
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader title="My sites" description="Read-only list of the sites assigned to your account." />

      <Card>
        {sites.length === 0 ? (
          <EmptyState title="No sites assigned" description="No sites have been assigned to your account yet." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Reference</TH>
                  <TH>Customer</TH>
                  <TH>City / Province</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {sites.map((site) => (
                  <TR key={site.id}>
                    <TD className="font-medium text-slate-900">{site.name}</TD>
                    <TD>{site.reference}</TD>
                    <TD>{site.customer.name}</TD>
                    <TD>{[site.city, site.province].filter(Boolean).join(", ") || "—"}</TD>
                    <TD>
                      <StatusBadge status={site.status} />
                    </TD>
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
