import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, DemoBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "My company — Customer Portal" };

export default async function PortalCompanyPage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const customers = await prisma.customer.findMany({
    where: { id: { in: scope.customerIds }, companyId: scope.companyId, deletedAt: null },
    include: { _count: { select: { sites: { where: { deletedAt: null } } } } },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader title="My company" description="Your business profile as held by your security provider." />

      {customers.length === 0 ? (
        <Card>
          <EmptyState title="No company profile" description="No customer profile is linked to your account." />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {customers.map((customer) => (
            <Card key={customer.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle>{customer.name}</CardTitle>
                  <div className="flex items-center gap-2">
                    {customer.isDemo ? <DemoBadge /> : null}
                    <StatusBadge status={customer.status} />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <Detail label="Registration no." value={customer.registrationNumber} />
                  <Detail label="Industry" value={customer.industry} />
                  <Detail label="Contact person" value={customer.contactPerson} />
                  <Detail label="Phone" value={customer.phone} />
                  <Detail label="Email" value={customer.email} />
                  <Detail label="Sites" value={String(customer._count.sites)} />
                  <div className="col-span-2">
                    <Detail label="Address" value={customer.address} />
                  </div>
                  <div className="col-span-2">
                    <Detail label="Service notes" value={customer.serviceNotes} />
                  </div>
                </dl>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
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
