export class AppError extends Error {}
export type Result = { error?: string; id?: string };
/** Runs a service call and converts expected errors into a safe message for the UI. */
export async function run(fn: () => Promise<string | void>): Promise<Result> {
  try { const id = await fn(); return id ? { id } : {}; }
  catch (e) {
    if (e instanceof AppError) return { error: e.message };
    console.error(e); return { error: "Something went wrong. Please try again." };
  }
}
