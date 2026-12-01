import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  authAccount,
  authSession,
  authUser,
  authVerification,
} from "@/db/schema";
import { applicationRoles } from "@/lib/roles";
import { getEnvironment } from "@/env";

const environment = getEnvironment();

export const auth = betterAuth({
  appName: "E-RESIK TELUK",
  baseURL: environment.BETTER_AUTH_URL,
  secret: environment.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: authUser,
      session: authSession,
      account: authAccount,
      verification: authVerification,
    },
    transaction: true,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  user: {
    additionalFields: {
      role: {
        type: [...applicationRoles],
        required: true,
        defaultValue: "warga",
        input: false,
      },
      regionId: {
        type: "string",
        required: false,
        input: false,
      },
      isActive: {
        type: "boolean",
        required: true,
        defaultValue: true,
        input: false,
      },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const [user] = await db
            .select({ isActive: authUser.isActive })
            .from(authUser)
            .where(eq(authUser.id, session.userId))
            .limit(1);

          return user?.isActive ? undefined : false;
        },
      },
    },
  },
});
