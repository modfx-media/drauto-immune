/** Next sets this during `next build` page-data collection. */
export function isProductionBuild(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

/**
 * Run CMS work with a hard timeout so Vercel SSG cannot hang on Neon/Payload
 * cold starts. Failures throw so `unstable_cache` never stores a fallback.
 */
export async function withCMS<T>(fn: () => Promise<T>): Promise<T> {
  const timeoutMs = isProductionBuild() ? 5_000 : 20_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fn(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`[cms] timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Designed fallback for a failed read. During `next build`, return it so an
 * unreachable database still produces a deployable site. At runtime, call
 * `connection()` first so this render is dynamic and is not written into the
 * ISR cache. A later ISR regeneration that hits the same failure throws
 * before it can replace the last good page... callers that must keep the
 * last good page should rethrow at runtime instead of calling this.
 *
 * Route `revalidate` is a static export, so a build-time fallback page keeps
 * the route's 3600s window and is refreshed by the existing on-demand
 * `revalidateTag("cms")` / `revalidatePath` hooks. Next does not allow a
 * separate 60s revalidate only on the fallback path.
 */
export async function serveUncachedFallback<T>(fallback: T, error: unknown): Promise<T> {
  console.error("[cms]", error);
  if (isProductionBuild()) return fallback;
  const { connection } = await import("next/server");
  await connection();
  return fallback;
}
