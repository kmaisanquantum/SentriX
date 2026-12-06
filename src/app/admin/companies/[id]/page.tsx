import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { DemoBadge, StatusBadge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { SubscriptionForm } from "./subscription-form";
import { approveCompanyAction, suspendCompanyAction, activateCompanyAction } from "../../actions";

export const dynamic = "force-dynamic";

export default async function CompanyDetailPage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
    include: {
      memberships: { include: { user: true, role: true } },
      customers: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      sites: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, include: { customer: true } },
      subscriptions: { include: { plan: true }, orderBy: { createdAt: "desc" } },
      _count: { select: { memberships: true, customers: true, sites: true } },
    },
  });
  if (!company) notFound();

  const plans = await prisma.subscriptionPlan.findMany({ orderBy: { monthlyPrice: "asc" } });
  const logoUrl = company.logoPath ? `/api/files/${company.logoPath}` : null;

  return (
    <div>
      <PageHeader
        title={company.name}
        description={`Registered ${formatDate(company.createdAt)} · ${company.country}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={company.status} />
            {company.isDemo ? <DemoBadge /> : null}
            <Link href="/admin/companies" className="text-sm text-brand-600 hover:underline">
              Back
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Company profile</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={`${company.name} logo`} className="h-20 w-20 rounded-lg border object-contain" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-lg border bg-slate-50 text-xs text-slate-400">
                No logo
              </div>
            )}
            <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Detail label="Contact" value={company.contactPerson} />
              <Detail label="Email" value={company.email} />
              <Detail label="Phone" value={company.phone} />
              <Detail label="Website" value={company.website} />
              <Detail label="Registration no." value={company.registrationNumber} />
              <Detail label="Province / City" value={[company.province, company.city].filter(Boolean).join(", ")} />
              <Detail label="Address" value={company.address} />
              <Detail label="Approved" value={company.approvedAt ? formatDateTime(company.approvedAt) : "—"} />
              <div className="col-span-2">
                <dt className="text-slate-400">Description</dt>
                <dd className="text-slate-700">{company.description || "—"}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {company.status === "PENDING" ? (
              <ConfirmButton
                label="Approve company"
                title={`Approve ${company.name}?`}
                description="Activates the company and its invited administrators and creates a trial subscription."
                confirmLabel="Approve"
                variant="success"
                action={approveCompanyAction}
                fields={{ companyId: company.id }}
              />
            ) : null}
            {company.status === "ACTIVE" ? (
              <ConfirmButton
                label="Suspend company"
                title={`Suspend ${company.name}?`}
                description="All users lose access immediately."
                confirmLabel="Suspend"
                variant="destructive"
                action={suspendCompanyAction}
                fields={{ companyId: company.id }}
              />
            ) : null}
            {company.status === "SUSPENDED" ? (
              <ConfirmButton
                label="Activate company"
                title={`Activate ${company.name}?`}
                description="Restores access for the company's users."
                confirmLabel="Activate"
                action={activateCompanyAction}
                fields={{ companyId: company.id }}
              />
            ) : null}
            <div className="grid grid-cols-3 gap-2 pt-2 text-center text-sm">
              <Stat label="Users" value={company._count.memberships} />
              <Stat label="Customers" value={company._count.customers} />
              <Stat label="Sites" value={company._count.sites} />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Users</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Role</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {company.memberships.map((m) => (
                  <TR key={m.id}>
                    <TD>
                      <p className="font-medium text-slate-900">{m.user.name}</p>
                      <p className="text-xs text-slate-400">{m.user.email}</p>
                    </TD>
                    <TD>{m.role.name}</TD>
                    <TD>
                      <StatusBadge status={m.user.status} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {company.subscriptions.length === 0 ? (
                <p className="text-sm text-slate-500">No subscription history yet.</p>
              ) : (
                company.subscriptions.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                    <span>
                      {sub.plan.name} · <StatusBadge status={sub.status} />
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatMoney(sub.plan.monthlyPrice)}/mo · from {formatDate(sub.startsAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <SubscriptionForm companyId={company.id} plans={plans.map((p) => ({ id: p.id, name: p.name }))} />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Customers &amp; sites</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Customers</p>
            {company.customers.length === 0 ? (
              <p className="text-sm text-slate-500">None.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {company.customers.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex justify-between">
                    <span>{c.name}</span>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Sites</p>
            {company.sites.length === 0 ? (
              <p className="text-sm text-slate-500">None.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {company.sites.slice(0, 8).map((s) => (
                  <li key={s.id} className="flex justify-between">
                    <span>
                      {s.name} <span className="text-slate-400">· {s.customer.name}</span>
                    </span>
                    <StatusBadge status={s.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-slate-400">{label}</dt>
      <dd className="text-slate-700">{value || "—"}</dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border py-2">
      <p className="text-lg font-semibold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
