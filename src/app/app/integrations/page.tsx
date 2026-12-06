import { requireTenant } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { listAdapters, getAdapter } from "@/modules/integrations";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  await requireTenant();

  const catalogue = await prisma.integration.findMany({ orderBy: { name: "asc" } });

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
          return (
            <Card key={integration.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle>{integration.name}</CardTitle>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone="slate">Coming soon</Badge>
                    <StatusBadge status="NOT_CONFIGURED" />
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
                <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  Adapter: {adapter ? adapter.key : "not registered"} · {adapter?.implemented ? "available" : "placeholder"}
                </p>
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
