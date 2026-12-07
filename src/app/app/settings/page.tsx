import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBadge, StatusBadge } from "@/components/ui/badge";
import { Alert, EmptyState } from "@/components/ui/empty-state";
import { CompanySettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function CompanySettingsPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("company:read")) {
    return (
      <div>
        <PageHeader title="Company settings" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view company settings." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  const company = await prisma.company.findUniqueOrThrow({ where: { id: scope.companyId } });
  const canWrite = actor.permissions.includes("company:write");

  return (
    <div>
      <PageHeader
        title="Company settings"
        description="Contact details and workspace preferences."
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={company.status} />
            {company.isDemo ? <DemoBadge /> : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Contact &amp; communication</CardTitle>
          </CardHeader>
          <CardContent>
            {canWrite ? (
              <CompanySettingsForm
                defaults={{ email: company.email, phone: company.phone ?? "", website: company.website ?? "" }}
              />
            ) : (
              <p className="text-sm text-slate-500">You do not have permission to edit these settings.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workspace</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-slate-400">Company ID</p>
              <p className="break-all text-slate-700">{company.id}</p>
            </div>
            <div>
              <p className="text-slate-400">Slug</p>
              <p className="text-slate-700">/{company.slug}</p>
            </div>
            <div>
              <p className="text-slate-400">Status</p>
              <StatusBadge status={company.status} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Notification preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert tone="info" title="Coming soon">
            Per-user notification preferences (email digests, incident alerts) are not available in
            Phase 1. Company-wide announcements are delivered to the Notifications page.
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
