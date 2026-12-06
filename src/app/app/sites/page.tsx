import type { Prisma, SiteStatus } from "@prisma/client";
import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge, DemoBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { deleteSiteAction } from "../actions";
import { SiteCreateForm } from "./site-create-form";
import { EditSiteButton } from "./site-dialogs";
import { SitesMap, type SiteMapPoint } from "./sites-map";

export const dynamic = "force-dynamic";

const STATUSES: SiteStatus[] = ["ACTIVE", "INACTIVE"];

export default async function SitesPage({
  searchParams,
}: {
  searchParams: { q?: string; customerId?: string; status?: string };
}) {
  const actor = await requireTenant();
  if (!actor.permissions.includes("sites:read")) {
    return (
      <div>
        <PageHeader title="Sites" />
        <Card>
          <CardContent>
            <EmptyState title="Access restricted" description="You do not have permission to view sites." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const scope = scoped(actor);
  const canWrite = actor.permissions.includes("sites:write");

  const q = searchParams.q?.trim();
  const customerId = searchParams.customerId?.trim();
  const status = STATUSES.find((s) => s === searchParams.status);

  const where: Prisma.SiteWhereInput = { companyId: scope.companyId, deletedAt: null };
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { reference: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { address: { contains: q, mode: "insensitive" } },
    ];
  }
  if (customerId) where.customerId = customerId;
  if (status) where.status = status;

  const [sites, customers] = await Promise.all([
    prisma.site.findMany({ where, include: { customer: true }, orderBy: { createdAt: "desc" } }),
    prisma.customer.findMany({ where: { companyId: scope.companyId, deletedAt: null }, orderBy: { name: "asc" } }),
  ]);

  const points: SiteMapPoint[] = sites
    .filter((s) => s.latitude !== null && s.longitude !== null)
    .map((s) => ({
      id: s.id,
      name: s.name,
      reference: s.reference,
      latitude: s.latitude as number,
      longitude: s.longitude as number,
      customerName: s.customer.name,
    }));

  const customerOptions = customers.map((c) => ({ id: c.id, name: c.name }));

  return (
    <div>
      <PageHeader title="Sites" description="Track every monitored location, its customer and coordinates." />

      {canWrite ? (
        customers.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>New site</CardTitle>
            </CardHeader>
            <CardContent>
              <SiteCreateForm customers={customerOptions} />
            </CardContent>
          </Card>
        ) : (
          <Card className="mb-6">
            <CardContent>
              <EmptyState title="Add a customer first" description="Sites belong to a customer. Create a customer before adding sites." />
            </CardContent>
          </Card>
        )
      ) : null}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Map</CardTitle>
        </CardHeader>
        <CardContent>
          {points.length === 0 ? (
            <EmptyState title="No mapped sites" description="Add latitude and longitude to your sites to see them on the map." />
          ) : (
            <SitesMap points={points} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All sites</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[180px] flex-1">
              <Label htmlFor="q">Search</Label>
              <Input id="q" name="q" defaultValue={q ?? ""} placeholder="Name, reference, city…" />
            </div>
            <div>
              <Label htmlFor="customerId">Customer</Label>
              <Select id="customerId" name="customerId" defaultValue={customerId ?? ""} className="w-48">
                <option value="">All customers</option>
                {customerOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="status">Status</Label>
              <Select id="status" name="status" defaultValue={status ?? ""} className="w-40">
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="outline">
              Filter
            </Button>
          </form>

          {sites.length === 0 ? (
            <EmptyState title="No sites found" description={q || customerId || status ? "Try adjusting your filters." : "Add your first site to get started."} />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Site</TH>
                  <TH>Customer</TH>
                  <TH>Location</TH>
                  <TH>Coordinates</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {sites.map((s) => (
                  <TR key={s.id}>
                    <TD>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{s.name}</span>
                        {s.isDemo ? <DemoBadge /> : null}
                      </div>
                      <p className="text-xs text-slate-400">{s.reference}</p>
                    </TD>
                    <TD>{s.customer.name}</TD>
                    <TD>
                      <p className="text-slate-700">{s.city || "—"}</p>
                      <p className="text-xs text-slate-400">{s.address || ""}</p>
                    </TD>
                    <TD className="text-xs text-slate-500">
                      {s.latitude !== null && s.longitude !== null ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}` : "—"}
                    </TD>
                    <TD>
                      <StatusBadge status={s.status} />
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        {canWrite ? (
                          <>
                            <EditSiteButton
                              customers={customerOptions}
                              site={{
                                id: s.id,
                                name: s.name,
                                reference: s.reference,
                                customerId: s.customerId,
                                category: s.category ?? "",
                                address: s.address ?? "",
                                province: s.province ?? "",
                                city: s.city ?? "",
                                latitude: s.latitude !== null ? String(s.latitude) : "",
                                longitude: s.longitude !== null ? String(s.longitude) : "",
                                contactPerson: s.contactPerson ?? "",
                                contactPhone: s.contactPhone ?? "",
                                description: s.description ?? "",
                                status: s.status,
                              }}
                            />
                            <ConfirmButton
                              label="Delete"
                              title={`Delete ${s.name}?`}
                              description="This soft-deletes the site. This can be undone by platform support."
                              confirmLabel="Delete"
                              variant="destructive"
                              size="sm"
                              action={deleteSiteAction}
                              fields={{ siteId: s.id }}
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}
