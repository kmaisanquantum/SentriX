import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({ searchParams }: { searchParams: { q?: string; page?: string } }) {
  const { page, skip, take } = paginate(searchParams);
  const q = searchParams.q?.trim();
  const where = {
    deletedAt: null,
    ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" as const } }, { name: { contains: q, mode: "insensitive" as const } }] } : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        memberships: { include: { role: true, company: true } },
        customerUsers: { include: { role: true, customer: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.user.count({ where }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / take));

  return (
    <div>
      <PageHeader title="Users" description="Every account across the platform." />
      <form className="mb-4 flex gap-2" action="/admin/users">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search by name or email"
          className="h-10 w-full max-w-sm rounded-md border border-slate-300 bg-white px-3 text-sm"
        />
        <button type="submit" className="rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-500">
          Search
        </button>
      </form>

      <Card>
        {users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <>
            <CardContent className="p-0">
              <Table>
                <THead>
                  <TR>
                    <TH>User</TH>
                    <TH>Scope</TH>
                    <TH>Role</TH>
                    <TH>Status</TH>
                    <TH>Last login</TH>
                  </TR>
                </THead>
                <TBody>
                  {users.map((user) => {
                    const membership = user.memberships[0];
                    const portal = user.customerUsers[0];
                    return (
                      <TR key={user.id}>
                        <TD>
                          <p className="font-medium text-slate-900">{user.name}</p>
                          <p className="text-xs text-slate-400">{user.email}</p>
                        </TD>
                        <TD>
                          {user.isPlatformAdmin ? (
                            <Badge tone="purple">Platform</Badge>
                          ) : membership ? (
                            membership.company.name
                          ) : portal ? (
                            `Portal · ${portal.customer.name}`
                          ) : (
                            <Badge tone="slate">Unlinked</Badge>
                          )}
                        </TD>
                        <TD>{user.isPlatformAdmin ? "Super Admin" : membership?.role.name ?? portal?.role.name ?? "—"}</TD>
                        <TD>
                          <StatusBadge status={user.status} />
                        </TD>
                        <TD className="text-slate-500">{formatDateTime(user.lastLoginAt)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </CardContent>
            <Pagination page={page} totalPages={totalPages} basePath="/admin/users" query={{ q: searchParams.q }} />
          </>
        )}
      </Card>
    </div>
  );
}
