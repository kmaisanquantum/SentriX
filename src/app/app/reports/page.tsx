import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { hasModule } from "@/lib/subscription";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { formatDate } from "@/lib/utils";
import { deleteReportAction } from "../actions";
import { ReportCreateForm } from "./report-create-form";
import { ReportShareButton } from "./report-share-button";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("reports:read")) {
    return (
      <div>
        <PageHeader title="Reports" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view reports." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  if (!(await hasModule(scope.companyId, "reports"))) {
    return (
      <div>
        <PageHeader title="Reports" />
        <Card>
          <CardContent>
            <EmptyState
              title="Reports are not included in your plan"
              description="Upgrade your subscription to create and share customer reports."
            />
            <p className="mt-3 text-center text-sm">
              <Link href="/app/subscription" className="text-brand-600 hover:underline">
                View plans and subscription →
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }
  const canWrite = actor.permissions.includes("reports:write");

  const [reports, customers] = await Promise.all([
    prisma.report.findMany({
      where: { companyId: scope.companyId, deletedAt: null },
      include: { customer: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.customer.findMany({
      where: { companyId: scope.companyId, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Create customer reports and control which ones appear in the customer portal."
      />

      {canWrite ? (
        customers.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>New report</CardTitle>
            </CardHeader>
            <CardContent>
              <ReportCreateForm customers={customers} />
            </CardContent>
          </Card>
        ) : (
          <Card className="mb-6">
            <CardContent>
              <EmptyState title="Add a customer first" description="Reports belong to a customer." />
            </CardContent>
          </Card>
        )
      ) : null}

      <Card>
        {reports.length === 0 ? (
          <EmptyState title="No reports" description="Reports you create will appear here." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Report</TH>
                  <TH>Customer</TH>
                  <TH>Period</TH>
                  <TH>Shared</TH>
                  <TH>Created</TH>
                  <TH className="text-right">Actions</TH>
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
                      {report.summary ? <p className="max-w-md truncate text-xs text-slate-400">{report.summary}</p> : null}
                    </TD>
                    <TD>{report.customer.name}</TD>
                    <TD className="text-slate-500">
                      {formatDate(report.periodStart)} – {formatDate(report.periodEnd)}
                    </TD>
                    <TD>
                      <Badge tone={report.sharedWithCustomer ? "green" : "slate"}>
                        {report.sharedWithCustomer ? "Shared" : "Private"}
                      </Badge>
                    </TD>
                    <TD className="text-slate-500">{formatDate(report.createdAt)}</TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        {canWrite ? (
                          <>
                            <ReportShareButton id={report.id} shared={report.sharedWithCustomer} />
                            <ConfirmButton
                              label="Delete"
                              title={`Delete ${report.title}?`}
                              description="This soft-deletes the report and removes it from the customer portal."
                              confirmLabel="Delete"
                              variant="destructive"
                              size="sm"
                              action={deleteReportAction}
                              fields={{ id: report.id }}
                            />
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">Read only</span>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
