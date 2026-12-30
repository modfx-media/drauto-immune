/**
 * Guard the keep-last-good cache contract:
 * cached reads throw, and the public fallback path calls connection().
 */
import { readFileSync } from "node:fs";
import { withCMS } from "../lib/cms/safe";

function read(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const safe = read("lib/cms/safe.ts");
assert(safe.includes('await import("next/server")'), "safe.ts must load connection() on the fallback path");
assert(safe.includes("await connection()"), "safe.ts fallback path must call connection()");
assert(safe.includes("phase-production-build"), "safe.ts must allow build-time fallbacks");
assert(!/return fallback;\s*}\s*}/.test(safe.split("serveUncachedFallback")[0] ?? ""), "withCMS must not return a fallback");

const queries = read("lib/cms/queries.ts");
assert(!queries.includes("withCMS(() => loadPublishedRoutedContent(normalized), null)"), "routed CMS reads must throw");
assert(!queries.includes("withCMS(() => loadPublishedPosts(), null)"), "post list reads must throw");
assert(!queries.includes("withCMS(() => loadSitemapEntries(), null)"), "sitemap reads must throw");
assert(!queries.includes("withCMS(() => loadGlobal(slug), null)"), "global reads must throw");

const reviews = read("lib/google-reviews.ts");
assert(reviews.includes("AbortSignal.timeout"), "Places fetch must time out");
assert(reviews.includes("throw new Error"), "Places failures must throw");
assert(reviews.includes("await connection()"), "Places fallback path must call connection()");
assert(!reviews.includes("return fallbackPayload();\n      }"), "Places catch must not return a cached fallback");

const sitemap = read("app/sitemap.ts");
assert(sitemap.includes("throw error"), "sitemap runtime failures must throw");
assert(sitemap.includes("phase-production-build"), "sitemap build failures may use the static URL list");

const cmsRoute = read("components/cms/CMSRoute.tsx");
assert(cmsRoute.includes('missing === "notFound"'), "CMS-only routes must distinguish a miss from an error");
assert(cmsRoute.includes("throw error"), "CMS-only lookup errors must throw");

let threw = false;
try {
  await withCMS(async () => {
    throw new Error("simulated database failure");
  });
} catch (error) {
  threw = error instanceof Error && error.message === "simulated database failure";
}
assert(threw, "withCMS must rethrow read failures");

console.log("keep-last-good check passed");
