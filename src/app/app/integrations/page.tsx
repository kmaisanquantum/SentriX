import { requireTenant } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { hasModule } from "@/lib/subscription";
import Link from "next/link";
import { listAdapters, getAdapter } from "@/modules/integrations";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Alert, EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("integrations:read")) {
    return (
      <div>
        <PageHeader title="Integrations" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view integrations." />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!(await hasModule(actor.companyId!, "integrations"))) {
    return (
      <div>
        <PageHeader title="Integrations" />
        <Card>
          <CardContent>
            <EmptyState
              title="Integrations are not included in your plan"
              description="Upgrade your subscription to access the integration directory."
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

  const [catalogue, configs] = await Promise.all([
    prisma.integration.findMany({ orderBy: { name: "asc" } }),
    prisma.integrationConfiguration.findMany({ where: { companyId: actor.companyId! } }),
  ]);
  const configByIntegration = new Map(configs.map((config) => [config.integrationId, config]));

  return (
    <div>
      <PageHeader title="Integrations" description="Connect SentriX to your existing systems." />

      <div className="mb-6">
        <Alert tone="info" title="Coming soon">
          All integrations are placeholders in Phase 1. No integration can be configured or shown as
          &ldquo;Connected&rdquo; yet — they arrive in a later phase.
        </Alert>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {catalogue.map((integration) => {
          const adapter = getAdapter(integration.key);
          const config = configByIntegration.get(integration.id);
          return (
            <Card key={integration.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle>{integration.name}</CardTitle>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone="slate">Coming soon</Badge>
                    <StatusBadge status={config?.status ?? "NOT_CONFIGURED"} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-600">{integration.description}</p>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="uppercase tracking-wide">{integration.category}</span>
                  {integration.docsUrl ? (
                    <a href={integration.docsUrl} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                      Documentation
                    </a>
                  ) : null}
                </div>
                <div className="space-y-1 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  <p>Configuration: {config ? config.status.replace(/_/g, " ") : "Not configured"}</p>
                  <p>Last connection check: {config?.lastCheckedAt ? formatDateTime(config.lastCheckedAt) : "Never"}</p>
                  <p>
                    Adapter: {adapter ? adapter.key : "not registered"} ·{" "}
                    {adapter?.implemented ? "available" : "placeholder"}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {catalogue.length === 0
          ? listAdapters().map((adapter) => (
              <Card key={adapter.key}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{adapter.name}</CardTitle>
                    <Badge tone="slate">Coming soon</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <StatusBadge status="NOT_CONFIGURED" />
                </CardContent>
              </Card>
            ))
          : null}
      </div>
    </div>
  );
}
