export async function getResponseFailureMessage(
  response: Response,
): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
    ) {
      return body.message;
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      return "Respons server tidak valid.";
    }

    throw error;
  }

  return "Permintaan tidak dapat diproses.";
}
