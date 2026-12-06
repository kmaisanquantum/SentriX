import { requireTenant } from "@/lib/tenant";
import { ROLE_NAMES, type RoleKey } from "@/lib/permissions";
import { AppShell, type NavItem } from "@/components/shell/app-shell";
import { logoutAction } from "@/app/(auth)/actions";

export const metadata = { title: "Workspace — SentriX" };

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireTenant();
  const perms = actor.permissions;

  const sections: { label?: string; items: NavItem[] }[] = [
    {
      label: "Overview",
      items: [
        { href: "/app", label: "Dashboard" },
        { href: "/app/notifications", label: "Notifications" },
      ],
    },
    {
      label: "Operations",
      items: [
        { href: "/app/customers", label: "Customers" },
        { href: "/app/sites", label: "Sites" },
      ],
    },
    {
      label: "Administration",
      items: [
        ...(perms.includes("users:read") ? [{ href: "/app/users", label: "Users" }] : []),
        { href: "/app/integrations", label: "Integrations" },
      ],
    },
    {
      label: "Account",
      items: [
        { href: "/app/profile", label: "Company profile" },
        { href: "/app/subscription", label: "Subscription" },
        { href: "/app/settings", label: "Company settings" },
        ...(perms.includes("audit:read") ? [{ href: "/app/audit", label: "Audit log" }] : []),
      ],
    },
  ];

  const roleLabel = actor.roleKey ? ROLE_NAMES[actor.roleKey as RoleKey] ?? actor.roleKey : "Member";

  return (
    <AppShell
      brand={actor.companyName ?? "Company workspace"}
      brandHref="/app"
      sections={sections}
      user={{ name: actor.name, role: roleLabel }}
      logoutAction={logoutAction}
    >
      {children}
    </AppShell>
  );
}
