/*
 * What this file does:
 * Centralizes the mapping between roles and permissions so authorization is reviewable in one place.
 * What calls it:
 * Route guards in src/lib/middleware/with-route-contract.ts and services that need explicit permission checks.
 * What it calls:
 * Domain role and permission types from src/lib/domain/models.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Hiding permission logic inside components or routes until no one can confidently answer who can do what.
 */

import type { Permission, UserRole } from "@/lib/domain/models";

const rolePermissions: Record<UserRole, Permission[]> = {
  PLATFORM_ADMIN: [
    "accounts:read",
    "accounts:write",
    "playbooks:write",
    "renewals:read",
    "renewals:write",
    "health-config:read",
    "health-config:write",
    "jobs:run",
  ],
  ORG_ADMIN: [
    "accounts:read",
    "accounts:write",
    "playbooks:write",
    "renewals:read",
    "renewals:write",
    "health-config:read",
    "health-config:write",
    "jobs:run",
  ],
  CSM: [
    "accounts:read",
    "accounts:write",
    "playbooks:write",
    "renewals:read",
    "renewals:write",
    "health-config:read",
  ],
  LEADERSHIP: ["accounts:read", "renewals:read", "health-config:read"],
};

export function hasPermission(role: UserRole, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export function listPermissionsForRole(role: UserRole) {
  return rolePermissions[role];
}

// ⚠️ SENIOR NOTE: This map is intentionally explicit. "Almost admin" roles are where silent privilege creep usually starts.
