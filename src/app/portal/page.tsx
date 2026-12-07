import Link from "next/link";
import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { companyNotificationWhere } from "@/lib/notifications";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, StatCard } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Dashboard — Customer Portal" };

const sections = [
  { href: "/portal/company", label: "My company", description: "Your business profile." },
  { href: "/portal/sites", label: "My sites", description: "Sites assigned to your account." },
  { href: "/portal/reports", label: "Reports", description: "Reports shared with you." },
  { href: "/portal/incidents", label: "Shared incidents", description: "Incidents shared with you." },
  { href: "/portal/notifications", label: "Notifications", description: "Messages from your security provider." },
  { href: "/portal/service", label: "Service", description: "Your provider and current plan." },
  { href: "/portal/profile", label: "My details", description: "Manage your contact details." },
];

export default async function PortalDashboardPage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const sites = await scope.sites();
  const recentSites = await prisma.site.findMany({
    where: { companyId: scope.companyId, deletedAt: null, customerId: { in: scope.customerIds } },
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const unreadCount = await prisma.notification.count({
    where: { ...companyNotificationWhere(scope.companyId, actor.userId), readAt: null },
  });

  const [reportCount, incidentCount, recentIncidents] = await Promise.all([
    prisma.report.count({
      where: {
        companyId: scope.companyId,
        customerId: { in: scope.customerIds },
        sharedWithCustomer: true,
        deletedAt: null,
      },
    }),
    prisma.incident.count({
      where: {
        companyId: scope.companyId,
        customerId: { in: scope.customerIds },
        sharedWithCustomer: true,
        deletedAt: null,
      },
    }),
    prisma.incident.findMany({
      where: {
        companyId: scope.companyId,
        customerId: { in: scope.customerIds },
        sharedWithCustomer: true,
        deletedAt: null,
      },
      include: { site: { select: { name: true } } },
      orderBy: { occurredAt: "desc" },
      take: 5,
    }),
  ]);

  return (
    <>
      <PageHeader title="Dashboard" description={`Welcome back, ${actor.name}.`} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="My sites" value={sites.length} hint="Sites assigned to you" />
        <StatCard label="Shared reports" value={reportCount} hint="Reports available to you" />
        <StatCard label="Shared incidents" value={incidentCount} hint="Incidents shared with you" />
        <StatCard label="Unread notifications" value={unreadCount} hint="Messages awaiting your attention" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <div>
              <CardTitle>Your sites</CardTitle>
              <CardDescription>The most recently assigned sites.</CardDescription>
            </div>
            <Link href="/portal/sites" className="text-sm font-medium text-brand-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          {recentSites.length === 0 ? (
            <EmptyState title="No sites assigned" description="No sites have been assigned to your account yet." />
          ) : (
            <CardContent className="p-0">
              <Table>
                <THead>
                  <TR>
                    <TH>Name</TH>
                    <TH>Reference</TH>
                    <TH>Customer</TH>
                    <TH>City</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {recentSites.map((site) => (
                    <TR key={site.id}>
                      <TD className="font-medium text-slate-900">{site.name}</TD>
                      <TD>{site.reference}</TD>
                      <TD>{site.customer.name}</TD>
                      <TD>{site.city ?? "—"}</TD>
                      <TD>
                        <StatusBadge status={site.status} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your security provider</CardTitle>
            <CardDescription>Who provides your security services.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-lg font-semibold text-slate-900">{actor.companyName ?? "—"}</p>
            <p className="text-sm text-slate-500">
              Contact details and your current service plan are available on the Service page.
            </p>
            <Link href="/portal/service" className="inline-block text-sm font-medium text-brand-600 hover:underline">
              View service details
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader className="flex items-center justify-between">
          <div>
            <CardTitle>Recent shared incidents</CardTitle>
            <CardDescription>The latest incidents your provider has shared with you.</CardDescription>
          </div>
          <Link href="/portal/incidents" className="text-sm font-medium text-brand-600 hover:underline">
            View all
          </Link>
        </CardHeader>
        {recentIncidents.length === 0 ? (
          <EmptyState title="No shared incidents" description="Incidents shared by your provider will appear here." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Incident</TH>
                  <TH>Site</TH>
                  <TH>Severity</TH>
                  <TH>Status</TH>
                  <TH>Occurred</TH>
                </TR>
              </THead>
              <TBody>
                {recentIncidents.map((incident) => (
                  <TR key={incident.id}>
                    <TD className="font-medium text-slate-900">{incident.title}</TD>
                    <TD>{incident.site?.name ?? "—"}</TD>
                    <TD>
                      <StatusBadge status={incident.severity} />
                    </TD>
                    <TD>
                      <StatusBadge status={incident.status} />
                    </TD>
                    <TD className="text-slate-500">{formatDate(incident.occurredAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        )}
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {sections.map((section) => (
          <Card key={section.href}>
            <CardContent>
              <Link href={section.href} className="text-sm font-semibold text-slate-900 hover:text-brand-600">
                {section.label}
              </Link>
              <p className="mt-1 text-xs text-slate-500">{section.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
