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
  const subStatusCount = (s: string) => subsByStatus.find((c) => c.status === s)?._count._all ?? 0;
  const adapters = listAdapters();

  return (
    <div>
      <PageHeader title="Platform dashboard" description="Overview of tenants, usage and recent activity." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending companies" value={statusCount("PENDING")} />
        <StatCard label="Active companies" value={statusCount("ACTIVE")} />
        <StatCard label="Suspended" value={statusCount("SUSPENDED")} />
        <StatCard label="Total users" value={userCount} />
        <StatCard label="Customers" value={customerCount} />
        <StatCard label="Sites" value={siteCount} />
        <StatCard label="Active subscriptions" value={subStatusCount("ACTIVE") + subStatusCount("TRIAL")} />
        <StatCard label="Trials" value={subStatusCount("TRIAL")} />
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
