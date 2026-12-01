import { applicationRoleSchema, type ApplicationRole } from "./roles";

export const accessPermissions = [
  "reports.read",
  "settings.manage",
  "tariffs.read",
  "tariffs.propose",
  "tariffs.approve",
  "payments.manage",
  "payments.cancel.approve",
  "payments.cancel.approve.large",
  "deposits.verify",
  "cash.manage",
  "periods.close",
  "periods.reopen",
  "users.manage",
  "customers.manage",
  "bills.manage",
  "regions.manage",
  "categories.manage",
  "announcements.manage",
  "collections.manage",
  "payments.cash.record",
  "arrears.manage",
  "operations.manage",
  "education.manage",
  "citizen.records.read",
  "citizen.complaints.manage",
] as const;

export type AccessPermission = (typeof accessPermissions)[number];

export const regionScopedRoles = [
  "seksi_iuran",
  "seksi_operasional",
  "seksi_penyuluhan",
] as const satisfies readonly ApplicationRole[];

const rolesByPermission = {
  "reports.read": ["pelindung"],
  "settings.manage": ["ketua"],
  "tariffs.read": ["ketua", "bendahara"],
  "tariffs.propose": ["bendahara"],
  "tariffs.approve": ["ketua"],
  "payments.manage": ["bendahara"],
  "payments.cancel.approve": ["bendahara"],
  "payments.cancel.approve.large": ["ketua"],
  "deposits.verify": ["bendahara"],
  "cash.manage": ["bendahara"],
  "periods.close": ["bendahara"],
  "periods.reopen": ["ketua"],
  "users.manage": ["sekretaris"],
  "customers.manage": ["sekretaris"],
  "bills.manage": ["seksi_iuran"],
  "regions.manage": ["sekretaris"],
  "categories.manage": ["sekretaris"],
  "announcements.manage": ["sekretaris"],
  "collections.manage": ["seksi_iuran"],
  "payments.cash.record": ["seksi_iuran"],
  "arrears.manage": ["seksi_iuran"],
  "operations.manage": ["seksi_operasional"],
  "education.manage": ["seksi_penyuluhan"],
  "citizen.records.read": ["warga"],
  "citizen.complaints.manage": ["warga"],
} as const satisfies Record<AccessPermission, readonly ApplicationRole[]>;

export interface AccessActor {
  id: string;
  role: ApplicationRole;
  regionId: string | null;
}

export interface AccessScope {
  ownerId?: string;
  regionId?: string | null;
}

export function toAccessActor(user: {
  id: string;
  role: unknown;
  regionId?: unknown;
}): AccessActor | null {
  const parsedRole = applicationRoleSchema.safeParse(user.role);

  if (!parsedRole.success) {
    return null;
  }

  return {
    id: user.id,
    role: parsedRole.data,
    regionId: typeof user.regionId === "string" ? user.regionId : null,
  };
}

export function roleRequiresRegion(role: ApplicationRole): boolean {
  return regionScopedRoles.some((regionRole) => regionRole === role);
}

export function canAccess(
  actor: AccessActor,
  permission: AccessPermission,
  scope: AccessScope = {},
): boolean {
  if (!rolesByPermission[permission].some((role) => role === actor.role)) {
    return false;
  }

  if (roleRequiresRegion(actor.role)) {
    return Boolean(
      actor.regionId && scope.regionId && actor.regionId === scope.regionId,
    );
  }

  if (actor.role === "warga") {
    return scope.ownerId === actor.id;
  }

  return true;
}

export class AccessDeniedError extends Error {
  constructor() {
    super("Akses ditolak.");
    this.name = "AccessDeniedError";
  }
}

export function assertCanAccess(
  actor: AccessActor,
  permission: AccessPermission,
  scope?: AccessScope,
): void {
  if (!canAccess(actor, permission, scope)) {
    throw new AccessDeniedError();
  }
}
