import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { PATCH, POST } from "../../src/app/api/users/route";
import { closeDatabase, db } from "../../src/db";
import { auth } from "../../src/lib/auth";
import { getEnvironment } from "../../src/env";
import { auditLogs, authSession, authUser, regions } from "../../src/db/schema";
import { managedUserSchema } from "../../src/lib/user-management-schemas";
import { createAuthTestUser } from "../support/create-auth-user";

const environment = getEnvironment();
const signInUrl = new URL(
  "/api/auth/sign-in/email",
  environment.BETTER_AUTH_URL,
);
const targetEmail = `managed-${randomUUID()}@example.test`;
const targetPassword = "Test-Managed-Account-Password";
const regionIds: [string, string] = [randomUUID(), randomUUID()];
const regionCodePrefix = `IT${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let resident: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let secretaryCookie: string | undefined;
let managedUserId: string | undefined;

async function signIn(user: {
  email: string;
  password: string;
}): Promise<string> {
  const response = await auth.handler(
    new Request(signInUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: environment.BETTER_AUTH_URL,
      },
      body: JSON.stringify({
        email: user.email,
        password: user.password,
      }),
    }),
  );
  const setCookie = response.headers.get("set-cookie");

  expect(response.status).toBe(200);
  if (!setCookie) {
    throw new Error("Authentication response did not set a session cookie");
  }

  return setCookie.split(";")[0] ?? "";
}

function managementRequest(
  method: "POST" | "PATCH",
  body: unknown,
  cookie?: string,
  origin = environment.APP_URL,
): Request {
  const headers = new Headers({
    "content-type": "application/json",
    origin,
  });
  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new Request(new URL("/api/users", environment.APP_URL), {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  await db.insert(regions).values(
    regionIds.map((id, index) => ({
      id,
      code: `${regionCodePrefix}${index}`,
      name: `Integration Region ${index}`,
      level: "rw" as const,
      parentId: null,
    })),
  );
  secretary = await createAuthTestUser({ role: "sekretaris" });
  resident = await createAuthTestUser();
  secretaryCookie = await signIn(secretary);
});

afterAll(async () => {
  try {
    if (managedUserId) {
      await db.delete(authUser).where(eq(authUser.id, managedUserId));
    }
    if (resident) {
      await resident.cleanup();
    }
    if (secretary) {
      await db.delete(authSession).where(eq(authSession.userId, secretary.id));
    }
    await db.delete(regions).where(inArray(regions.id, regionIds));
  } finally {
    await closeDatabase();
  }
});

it("denies anonymous, non-secretary, and cross-origin account mutations", async () => {
  if (!resident || !secretary || !secretaryCookie) {
    throw new Error("User-management test accounts were not created");
  }

  const body = {
    name: "Rejected Account",
    email: targetEmail,
    password: targetPassword,
    role: "bendahara",
    regionId: null,
  };
  const anonymousResponse = await POST(managementRequest("POST", body));
  const residentCookie = await signIn(resident);
  const residentResponse = await POST(
    managementRequest("POST", body, residentCookie),
  );
  const selfRoleChangeResponse = await PATCH(
    managementRequest(
      "PATCH",
      { userId: secretary.id, role: "ketua" },
      secretaryCookie,
    ),
  );
  const residentUpdateResponse = await PATCH(
    managementRequest(
      "PATCH",
      { userId: "unmanaged-user", isActive: false },
      residentCookie,
    ),
  );
  const crossOriginResponse = await POST(
    managementRequest(
      "POST",
      body,
      secretaryCookie,
      "https://untrusted.example",
    ),
  );
  const missingRegionResponse = await POST(
    managementRequest(
      "POST",
      {
        ...body,
        role: "seksi_operasional",
      },
      secretaryCookie,
    ),
  );
  const nonexistentRegionResponse = await POST(
    managementRequest(
      "POST",
      {
        ...body,
        role: "seksi_operasional",
        regionId: randomUUID(),
      },
      secretaryCookie,
    ),
  );

  expect(anonymousResponse.status).toBe(401);
  expect(residentResponse.status).toBe(403);
  expect(selfRoleChangeResponse.status).toBe(403);
  expect(residentUpdateResponse.status).toBe(403);
  expect(crossOriginResponse.status).toBe(403);
  expect(missingRegionResponse.status).toBe(400);
  expect(nonexistentRegionResponse.status).toBe(400);

  const unchangedSecretary = await db
    .select({ role: authUser.role })
    .from(authUser)
    .where(eq(authUser.id, secretary.id));
  const users = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, targetEmail));
  expect(unchangedSecretary[0]?.role).toBe("sekretaris");
  expect(users).toHaveLength(0);
});

it("creates region-scoped staff accounts and records the acting secretary", async () => {
  if (!secretaryCookie || !secretary) {
    throw new Error("Secretary test account was not created");
  }

  const response = await POST(
    managementRequest(
      "POST",
      {
        name: "Managed Collector",
        email: targetEmail,
        password: targetPassword,
        role: "seksi_iuran",
        regionId: regionIds[0],
      },
      secretaryCookie,
    ),
  );
  expect(response.status).toBe(201);
  const user = managedUserSchema.parse(await response.json());
  managedUserId = user.id;

  expect(user).toMatchObject({
    email: targetEmail,
    role: "seksi_iuran",
    regionId: regionIds[0],
    isActive: true,
  });

  const createdAudits = await db
    .select({ id: auditLogs.id, actorId: auditLogs.actorId })
    .from(auditLogs)
    .where(
      and(eq(auditLogs.action, "user.create"), eq(auditLogs.entityId, user.id)),
    );
  expect(createdAudits).toHaveLength(1);
  expect(createdAudits[0]?.actorId).toBe(secretary.id);
});

it("revokes sessions when a user's region changes or account is disabled", async () => {
  if (!secretaryCookie || !managedUserId) {
    throw new Error("Managed user was not created");
  }

  const managedUser = {
    email: targetEmail,
    password: targetPassword,
  };
  const firstSessionCookie = await signIn(managedUser);
  const regionUpdate = await PATCH(
    managementRequest(
      "PATCH",
      { userId: managedUserId, regionId: regionIds[1] },
      secretaryCookie,
    ),
  );
  const firstSessions = await db
    .select({ id: authSession.id })
    .from(authSession)
    .where(eq(authSession.userId, managedUserId));
  const staleSessionResponse = await PATCH(
    managementRequest(
      "PATCH",
      { userId: managedUserId, isActive: false },
      firstSessionCookie,
    ),
  );

  expect(regionUpdate.status).toBe(200);
  expect(firstSessions).toHaveLength(0);
  expect(staleSessionResponse.status).toBe(401);

  const secondSessionCookie = await signIn(managedUser);
  const disableResponse = await PATCH(
    managementRequest(
      "PATCH",
      { userId: managedUserId, isActive: false },
      secretaryCookie,
    ),
  );
  const disabledSessions = await db
    .select({ id: authSession.id })
    .from(authSession)
    .where(eq(authSession.userId, managedUserId));
  const disabledUser = await db
    .select({ isActive: authUser.isActive })
    .from(authUser)
    .where(eq(authUser.id, managedUserId));
  const disabledSessionResponse = await PATCH(
    managementRequest(
      "PATCH",
      { userId: managedUserId, isActive: true },
      secondSessionCookie,
    ),
  );
  const disabledLogin = await auth.handler(
    new Request(signInUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: environment.BETTER_AUTH_URL,
      },
      body: JSON.stringify({
        email: targetEmail,
        password: targetPassword,
      }),
    }),
  );

  expect(disableResponse.status).toBe(200);
  expect(disabledSessions).toHaveLength(0);
  expect(disabledUser[0]?.isActive).toBe(false);
  expect(disabledSessionResponse.status).toBe(401);
  expect(disabledLogin.ok).toBe(false);
});
