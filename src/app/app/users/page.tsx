import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { COMPANY_ROLES, ROLE_NAMES } from "@/lib/permissions";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { formatDate } from "@/lib/utils";
import { suspendUserAction, activateUserAction, resendInviteAction } from "../actions";
import { InviteUserForm } from "./invite-user-form";
import { RoleSelect } from "./role-select";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("users:read")) {
    return (
      <div>
        <PageHeader title="Users" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view company users." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  const canWrite = actor.permissions.includes("users:write");

  const members = await prisma.companyMembership.findMany({
    where: { companyId: scope.companyId, user: { deletedAt: null } },
    include: { user: true, role: true },
    orderBy: { createdAt: "asc" },
  });

  const roleOptions = COMPANY_ROLES.map((key) => ({ key, name: ROLE_NAMES[key] }));

  return (
    <div>
      <PageHeader title="Users" description="Invite team members, assign roles and manage access." />

      {canWrite ? (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Invite a user</CardTitle>
          </CardHeader>
          <CardContent>
            <InviteUserForm roleOptions={roleOptions} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        {members.length === 0 ? (
          <EmptyState title="No users" description="Invite your first team member to get started." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>User</TH>
                  <TH>Role</TH>
                  <TH>Status</TH>
                  <TH>Joined</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {members.map((m) => (
                  <TR key={m.id}>
                    <TD>
                      <p className="font-medium text-slate-900">
                        {m.user.name}
                        {m.userId === actor.userId ? <span className="ml-2 text-xs text-slate-400">(you)</span> : null}
                      </p>
                      <p className="text-xs text-slate-400">{m.user.email}</p>
                    </TD>
                    <TD>
                      {canWrite && m.userId !== actor.userId ? (
                        <RoleSelect userId={m.userId} roleKey={m.role.key} options={roleOptions} />
                      ) : (
                        <Badge>{m.role.name}</Badge>
                      )}
                    </TD>
                    <TD>
                      <StatusBadge status={m.user.status} />
                    </TD>
                    <TD className="text-slate-500">{formatDate(m.createdAt)}</TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        {canWrite && m.userId !== actor.userId ? (
                          <>
                            {m.user.status === "ACTIVE" ? (
                              <ConfirmButton
                                label="Suspend"
                                title={`Suspend ${m.user.name}?`}
                                description="They will lose access immediately. You can re-activate at any time."
                                confirmLabel="Suspend"
                                variant="destructive"
                                size="sm"
                                action={suspendUserAction}
                                fields={{ userId: m.userId }}
                              />
                            ) : null}
                            {m.user.status === "SUSPENDED" ? (
                              <ConfirmButton
                                label="Activate"
                                title={`Activate ${m.user.name}?`}
                                description="This restores their access to the workspace."
                                confirmLabel="Activate"
                                variant="success"
                                size="sm"
                                action={activateUserAction}
                                fields={{ userId: m.userId }}
                              />
                            ) : null}
                            {m.user.status === "INVITED" ? (
                              <ConfirmButton
                                label="Resend invite"
                                title={`Resend invitation to ${m.user.name}?`}
                                description="A fresh invitation link will be emailed (valid for 7 days)."
                                confirmLabel="Resend"
                                size="sm"
                                action={resendInviteAction}
                                fields={{ userId: m.userId }}
                              />
                            ) : null}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
