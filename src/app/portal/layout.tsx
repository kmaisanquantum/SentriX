import { requirePortal } from "@/lib/tenant";
import { logoutAction } from "@/app/(auth)/actions";
import { AppShell } from "@/components/shell/app-shell";

export const metadata = { title: "Customer Portal — SentriX" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePortal();

  return (
    <AppShell
      brand="Customer Portal"
      brandHref="/portal"
      sections={[
        {
          items: [
            { href: "/portal", label: "Dashboard" },
            { href: "/portal/sites", label: "My sites" },
            { href: "/portal/notifications", label: "Notifications" },
            { href: "/portal/service", label: "Service" },
            { href: "/portal/reports", label: "Reports", soon: true },
            { href: "/portal/incidents", label: "Shared incidents", soon: true },
            { href: "/portal/profile", label: "My details" },
          ],
        },
      ]}
      user={{ name: actor.name, role: "Customer portal" }}
      logoutAction={logoutAction}
    >
      {children}
    </AppShell>
  );
}
