import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DemoBadge, StatusBadge } from "@/components/ui/badge";
import { CompanyProfileForm } from "./profile-form";

export const dynamic = "force-dynamic";

export default async function CompanyProfilePage() {
  const actor = await requireTenant();
  if (!actor.permissions.includes("company:read")) {
    return (
      <div>
        <PageHeader title="Company profile" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view the company profile." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  const company = await prisma.company.findUniqueOrThrow({ where: { id: scope.companyId } });
  const canWrite = actor.permissions.includes("company:write");
  const logoUrl = company.logoPath ? `/api/files/${company.logoPath}` : null;

  return (
    <div>
      <PageHeader
        title="Company profile"
        description="Update your company's public details and logo."
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={company.status} />
            {company.isDemo ? <DemoBadge /> : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center gap-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={`${company.name} logo`} className="h-32 w-32 rounded-lg border object-contain" />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-lg border bg-slate-50 text-xs text-slate-400">
                No logo
              </div>
            )}
            <div className="text-center">
              <p className="font-medium text-slate-900">{company.name}</p>
              <p className="text-xs text-slate-500">/{company.slug}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent>
            {canWrite ? (
              <CompanyProfileForm
                defaults={{
                  name: company.name,
                  registrationNumber: company.registrationNumber ?? "",
                  country: company.country,
                  province: company.province ?? "",
                  city: company.city ?? "",
                  address: company.address ?? "",
                  contactPerson: company.contactPerson,
                  email: company.email,
                  phone: company.phone ?? "",
                  website: company.website ?? "",
                  description: company.description ?? "",
                }}
              />
            ) : (
              <p className="text-sm text-slate-500">You do not have permission to edit the company profile.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
