export type JsonBodyResult = { ok: true; value: unknown } | { ok: false };

export async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  try {
    return { ok: true, value: await request.json() };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { ok: false };
    }

    throw error;
  }
}
