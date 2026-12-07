import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { DemoBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Reports — Customer Portal" };

export default async function PortalReportsPage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const reports = await prisma.report.findMany({
    where: {
      companyId: scope.companyId,
      customerId: { in: scope.customerIds },
      sharedWithCustomer: true,
      deletedAt: null,
    },
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader title="Reports" description="Reports your security provider has shared with you." />

      <Card>
        {reports.length === 0 ? (
          <EmptyState title="No reports yet" description="Shared reports will appear here." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Report</TH>
                  <TH>Company</TH>
                  <TH>Period</TH>
                  <TH>Shared</TH>
                </TR>
              </THead>
              <TBody>
                {reports.map((report) => (
                  <TR key={report.id}>
                    <TD>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{report.title}</span>
                        {report.isDemo ? <DemoBadge /> : null}
                      </div>
                      {report.summary ? <p className="max-w-xl text-xs text-slate-500">{report.summary}</p> : null}
                    </TD>
                    <TD>{report.customer.name}</TD>
                    <TD className="text-slate-500">
                      {formatDate(report.periodStart)} – {formatDate(report.periodEnd)}
                    </TD>
                    <TD className="text-slate-500">{formatDate(report.createdAt)}</TD>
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
