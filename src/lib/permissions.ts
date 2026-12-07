// Server-side RBAC: the single source of truth for roles and permissions.
// Never rely on this being enforced in the UI; every server action/route re-checks it.

export const PERMISSIONS = [
  "company:read",
  "company:write",
  "users:read",
  "users:write",
  "customers:read",
  "customers:write",
  "sites:read",
  "sites:write",
  "reports:read",
  "reports:write",
  "incidents:read",
  "incidents:write",
  "subscriptions:read",
  "subscriptions:write",
  "integrations:read",
  "integrations:write",
  "notifications:read",
  "audit:read",
  "portal:access",
  "platform:admin",
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number];

export const ROLE_KEYS = [
  "PLATFORM_SUPER_ADMIN",
  "COMPANY_ADMIN",
  "OPERATIONS_MANAGER",
  "SUPERVISOR",
  "SECURITY_OFFICER",
  "CUSTOMER_ADMIN",
  "CUSTOMER_VIEWER",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export const ROLE_NAMES: Record<RoleKey, string> = {
  PLATFORM_SUPER_ADMIN: "Platform Super Administrator",
  COMPANY_ADMIN: "Company Administrator",
  OPERATIONS_MANAGER: "Operations Manager",
  SUPERVISOR: "Supervisor",
  SECURITY_OFFICER: "Security Officer",
  CUSTOMER_ADMIN: "Customer Administrator",
  CUSTOMER_VIEWER: "Customer Viewer",
};

// Roles that live inside a company workspace.
export const COMPANY_ROLES: RoleKey[] = [
  "COMPANY_ADMIN",
  "OPERATIONS_MANAGER",
  "SUPERVISOR",
  "SECURITY_OFFICER",
];

// Roles that belong to the customer portal.
export const CUSTOMER_ROLES: RoleKey[] = ["CUSTOMER_ADMIN", "CUSTOMER_VIEWER"];

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  PLATFORM_SUPER_ADMIN: [...PERMISSIONS],
  COMPANY_ADMIN: [
    "company:read",
    "company:write",
    "users:read",
    "users:write",
    "customers:read",
    "customers:write",
    "sites:read",
    "sites:write",
    "reports:read",
    "reports:write",
    "incidents:read",
    "incidents:write",
    "subscriptions:read",
    "subscriptions:write",
    "integrations:read",
    "integrations:write",
    "notifications:read",
    "audit:read",
  ],
  OPERATIONS_MANAGER: [
    "company:read",
    "users:read",
    "customers:read",
    "customers:write",
    "sites:read",
    "sites:write",
    "reports:read",
    "reports:write",
    "incidents:read",
    "incidents:write",
    "subscriptions:read",
    "integrations:read",
    "integrations:write",
    "notifications:read",
  ],
  SUPERVISOR: [
    "customers:read",
    "sites:read",
    "sites:write",
    "reports:read",
    "incidents:read",
    "incidents:write",
    "notifications:read",
  ],
  SECURITY_OFFICER: [
    "customers:read",
    "sites:read",
    "reports:read",
    "incidents:read",
    "incidents:write",
    "notifications:read",
  ],
  CUSTOMER_ADMIN: ["portal:access"],
  CUSTOMER_VIEWER: ["portal:access"],
};

export function isCompanyRole(key: string): key is RoleKey {
  return (COMPANY_ROLES as string[]).includes(key);
}

export function isCustomerRole(key: string): key is RoleKey {
  return (CUSTOMER_ROLES as string[]).includes(key);
}

export function isValidRole(key: string): key is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(key);
}

export function permissionsForRole(key: string): PermissionKey[] {
  return isValidRole(key) ? ROLE_PERMISSIONS[key] : [];
}

export function hasPermission(permissions: readonly string[], permission: string): boolean {
  return permissions.includes(permission);
}
