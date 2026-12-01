import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDatabase, db } from "../../src/db";
import { auth } from "../../src/lib/auth";
import { getEnvironment } from "../../src/env";
import { authSession, authUser } from "../../src/db/schema";
import { createAuthTestUser } from "../support/create-auth-user";

const environment = getEnvironment();
const signInUrl = new URL(
  "/api/auth/sign-in/email",
  environment.BETTER_AUTH_URL,
);
const signUpUrl = new URL(
  "/api/auth/sign-up/email",
  environment.BETTER_AUTH_URL,
);
let testUser: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;

function authRequest(url: URL, body: Record<string, string>): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: environment.BETTER_AUTH_URL,
    },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  testUser = await createAuthTestUser();
});

afterAll(async () => {
  try {
    if (testUser) {
      await testUser.cleanup();
    }
  } finally {
    await closeDatabase();
  }
});

it("signs in against PostgreSQL and issues an HTTP-only session cookie", async () => {
  if (!testUser) {
    throw new Error("Authentication integration user was not created");
  }

  const response = await auth.handler(
    authRequest(signInUrl, {
      email: testUser.email,
      password: testUser.password,
    }),
  );

  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toMatch(/httponly/i);

  const sessions = await db
    .select({ id: authSession.id })
    .from(authSession)
    .where(eq(authSession.userId, testUser.id));

  expect(sessions.length).toBeGreaterThan(0);
});

it("does not create a session for a disabled account", async () => {
  if (!testUser) {
    throw new Error("Authentication integration user was not created");
  }

  await db
    .update(authUser)
    .set({ isActive: false })
    .where(eq(authUser.id, testUser.id));

  try {
    const sessionsBeforeSignIn = await db
      .select({ id: authSession.id })
      .from(authSession)
      .where(eq(authSession.userId, testUser.id));
    const response = await auth.handler(
      authRequest(signInUrl, {
        email: testUser.email,
        password: testUser.password,
      }),
    );
    const sessionsAfterSignIn = await db
      .select({ id: authSession.id })
      .from(authSession)
      .where(eq(authSession.userId, testUser.id));

    expect(response.ok).toBe(false);
    expect(sessionsAfterSignIn).toHaveLength(sessionsBeforeSignIn.length);
  } finally {
    await db
      .update(authUser)
      .set({ isActive: true })
      .where(eq(authUser.id, testUser.id));
  }
});

it("rejects public account registration", async () => {
  if (!testUser) {
    throw new Error("Authentication integration user was not created");
  }

  const email = `signup-${testUser.id}@example.test`;
  const response = await auth.handler(
    authRequest(signUpUrl, {
      email,
      name: "Unexpected Public Account",
      password: testUser.password,
    }),
  );
  const createdUsers = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, email));

  expect(response.status).toBe(400);
  expect(createdUsers).toHaveLength(0);
});
