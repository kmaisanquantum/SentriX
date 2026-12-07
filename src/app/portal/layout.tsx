import { requirePortal } from "@/lib/tenant";
import { getPlatformSettings } from "@/lib/platform";
import { logoutAction } from "@/app/(auth)/actions";
import { AppShell } from "@/components/shell/app-shell";

export const metadata = { title: "Customer Portal — SentriX" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePortal();
  const settings = await getPlatformSettings();

  return (
    <AppShell
      brand="Customer Portal"
      brandHref="/portal"
      sections={[
        {
          items: [
            { href: "/portal", label: "Dashboard" },
            { href: "/portal/company", label: "My company" },
            { href: "/portal/sites", label: "My sites" },
            { href: "/portal/notifications", label: "Notifications" },
            { href: "/portal/service", label: "Service" },
            { href: "/portal/reports", label: "Reports" },
            { href: "/portal/incidents", label: "Shared incidents" },
            { href: "/portal/profile", label: "My details" },
          ],
        },
      ]}
      user={{ name: actor.name, role: "Customer portal" }}
      logoutAction={logoutAction}
      banner={settings.maintenanceMode ? "Maintenance mode is active. Some features may be temporarily unavailable." : null}
    >
      {children}
    </AppShell>
  );
}
