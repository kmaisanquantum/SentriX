import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { PlanEditor } from "./plan-editor";

export const dynamic = "force-dynamic";

export default async function AdminPlansPage() {
  const plans = await prisma.subscriptionPlan.findMany({ orderBy: { monthlyPrice: "asc" } });

  return (
    <div>
      <PageHeader title="Subscription plans" description="Edit plan limits and pricing. Limits are enforced when records are created." />
      <div className="grid gap-4 lg:grid-cols-2">
        {plans.map((plan) => (
          <Card key={plan.id}>
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <CardDescription>{plan.tier} tier</CardDescription>
            </CardHeader>
            <CardContent>
              <PlanEditor
                plan={{
                  id: plan.id,
                  name: plan.name,
                  description: plan.description ?? "",
                  monthlyPrice: Number(plan.monthlyPrice),
                  annualPrice: Number(plan.annualPrice),
                  maxUsers: plan.maxUsers,
                  maxCustomers: plan.maxCustomers,
                  maxSites: plan.maxSites,
                  modules: plan.modules,
                  active: plan.active,
                }}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
