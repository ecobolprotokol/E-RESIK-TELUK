import { getEnvironment } from "@/env";
import { auth } from "@/lib/auth";
import {
  canAccess,
  roleRequiresRegion,
  toAccessActor,
  type AccessPermission,
} from "@/lib/access-control";

const trustedOrigin = new URL(getEnvironment().APP_URL).origin;

export type RequestAuthorization =
  | { authorized: true; actor: NonNullable<ReturnType<typeof toAccessActor>> }
  | { authorized: false; response: Response };

export async function authorizeRequest(
  request: Request,
  permission: AccessPermission,
): Promise<RequestAuthorization> {
  const origin = request.headers.get("origin");
  if (!origin || !isSameOrigin(origin)) {
    return {
      authorized: false,
      response: Response.json(
        { message: "Asal permintaan tidak diizinkan." },
        { status: 403 },
      ),
    };
  }

  return authorizeAuthenticatedSession(request, permission);
}

export async function authorizeReadRequest(
  request: Request,
  permission: AccessPermission,
): Promise<RequestAuthorization> {
  return authorizeAuthenticatedSession(request, permission);
}

async function authorizeAuthenticatedSession(
  request: Request,
  permission: AccessPermission,
): Promise<RequestAuthorization> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user.isActive) {
    return {
      authorized: false,
      response: Response.json(
        { message: "Sesi tidak valid." },
        { status: 401 },
      ),
    };
  }

  const actor = toAccessActor(session.user);
  const scope =
    actor && roleRequiresRegion(actor.role)
      ? { regionId: actor.regionId }
      : undefined;
  if (!actor || !canAccess(actor, permission, scope)) {
    return {
      authorized: false,
      response: Response.json(
        { message: "Anda tidak memiliki hak akses." },
        { status: 403 },
      ),
    };
  }

  return { authorized: true, actor };
}

function isSameOrigin(origin: string): boolean {
  try {
    return new URL(origin).origin === trustedOrigin;
  } catch (error) {
    if (error instanceof TypeError) {
      return false;
    }

    throw error;
  }
}
