import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { PATCH as patchTariff } from "../../src/app/api/tariffs/route";
import { POST as postTariff } from "../../src/app/api/tariffs/route";
import { closeDatabase, db } from "../../src/db";
import {
  auditLogs,
  authSession,
  customerCategories,
  notifications,
  regions,
  tariffs,
} from "../../src/db/schema";
import { auth } from "../../src/lib/auth";
import { getEnvironment } from "../../src/env";
import { createAuthTestUser } from "../support/create-auth-user";

const environment = getEnvironment();
const signInUrl = new URL(
  "/api/auth/sign-in/email",
  environment.BETTER_AUTH_URL,
);
const fixture = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
let treasurer: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let chair: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let treasurerCookie: string | undefined;
let chairCookie: string | undefined;
let secretaryCookie: string | undefined;
let categoryId: string | undefined;
let regionId: string | undefined;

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

function apiRequest(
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

  return new Request(new URL("/api/tariffs", environment.APP_URL), {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

function proposalInput(effectiveFrom: string, region = false) {
  return {
    categoryId,
    regionId: region ? regionId : null,
    amountRupiah: 25_000,
    effectiveFrom,
    legalBasis: "Peraturan Kelurahan 1/2027",
  };
}

beforeAll(async () => {
  treasurer = await createAuthTestUser({ role: "bendahara" });
  chair = await createAuthTestUser({ role: "ketua" });
  secretary = await createAuthTestUser({ role: "sekretaris" });
  treasurerCookie = await signIn(treasurer);
  chairCookie = await signIn(chair);
  secretaryCookie = await signIn(secretary);

  categoryId = randomUUID();
  regionId = randomUUID();
  await db.insert(customerCategories).values({
    id: categoryId,
    name: `Tariff Category ${fixture}`,
  });
  await db.insert(regions).values({
    id: regionId,
    code: `TRF${fixture}`,
    name: "Tariff Test Region",
    level: "rw",
    parentId: null,
  });
});

afterAll(async () => {
  try {
    for (const user of [secretary, chair, treasurer]) {
      if (user) {
        await db.delete(authSession).where(eq(authSession.userId, user.id));
      }
    }
  } finally {
    await closeDatabase();
  }
});

it("denies anonymous, non-authorized, and cross-origin tariff actions", async () => {
  if (!treasurerCookie || !chairCookie || !secretaryCookie) {
    throw new Error("Tariff integration test sessions were not created");
  }

  const input = proposalInput("2027-01-01");
  const anonymousProposal = await postTariff(apiRequest("POST", input));
  const chairProposal = await postTariff(
    apiRequest("POST", input, chairCookie),
  );
  const secretaryProposal = await postTariff(
    apiRequest("POST", input, secretaryCookie),
  );
  const crossOriginProposal = await postTariff(
    apiRequest("POST", input, treasurerCookie, "https://untrusted.example"),
  );
  const treasurerDecision = await patchTariff(
    apiRequest(
      "PATCH",
      {
        id: randomUUID(),
        status: "disetujui",
        reason: "Tidak berwenang",
      },
      treasurerCookie,
    ),
  );

  expect(anonymousProposal.status).toBe(401);
  expect([
    chairProposal.status,
    secretaryProposal.status,
    crossOriginProposal.status,
    treasurerDecision.status,
  ]).toEqual([403, 403, 403, 403]);
});

it("records and approves a version once, with audit and atomic notifications", async () => {
  if (!treasurer || !chair || !treasurerCookie || !chairCookie) {
    throw new Error("Tariff test accounts were not created");
  }

  const input = proposalInput("2027-02-01", true);
  const created = await postTariff(apiRequest("POST", input, treasurerCookie));
  expect(created.status).toBe(201);
  const body: unknown = await created.json();
  if (typeof body !== "object" || body === null || !("id" in body)) {
    throw new Error("Tariff proposal response did not contain its ID");
  }
  const tariffId = body.id;
  if (typeof tariffId !== "string") {
    throw new Error("Tariff proposal response contained an invalid ID");
  }

  const duplicate = await postTariff(
    apiRequest("POST", input, treasurerCookie),
  );
  expect(duplicate.status).toBe(409);

  const proposalAudit = await db
    .select({ action: auditLogs.action, actorId: auditLogs.actorId })
    .from(auditLogs)
    .where(
      and(eq(auditLogs.entityType, "tariff"), eq(auditLogs.entityId, tariffId)),
    );
  const proposalNotifications = await db
    .select({ recipientId: notifications.recipientId })
    .from(notifications)
    .where(eq(notifications.entityId, tariffId));
  expect(proposalAudit).toEqual([
    { action: "tariff.propose", actorId: treasurer.id },
  ]);
  expect(proposalNotifications).toContainEqual({ recipientId: chair.id });

  const missingReason = await patchTariff(
    apiRequest(
      "PATCH",
      { id: tariffId, status: "disetujui", reason: " " },
      chairCookie,
    ),
  );
  expect(missingReason.status).toBe(400);

  const approved = await patchTariff(
    apiRequest(
      "PATCH",
      {
        id: tariffId,
        status: "disetujui",
        reason: "Sesuai dasar hukum yang berlaku.",
      },
      chairCookie,
    ),
  );
  expect(approved.status).toBe(204);

  const [approvedTariff] = await db
    .select()
    .from(tariffs)
    .where(eq(tariffs.id, tariffId));
  expect(approvedTariff).toMatchObject({
    amountRupiah: 25_000,
    status: "disetujui",
    proposedBy: treasurer.id,
    decidedBy: chair.id,
    decisionReason: "Sesuai dasar hukum yang berlaku.",
  });

  const repeatedDecision = await patchTariff(
    apiRequest(
      "PATCH",
      {
        id: tariffId,
        status: "ditolak",
        reason: "Keputusan lain",
      },
      chairCookie,
    ),
  );
  expect(repeatedDecision.status).toBe(409);

  await expect(
    db
      .update(tariffs)
      .set({ amountRupiah: 30_000 })
      .where(eq(tariffs.id, tariffId)),
  ).rejects.toThrow();
  await expect(
    db.delete(tariffs).where(eq(tariffs.id, tariffId)),
  ).rejects.toThrow();

  const decisionAudit = await db
    .select({ action: auditLogs.action, actorId: auditLogs.actorId })
    .from(auditLogs)
    .where(
      and(eq(auditLogs.entityType, "tariff"), eq(auditLogs.entityId, tariffId)),
    );
  const decisionNotifications = await db
    .select({ recipientId: notifications.recipientId })
    .from(notifications)
    .where(
      and(
        eq(notifications.entityId, tariffId),
        eq(notifications.recipientId, treasurer.id),
      ),
    );
  expect(decisionAudit.map(({ action }) => action)).toEqual([
    "tariff.propose",
    "tariff.disetujui",
  ]);
  expect(decisionAudit.every(({ actorId }) => actorId !== null)).toBe(true);
  expect(decisionNotifications).toHaveLength(1);
});

it("requires a reason to reject and permits a replacement after rejection", async () => {
  if (!treasurerCookie || !chairCookie) {
    throw new Error("Tariff test sessions were not created");
  }

  const input = proposalInput("2027-03-01");
  const created = await postTariff(apiRequest("POST", input, treasurerCookie));
  expect(created.status).toBe(201);
  const body: unknown = await created.json();
  if (typeof body !== "object" || body === null || !("id" in body)) {
    throw new Error("Tariff proposal response did not contain its ID");
  }
  const tariffId = body.id;
  if (typeof tariffId !== "string") {
    throw new Error("Tariff proposal response contained an invalid ID");
  }

  const rejected = await patchTariff(
    apiRequest(
      "PATCH",
      {
        id: tariffId,
        status: "ditolak",
        reason: "Dasar hukum perlu dilengkapi.",
      },
      chairCookie,
    ),
  );
  expect(rejected.status).toBe(204);

  const replacement = await postTariff(
    apiRequest("POST", input, treasurerCookie),
  );
  expect(replacement.status).toBe(201);
});
