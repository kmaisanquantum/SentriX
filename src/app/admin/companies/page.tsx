import Link from "next/link";
import type { CompanyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, DemoBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Pagination, paginate } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";
import { approveCompanyAction, suspendCompanyAction, activateCompanyAction } from "../actions";

export const dynamic = "force-dynamic";

const STATUSES: CompanyStatus[] = ["PENDING", "ACTIVE", "SUSPENDED", "REJECTED"];

export default async function AdminCompaniesPage({ searchParams }: { searchParams: { status?: string; page?: string } }) {
  const { page, skip, take } = paginate(searchParams);
  const status = STATUSES.find((s) => s === searchParams.status);
  const where = { deletedAt: null, ...(status ? { status } : {}) };

  const [companies, total] = await Promise.all([
    prisma.company.findMany({
      where,
      include: { _count: { select: { memberships: true, customers: true, sites: true } } },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.company.count({ where }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / take));

  return (
    <div>
      <PageHeader title="Companies" description="Approve, suspend and activate tenant companies." />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/companies" className={`rounded-md border px-3 py-1.5 text-sm ${!status ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}>
          All
        </Link>
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/companies?status=${s}`}
            className={`rounded-md border px-3 py-1.5 text-sm ${status === s ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
          >
            {s}
          </Link>
        ))}
      </div>

      <Card>
        {companies.length === 0 ? (
          <EmptyState title="No companies" description="Companies that register will appear here for approval." />
        ) : (
          <>
            <CardContent className="p-0">
              <Table>
                <THead>
                  <TR>
                    <TH>Company</TH>
                    <TH>Status</TH>
                    <TH>Users</TH>
                    <TH>Customers</TH>
                    <TH>Sites</TH>
                    <TH>Created</TH>
                    <TH className="text-right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {companies.map((company) => (
                    <TR key={company.id}>
                      <TD>
                        <div className="flex items-center gap-2">
                          <Link href={`/admin/companies/${company.id}`} className="font-medium text-slate-900 hover:text-brand-600">
                            {company.name}
                          </Link>
                          {company.isDemo ? <DemoBadge /> : null}
                        </div>
                        <p className="text-xs text-slate-400">{company.email}</p>
                      </TD>
                      <TD>
                        <StatusBadge status={company.status} />
                      </TD>
                      <TD>{company._count.memberships}</TD>
                      <TD>{company._count.customers}</TD>
                      <TD>{company._count.sites}</TD>
                      <TD className="text-slate-500">{formatDate(company.createdAt)}</TD>
                      <TD>
                        <div className="flex justify-end gap-2">
                          {company.status === "PENDING" ? (
                            <ConfirmButton
                              label="Approve"
                              title={`Approve ${company.name}?`}
                              description="The company and its invited administrators become active and a trial subscription is created."
                              confirmLabel="Approve"
                              variant="success"
                              size="sm"
                              action={approveCompanyAction}
                              fields={{ companyId: company.id }}
                            />
                          ) : null}
                          {company.status === "SUSPENDED" ? (
                            <ConfirmButton
                              label="Activate"
                              title={`Activate ${company.name}?`}
                              description="This restores access for the company's users."
                              confirmLabel="Activate"
                              size="sm"
                              action={activateCompanyAction}
                              fields={{ companyId: company.id }}
                            />
                          ) : null}
                          {company.status === "ACTIVE" ? (
                            <ConfirmButton
                              label="Suspend"
                              title={`Suspend ${company.name}?`}
                              description="Users lose access immediately. You can re-activate at any time."
                              confirmLabel="Suspend"
                              variant="destructive"
                              size="sm"
                              action={suspendCompanyAction}
                              fields={{ companyId: company.id }}
                            />
                          ) : null}
                          {company.status === "REJECTED" ? <Badge tone="slate">Rejected</Badge> : null}
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
            <Pagination page={page} totalPages={totalPages} basePath="/admin/companies" query={{ status: searchParams.status }} />
          </>
        )}
      </Card>
    </div>
  );
}
