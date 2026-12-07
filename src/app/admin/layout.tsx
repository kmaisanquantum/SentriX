import { requirePlatformAdmin } from "@/lib/tenant";
import { getPlatformSettings } from "@/lib/platform";
import { AppShell, type NavItem } from "@/components/shell/app-shell";
import { logoutAction } from "@/app/(auth)/actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePlatformAdmin();
  const settings = await getPlatformSettings();

  const sections: { label?: string; items: NavItem[] }[] = [
    {
      label: "Platform",
      items: [
        { href: "/admin", label: "Dashboard" },
        { href: "/admin/notifications", label: "Notifications" },
        { href: "/admin/companies", label: "Companies" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/plans", label: "Subscription plans" },
      ],
    },
    {
      label: "Governance",
      items: [
        { href: "/admin/audit", label: "Audit log" },
        { href: "/admin/announcements", label: "Announcements" },
        { href: "/admin/settings", label: "Platform settings" },
      ],
    },
  ];

  return (
    <AppShell
      brand="Platform Admin"
      brandHref="/admin"
      sections={sections}
      user={{ name: actor.name, role: "Super Administrator" }}
      logoutAction={logoutAction}
      banner={settings.maintenanceMode ? "Maintenance mode is active. Some features may be temporarily unavailable." : null}
    >
      {children}
    </AppShell>
  );
}
