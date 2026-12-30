import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { CASE_VARIANT_REDIRECTS } from "@/lib/seo-redirects";

/**
 * Case-sensitive 301s for path casing typos. next.config redirects are
 * matched case-insensitively and would loop live lowercase canonicals
 * (see CASE_VARIANT_REDIRECTS note in lib/seo-redirects.ts).
 */
const CASE_REDIRECT_MAP = new Map<string, string>();
for (const redirect of CASE_VARIANT_REDIRECTS) {
  const dest = redirect.destination.endsWith("/")
    ? redirect.destination
    : `${redirect.destination}/`;
  CASE_REDIRECT_MAP.set(redirect.source, dest);
  if (redirect.source.endsWith("/")) {
    CASE_REDIRECT_MAP.set(redirect.source.slice(0, -1), dest);
  } else {
    CASE_REDIRECT_MAP.set(`${redirect.source}/`, dest);
  }
}

/** Next's draft-mode cookie. Set by /next/preview, cleared by /next/exit-preview. */
const DRAFT_COOKIE = "__prerender_bypass";
/** Public redirect target after a draft lookup finds nothing. Skips the draft rewrite. */
const DRAFT_OFF_PARAM = "cms_draft";

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  const target = CASE_REDIRECT_MAP.get(pathname);
  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.redirect(url, 301);
  }

  // Draft reads run only on /next/draft so public pages stay static and cacheable.
  if (request.cookies.has(DRAFT_COOKIE) && searchParams.get(DRAFT_OFF_PARAM) !== "off") {
    const url = request.nextUrl.clone();
    url.pathname = `/next/draft${pathname}`;
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  // Skip API, admin, the Next/draft internals, static assets, and anything with a file extension.
  matcher: ["/((?!api(?:/|$)|admin(?:/|$)|next(?:/|$)|_next/|.*\\..*).*)"],
};
