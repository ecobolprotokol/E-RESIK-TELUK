import { describe, expect, it } from "vitest";
import {
  accessPermissions,
  canAccess,
  roleRequiresRegion,
  toAccessActor,
  type AccessPermission,
  type AccessActor,
} from "./access-control";
import { applicationRoles } from "./roles";

const expectedPermissions: Record<
  (typeof applicationRoles)[number],
  readonly AccessPermission[]
> = {
  pelindung: ["reports.read"],
  ketua: [
    "settings.manage",
    "tariffs.read",
    "tariffs.approve",
    "payments.cancel.approve.large",
    "periods.reopen",
  ],
  sekretaris: [
    "users.manage",
    "customers.manage",
    "regions.manage",
    "categories.manage",
    "announcements.manage",
  ],
  bendahara: [
    "tariffs.read",
    "tariffs.propose",
    "payments.manage",
    "payments.cancel.approve",
    "deposits.verify",
    "cash.manage",
    "periods.close",
  ],
  seksi_iuran: [
    "collections.manage",
    "payments.cash.record",
    "arrears.manage",
    "bills.manage",
  ],
  seksi_operasional: ["operations.manage"],
  seksi_penyuluhan: ["education.manage"],
  warga: ["citizen.records.read", "citizen.complaints.manage"],
};

const permissionCases = applicationRoles.flatMap((role) =>
  accessPermissions.map((permission) => ({ role, permission })),
);

describe("server access policy", () => {
  it.each(permissionCases)(
    "$role permission $permission follows the README role matrix",
    ({ role, permission }) => {
      const actor: AccessActor = {
        id: "actor-1",
        role,
        regionId: roleRequiresRegion(role) ? "region-1" : null,
      };
      const scope =
        role === "warga"
          ? { ownerId: actor.id }
          : { regionId: actor.regionId ?? "region-1" };

      expect(canAccess(actor, permission, scope)).toBe(
        expectedPermissions[role].includes(permission),
      );
    },
  );

  it("denies regional staff access outside their assigned region", () => {
    const actor: AccessActor = {
      id: "collector-1",
      role: "seksi_iuran",
      regionId: "region-1",
    };

    expect(
      canAccess(actor, "collections.manage", { regionId: "region-2" }),
    ).toBe(false);
    expect(
      canAccess({ ...actor, regionId: null }, "collections.manage", {
        regionId: "region-1",
      }),
    ).toBe(false);
  });

  it("limits warga access to records linked to their own account", () => {
    const actor: AccessActor = {
      id: "resident-1",
      role: "warga",
      regionId: null,
    };

    expect(
      canAccess(actor, "citizen.records.read", { ownerId: actor.id }),
    ).toBe(true);
    expect(
      canAccess(actor, "citizen.records.read", { ownerId: "resident-2" }),
    ).toBe(false);
  });

  it("rejects unknown roles when converting a session user", () => {
    expect(
      toAccessActor({
        id: "user-1",
        role: "super_admin",
        regionId: null,
      }),
    ).toBeNull();
  });
});
