import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { limitsOverview, LIMIT_LABEL, type LimitKind } from "@/lib/subscription";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, Alert } from "@/components/ui/empty-state";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("subscriptions:read")) {
    return (
      <div>
        <PageHeader title="Subscription" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view subscription information." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);

  const [limits, history] = await Promise.all([
    limitsOverview(scope.companyId),
    prisma.subscription.findMany({
      where: { companyId: scope.companyId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="Subscription" description="Your current plan, usage limits and billing history." />

      {limits.subscription ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Current plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-lg font-semibold text-slate-900">{limits.subscription.plan.name}</p>
              <p className="text-slate-500">{limits.subscription.plan.description}</p>
              <p className="text-slate-700">{formatMoney(limits.subscription.plan.monthlyPrice)} / month</p>
              <div className="flex items-center gap-2">
                <StatusBadge status={limits.subscription.status} />
                <span className="text-xs text-slate-500">renews {formatDate(limits.subscription.renewsAt)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Usage &amp; limits</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {(["users", "customers", "sites"] as LimitKind[]).map((kind) => {
                const used = limits.current[kind];
                const max = limits.max[kind];
                const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
                return (
                  <div key={kind}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="capitalize text-slate-700">{LIMIT_LABEL[kind]}</span>
                      <span className="text-slate-500">
                        {used} / {max}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-brand-600"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <Alert tone="info">
                Need a higher limit? Contact platform support to upgrade your plan.
              </Alert>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent>
            <EmptyState
              title="No active subscription"
              description="Your company has no active plan yet. Contact platform support to activate a subscription."
            />
          </CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {history.length === 0 ? (
            <EmptyState title="No history" description="Changes to your subscription will appear here." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Plan</TH>
                  <TH>Status</TH>
                  <TH>Started</TH>
                  <TH>Renews</TH>
                  <TH>Ended</TH>
                  <TH>Price</TH>
                </TR>
              </THead>
              <TBody>
                {history.map((sub) => (
                  <TR key={sub.id}>
                    <TD>{sub.plan.name}</TD>
                    <TD>
                      <StatusBadge status={sub.status} />
                    </TD>
                    <TD className="text-slate-500">{formatDate(sub.startsAt)}</TD>
                    <TD className="text-slate-500">{formatDate(sub.renewsAt)}</TD>
                    <TD className="text-slate-500">{formatDate(sub.endedAt)}</TD>
                    <TD>{formatMoney(sub.plan.monthlyPrice)}/mo</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
