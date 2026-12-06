import { requirePortal } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input, Label, FormRow } from "@/components/ui/field";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "My details — Customer Portal" };

export default async function PortalProfilePage() {
  const actor = await requirePortal();

  const user = await prisma.user.findUnique({
    where: { id: actor.userId },
    select: { email: true, name: true, phone: true },
  });

  return (
    <>
      <PageHeader title="My details" description="Manage your own contact details." />

      <div className="max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Contact details</CardTitle>
            <CardDescription>Your email identifies your account and cannot be changed here.</CardDescription>
          </CardHeader>
          <CardContent>
            <FormRow>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" value={user?.email ?? actor.email} readOnly disabled />
            </FormRow>

            <ProfileForm defaultName={user?.name ?? actor.name} defaultPhone={user?.phone ?? ""} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
