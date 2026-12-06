import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ENTITY_TYPES = ["Company", "User", "Customer", "Site", "Subscription", "Notification", "IntegrationConfiguration"];

export default async function CompanyAuditPage({
  searchParams,
}: {
  searchParams: { q?: string; entityType?: string; page?: string };
}) {
  const actor = await requireTenant();
  if (!actor.permissions.includes("audit:read")) {
    return (
      <div>
        <PageHeader title="Audit log" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="Only company administrators can view the audit log." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  const { page, skip, take } = paginate(searchParams);
  const q = searchParams.q?.trim();
  const entityType = ENTITY_TYPES.includes(searchParams.entityType ?? "") ? searchParams.entityType : undefined;

  const where: Prisma.AuditLogWhereInput = { companyId: scope.companyId };
  if (q) where.action = { contains: q, mode: "insensitive" };
  if (entityType) where.entityType = entityType;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.auditLog.count({ where }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / take));

  return (
    <div>
      <PageHeader title="Audit log" description="A tamper-proof, append-only record of activity in your company." />

      <Card>
        <CardContent>
          <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <Label htmlFor="q">Action contains</Label>
              <Input id="q" name="q" defaultValue={q ?? ""} placeholder="customer.created" />
            </div>
            <div>
              <Label htmlFor="entityType">Entity</Label>
              <Select id="entityType" name="entityType" defaultValue={entityType ?? ""} className="w-48">
                <option value="">All entities</option>
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="outline">
              Filter
            </Button>
          </form>

          {logs.length === 0 ? (
            <EmptyState title="No audit entries" description="Activity in your workspace will appear here." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>When</TH>
                  <TH>Action</TH>
                  <TH>Entity</TH>
                  <TH>User</TH>
                  <TH>IP</TH>
                </TR>
              </THead>
              <TBody>
                {logs.map((log) => (
                  <TR key={log.id}>
                    <TD className="whitespace-nowrap text-slate-500">{formatDateTime(log.createdAt)}</TD>
                    <TD>
                      <span className="font-medium text-slate-900">{log.action}</span>
                    </TD>
                    <TD className="text-slate-600">
                      {log.entityType ?? "—"}
                      {log.entityId ? <span className="ml-1 text-xs text-slate-400">{log.entityId.slice(0, 8)}</span> : null}
                    </TD>
                    <TD className="text-slate-600">{log.user?.name ?? log.user?.email ?? "System"}</TD>
                    <TD className="text-xs text-slate-400">{log.ipAddress ?? "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
        <Pagination page={page} totalPages={totalPages} basePath="/app/audit" query={{ q, entityType }} />
      </Card>
    </div>
  );
}
