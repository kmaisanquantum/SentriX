import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { listAdapters } from "@/modules/integrations";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [
    companiesByStatus,
    userCount,
    customerCount,
    siteCount,
    subsByStatus,
    plans,
    recentAudit,
    integrationConfigs,
  ] = await Promise.all([
    prisma.company.groupBy({ by: ["status"], _count: { _all: true }, where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.customer.count({ where: { deletedAt: null } }),
    prisma.site.count({ where: { deletedAt: null } }),
    prisma.subscription.groupBy({ by: ["status"], _count: { _all: true }, where: { endedAt: null } }),
    prisma.subscriptionPlan.findMany({ orderBy: { monthlyPrice: "asc" } }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { company: { select: { name: true } } },
    }),
    prisma.integrationConfiguration.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const statusCount = (s: string) => companiesByStatus.find((c) => c.status === s)?._count._all ?? 0;
  const totalCompanies = companiesByStatus.reduce((n, c) => n + c._count._all, 0);
  const subStatusCount = (s: string) => subsByStatus.find((c) => c.status === s)?._count._all ?? 0;
  const adapters = listAdapters();

  return (
    <div>
      <PageHeader title="Platform dashboard" description="Overview of tenants, usage and recent activity." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total companies" value={totalCompanies} />
        <StatCard label="Active companies" value={statusCount("ACTIVE")} />
        <StatCard label="Pending companies" value={statusCount("PENDING")} />
        <StatCard label="Suspended" value={statusCount("SUSPENDED")} />
        <StatCard label="Total users" value={userCount} />
        <StatCard label="Customers" value={customerCount} />
        <StatCard label="Sites" value={siteCount} />
        <StatCard label="Active subscriptions" value={subStatusCount("ACTIVE") + subStatusCount("TRIAL")} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Company status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(["ACTIVE", "PENDING", "SUSPENDED", "REJECTED"] as const).map((status) => {
              const count = statusCount(status);
              const total = totalCompanies;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={status}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-700">{status}</span>
                    <span className="text-slate-500">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        status === "ACTIVE"
                          ? "bg-emerald-500"
                          : status === "PENDING"
                            ? "bg-amber-500"
                            : "bg-red-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(["ACTIVE", "TRIAL", "EXPIRED", "SUSPENDED"] as const).map((status) => {
              const count = subStatusCount(status);
              const total = subsByStatus.reduce((n, c) => n + c._count._all, 0);
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={status}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-700">{status}</span>
                    <span className="text-slate-500">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        status === "ACTIVE" ? "bg-brand-600" : status === "TRIAL" ? "bg-blue-400" : "bg-amber-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Integration status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {integrationConfigs.length === 0 ? (
              <p className="text-sm text-slate-500">No company has configured an integration.</p>
            ) : (
              integrationConfigs.map((row) => (
                <div key={row.status} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{row.status.replace(/_/g, " ")}</span>
                  <span className="text-slate-500">{row._count._all}</span>
                </div>
              ))
            )}
            <p className="pt-1 text-xs text-slate-400">Phase 1 ships adapters as placeholders only.</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Subscription overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {plans.map((plan) => (
              <div key={plan.id} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">
                  {plan.name} <span className="text-slate-400">({plan.maxUsers}/{plan.maxCustomers}/{plan.maxSites})</span>
                </span>
                <span className="text-slate-500">
                  {plan.active ? <Badge tone="green">active</Badge> : <Badge tone="slate">inactive</Badge>}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Integration overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {adapters.map((adapter) => (
              <div key={adapter.key} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{adapter.name}</span>
                <Badge tone="slate">Placeholder — Coming soon</Badge>
              </div>
            ))}
            <p className="pt-1 text-xs text-slate-400">
              {integrationConfigs.length === 0
                ? "No company has configured an integration."
                : `${integrationConfigs.reduce((n, c) => n + c._count._all, 0)} configuration records (none connected in Phase 1).`}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Recent activity</CardTitle>
          <Link href="/admin/audit" className="text-sm text-brand-600 hover:underline">
            View audit log
          </Link>
        </CardHeader>
        <CardContent>
          {recentAudit.length === 0 ? (
            <p className="text-sm text-slate-500">No activity yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentAudit.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-700">
                    <span className="font-medium">{entry.action}</span>
                    {entry.company?.name ? <span className="text-slate-400"> · {entry.company.name}</span> : null}
                  </span>
                  <span className="text-xs text-slate-400">{formatDateTime(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
