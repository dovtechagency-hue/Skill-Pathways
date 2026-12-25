import { FunctionsHttpError } from "@supabase/supabase-js";

/** Turns an Edge Function failure into a readable message. */
export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { error?: string };
      if (body?.error) return body.error;
    } catch {
      /* fall through */
    }
  }
  return fallback;
}
