import Link from "next/link";
import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { companyNotificationWhere } from "@/lib/notifications";
import { limitsOverview, LIMIT_LABEL, type LimitKind } from "@/lib/subscription";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { StatusBadge, DemoBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { listAdapters } from "@/modules/integrations";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WorkspaceDashboard() {
  const actor = await requireTenant();
  const scope = scoped(actor);
  const companyId = scope.companyId;

  const [
    userCount,
    customerCount,
    siteCount,
    activeSites,
    reportCount,
    incidentCount,
    notifications,
    audit,
    limits,
    company,
    integrationConfigs,
  ] = await Promise.all([
    prisma.companyMembership.count({ where: { companyId, user: { deletedAt: null } } }),
    prisma.customer.count({ where: { companyId, deletedAt: null } }),
    prisma.site.count({ where: { companyId, deletedAt: null } }),
    prisma.site.count({ where: { companyId, deletedAt: null, status: "ACTIVE" } }),
    prisma.report.count({ where: { companyId, deletedAt: null } }),
    prisma.incident.count({ where: { companyId, deletedAt: null } }),
    prisma.notification.findMany({
      where: companyNotificationWhere(companyId, actor.userId),
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    actor.permissions.includes("audit:read")
      ? prisma.auditLog.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, take: 6 })
      : Promise.resolve([]),
    limitsOverview(companyId),
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.integrationConfiguration.findMany({
      where: { companyId },
      include: { integration: { select: { key: true } } },
    }),
  ]);

  const adapters = listAdapters();
  const integrationStatus = new Map(
    integrationConfigs.map((config) => [config.integration.key, config.status]),
  );
  const isDemo = actor.isDemo;
  const modules = limits.subscription?.plan.modules ?? [];
  const perms = actor.permissions;

  return (
    <div>
      <PageHeader
        title={`Welcome, ${actor.name.split(" ")[0]}`}
        description={company ? `${company.name} · ${company.country}` : "Company workspace"}
        actions={isDemo ? <DemoBadge /> : null}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Users" value={userCount} hint={perms.includes("subscriptions:read") && limits.max.users ? `of ${limits.max.users} seats` : undefined} />
        <StatCard label="Customers" value={customerCount} hint={perms.includes("subscriptions:read") && limits.max.customers ? `of ${limits.max.customers}` : undefined} />
        <StatCard label="Sites" value={siteCount} hint={`${activeSites} active`} />
        <StatCard label="Reports" value={reportCount} hint="Customer reports" />
        <StatCard label="Incidents" value={incidentCount} hint="Recorded incidents" />
        {perms.includes("subscriptions:read") ? (
          <StatCard
            label="Subscription"
            value={limits.subscription ? limits.subscription.plan.name : "None"}
            hint={limits.subscription ? `${limits.subscription.status} · renews ${formatDate(limits.subscription.renewsAt)}` : "No active plan"}
          />
        ) : null}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {perms.includes("subscriptions:read") ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Plan usage</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {limits.subscription ? (
                (["users", "customers", "sites"] as LimitKind[]).map((kind) => {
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
                })
              ) : (
                <EmptyState
                  title="No active subscription"
                  description="Your company has no active plan. Contact platform support to activate a subscription."
                />
              )}
              <div className="pt-1">
                <Link href="/app/subscription" className="text-sm font-medium text-brand-600 hover:underline">
                  View subscription &amp; history →
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Company</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              <p>{company?.description || "No company description yet."}</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {adapters.map((adapter) => (
              <div key={adapter.key} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{adapter.name}</span>
                <StatusBadge status={integrationStatus.get(adapter.key) ?? "NOT_CONFIGURED"} />
              </div>
            ))}
            <div className="pt-1">
              {perms.includes("integrations:read") && modules.includes("integrations") ? (
                <Link href="/app/integrations" className="text-sm font-medium text-brand-600 hover:underline">
                  Integration directory →
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{n.title}</p>
                    {n.body ? <p className="text-xs text-slate-500">{n.body}</p> : null}
                  </div>
                  <span className="whitespace-nowrap text-xs text-slate-400">{formatDate(n.createdAt)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {actor.permissions.includes("audit:read") ? (
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {audit.length === 0 ? (
                <p className="text-sm text-slate-500">No activity recorded yet.</p>
              ) : (
                audit.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-700">{a.action}</span>
                    <span className="whitespace-nowrap text-xs text-slate-400">{formatDateTime(a.createdAt)}</span>
                  </div>
                ))
              )}
              <div className="pt-1">
                <Link href="/app/audit" className="text-sm font-medium text-brand-600 hover:underline">
                  Full audit log →
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Company</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              <p>{company?.description || "No company description yet."}</p>
              {limits.subscription ? (
                <p className="mt-2 text-slate-500">
                  Current plan price: {formatMoney(limits.subscription.plan.monthlyPrice)} / month
                </p>
              ) : null}
            </CardContent>
          </Card>
        )}
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Quick actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ...(perms.includes("customers:read") && modules.includes("customers")
                ? [{ href: "/app/customers", label: "Manage customers", hint: "Register and assign customer accounts" }]
                : []),
              ...(perms.includes("sites:read") && modules.includes("sites")
                ? [{ href: "/app/sites", label: "Manage protected sites", hint: "Add sites and map their locations" }]
                : []),
              ...(perms.includes("users:read")
                ? [{ href: "/app/users", label: "Invite team members", hint: "Add users and assign roles" }]
                : []),
              ...(perms.includes("company:read")
                ? [{ href: "/app/settings", label: "Company profile", hint: "Update details and logo" }]
                : []),
              ...(perms.includes("reports:read") && modules.includes("reports")
                ? [{ href: "/app/reports", label: "Customer reports", hint: "Create and share reports" }]
                : []),
              ...(perms.includes("incidents:read") && modules.includes("incidents")
                ? [{ href: "/app/incidents", label: "Incidents", hint: "Record and share incidents" }]
                : []),
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="rounded-lg border border-slate-200 px-4 py-3 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                <p className="text-sm font-medium text-slate-900">{action.label}</p>
                <p className="mt-0.5 text-xs text-slate-500">{action.hint}</p>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
