import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: { q?: string; companyId?: string; entityType?: string; page?: string };
}) {
  const { page, skip, take } = paginate(searchParams);
  const where = {
    ...(searchParams.q ? { action: { contains: searchParams.q, mode: "insensitive" as const } } : {}),
    ...(searchParams.companyId ? { companyId: searchParams.companyId } : {}),
    ...(searchParams.entityType ? { entityType: { contains: searchParams.entityType, mode: "insensitive" as const } } : {}),
  };

  const [logs, total, companies] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { company: { select: { name: true } }, user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.auditLog.count({ where }),
    prisma.company.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / take));

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Append-only record of every create, update, status change, login and approval. Entries cannot be edited or deleted."
      />

      <form className="mb-4 flex flex-wrap items-end gap-2" action="/admin/audit">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Action contains</label>
          <input
            name="q"
            defaultValue={searchParams.q ?? ""}
            placeholder="e.g. company.approved"
            className="h-10 w-56 rounded-md border border-slate-300 px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Entity type</label>
          <input
            name="entityType"
            defaultValue={searchParams.entityType ?? ""}
            placeholder="e.g. Company"
            className="h-10 w-44 rounded-md border border-slate-300 px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Company</label>
          <select name="companyId" defaultValue={searchParams.companyId ?? ""} className="h-10 w-56 rounded-md border border-slate-300 px-3 text-sm">
            <option value="">All companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="h-10 rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-500">
          Filter
        </button>
      </form>

      <Card>
        {logs.length === 0 ? (
          <EmptyState title="No audit entries" description="Activity will be recorded here as users act." />
        ) : (
          <>
            <CardContent className="p-0">
              <Table>
                <THead>
                  <TR>
                    <TH>When</TH>
                    <TH>Action</TH>
                    <TH>Actor</TH>
                    <TH>Company</TH>
                    <TH>Entity</TH>
                    <TH>IP</TH>
                    <TH>Metadata</TH>
                  </TR>
                </THead>
                <TBody>
                  {logs.map((log) => (
                    <TR key={log.id}>
                      <TD className="whitespace-nowrap text-slate-500">{formatDateTime(log.createdAt)}</TD>
                      <TD className="font-medium text-slate-900">{log.action}</TD>
                      <TD className="text-slate-500">{log.user?.email ?? log.userId ?? "—"}</TD>
                      <TD className="text-slate-500">{log.company?.name ?? "—"}</TD>
                      <TD className="text-slate-500">
                        {log.entityType ?? "—"}
                        {log.entityId ? <span className="text-slate-300"> #{log.entityId.slice(0, 8)}</span> : null}
                      </TD>
                      <TD className="text-slate-500">{log.ipAddress ?? "—"}</TD>
                      <TD className="max-w-xs truncate text-xs text-slate-400">
                        {log.metadata ? JSON.stringify(log.metadata) : "—"}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
            <Pagination
              page={page}
              totalPages={totalPages}
              basePath="/admin/audit"
              query={{ q: searchParams.q, entityType: searchParams.entityType, companyId: searchParams.companyId }}
            />
          </>
        )}
      </Card>
    </div>
  );
}
