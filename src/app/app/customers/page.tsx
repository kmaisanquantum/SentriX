import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge, DemoBadge, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { deleteCustomerAction } from "../actions";
import { CustomerCreateForm } from "./customer-create-form";
import { EditCustomerButton, InvitePortalUserButton } from "./customer-dialogs";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("customers:read")) {
    return (
      <div>
        <PageHeader title="Customers" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view customers." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  const canWrite = actor.permissions.includes("customers:write");

  const customers = await prisma.customer.findMany({
    where: { companyId: scope.companyId, deletedAt: null },
    include: {
      users: { include: { user: true, role: true } },
      _count: { select: { sites: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader title="Customers" description="Manage the customers you protect and their portal access." />

      {canWrite ? (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>New customer</CardTitle>
          </CardHeader>
          <CardContent>
            <CustomerCreateForm />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        {customers.length === 0 ? (
          <EmptyState title="No customers" description="Add your first customer to get started." />
        ) : (
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Customer</TH>
                  <TH>Contact</TH>
                  <TH>Sites</TH>
                  <TH>Portal users</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {customers.map((c) => (
                  <TR key={c.id}>
                    <TD>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{c.name}</span>
                        {c.isDemo ? <DemoBadge /> : null}
                      </div>
                      {c.registrationNumber ? <p className="text-xs text-slate-400">{c.registrationNumber}</p> : null}
                    </TD>
                    <TD>
                      <p className="text-slate-700">{c.contactPerson || "—"}</p>
                      <p className="text-xs text-slate-400">{c.email || c.phone || ""}</p>
                    </TD>
                    <TD>{c._count.sites}</TD>
                    <TD>
                      {c.users.length === 0 ? (
                        <span className="text-xs text-slate-400">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {c.users.map((cu) => (
                            <Badge key={cu.id} tone="blue">
                              {cu.user.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </TD>
                    <TD>
                      <StatusBadge status={c.status} />
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        {canWrite ? (
                          <>
                            <EditCustomerButton
                              customer={{
                                id: c.id,
                                name: c.name,
                                registrationNumber: c.registrationNumber ?? "",
                                contactPerson: c.contactPerson ?? "",
                                email: c.email ?? "",
                                phone: c.phone ?? "",
                                address: c.address ?? "",
                                industry: c.industry ?? "",
                                serviceNotes: c.serviceNotes ?? "",
                                status: c.status,
                              }}
                            />
                            <InvitePortalUserButton customerId={c.id} customerName={c.name} />
                            <ConfirmButton
                              label="Delete"
                              title={`Delete ${c.name}?`}
                              description="This soft-deletes the customer and its sites. This can be undone by platform support."
                              confirmLabel="Delete"
                              variant="destructive"
                              size="sm"
                              action={deleteCustomerAction}
                              fields={{ customerId: c.id }}
                            />
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">Read only</span>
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
