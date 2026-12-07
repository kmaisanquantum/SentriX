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
import { formatDateTime } from "@/lib/utils";
import { deleteIncidentAction } from "../actions";
import { IncidentCreateForm } from "./incident-create-form";
import { IncidentShareButton, IncidentStatusSelect } from "./incident-actions";

export const dynamic = "force-dynamic";

const SEVERITY_TONE: Record<string, "slate" | "blue" | "amber" | "red"> = {
  LOW: "slate",
  MEDIUM: "blue",
  HIGH: "amber",
  CRITICAL: "red",
};

export default async function IncidentsPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("incidents:read")) {
    return (
      <div>
        <PageHeader title="Incidents" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view incidents." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  if (!(await hasModule(scope.companyId, "incidents"))) {
    return (
      <div>
        <PageHeader title="Incidents" />
        <Card>
          <CardContent>
            <EmptyState
              title="Incidents are not included in your plan"
              description="Upgrade your subscription to record and share incidents."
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
  const canWrite = actor.permissions.includes("incidents:write");

  const [incidents, customers, sites] = await Promise.all([
    prisma.incident.findMany({
      where: { companyId: scope.companyId, deletedAt: null },
      include: { customer: { select: { name: true } }, site: { select: { name: true } } },
      orderBy: { occurredAt: "desc" },
    }),
    prisma.customer.findMany({
      where: { companyId: scope.companyId, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.site.findMany({
      where: { companyId: scope.companyId, deletedAt: null },
      select: { id: true, name: true, customerId: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Incidents"
        description="Record operational incidents and choose which ones are visible to the customer."
      />

      {canWrite ? (
        customers.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>New incident</CardTitle>
            </CardHeader>
            <CardContent>
              <IncidentCreateForm customers={customers} sites={sites} />
            </CardContent>
          </Card>
        ) : (
          <Card className="mb-6">
            <CardContent>
              <EmptyState title="Add a customer first" description="Incidents belong to a customer." />
            </CardContent>
          </Card>
        )
      ) : null}

      <Card>
        {incidents.length === 0 ? (
          <EmptyState title="No incidents" description="Incidents you record will appear here." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Incident</TH>
                  <TH>Customer</TH>
                  <TH>Severity</TH>
                  <TH>Status</TH>
                  <TH>Occurred</TH>
                  <TH>Shared</TH>
                  <TH className="text-right">Actions</TH>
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
                      <p className="text-xs text-slate-400">
                        {incident.site?.name ?? "No specific site"}
                      </p>
                    </TD>
                    <TD>{incident.customer.name}</TD>
                    <TD>
                      <Badge tone={SEVERITY_TONE[incident.severity] ?? "slate"}>{incident.severity}</Badge>
                    </TD>
                    <TD>
                      {canWrite ? (
                        <IncidentStatusSelect id={incident.id} status={incident.status} />
                      ) : (
                        <Badge tone="slate">{incident.status}</Badge>
                      )}
                    </TD>
                    <TD className="text-slate-500">{formatDateTime(incident.occurredAt)}</TD>
                    <TD>
                      <Badge tone={incident.sharedWithCustomer ? "green" : "slate"}>
                        {incident.sharedWithCustomer ? "Shared" : "Private"}
                      </Badge>
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        {canWrite ? (
                          <>
                            <IncidentShareButton id={incident.id} shared={incident.sharedWithCustomer} />
                            <ConfirmButton
                              label="Delete"
                              title={`Delete ${incident.title}?`}
                              description="This soft-deletes the incident and removes it from the customer portal."
                              confirmLabel="Delete"
                              variant="destructive"
                              size="sm"
                              action={deleteIncidentAction}
                              fields={{ id: incident.id }}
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
