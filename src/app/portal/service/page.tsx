import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Service — Customer Portal" };

export default async function PortalServicePage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const company = await prisma.company.findUnique({
    where: { id: scope.companyId },
    select: { name: true, email: true, phone: true, website: true },
  });

  const subscription = await prisma.subscription.findFirst({
    where: { companyId: scope.companyId, status: { in: ["TRIAL", "ACTIVE"] } },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader title="Service" description="Your security provider and current service plan." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your security provider</CardTitle>
            <CardDescription>Contact details for your provider.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Name</p>
              <p className="mt-0.5 text-slate-900">{company?.name ?? actor.companyName ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</p>
              <p className="mt-0.5 text-slate-900">{company?.email ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Phone</p>
              <p className="mt-0.5 text-slate-900">{company?.phone ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Website</p>
              <p className="mt-0.5 text-slate-900">{company?.website ?? "—"}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Current plan</CardTitle>
            <CardDescription>The plan your provider has assigned to you.</CardDescription>
          </CardHeader>
          <CardContent>
            {subscription ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <p className="text-lg font-semibold text-slate-900">{subscription.plan.name}</p>
                  <StatusBadge status={subscription.status} />
                </div>
                {subscription.plan.description ? (
                  <p className="text-sm text-slate-500">{subscription.plan.description}</p>
                ) : null}
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Modules</p>
                  {subscription.plan.modules.length === 0 ? (
                    <p className="mt-1 text-sm text-slate-500">No modules included.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {subscription.plan.modules.map((module) => (
                        <Badge key={module} tone="blue">
                          {module}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title="No active plan"
                description="Your provider has not assigned a subscription plan to your account yet."
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
