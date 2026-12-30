import { notFound } from "next/navigation";
import { RenderRoutedContent } from "@/components/cms/RenderRoutedContent";
import { queryRoutedContentByPath } from "@/lib/cms/queries";
import { isProductionBuild, serveUncachedFallback } from "@/lib/cms/safe";

/**
 * Query-first overlay (payload-cms-integration skill):
 * published CMS doc wins; otherwise render hardcoded children.
 * Public renders never read draft state; drafts render from /next/draft.
 *
 * A successful lookup with no doc is a real miss. A failed lookup throws
 * at runtime for CMS-only routes so a database blip cannot cache a 404.
 * Designed pages keep their fallback, but only on an uncached render.
 */
export async function CMSRoute({
  path,
  children,
  missing = "fallback",
}: {
  path: string;
  children: React.ReactNode;
  missing?: "fallback" | "notFound";
}) {
  let routed;
  try {
    routed = await queryRoutedContentByPath(path);
  } catch (error) {
    if (missing === "notFound" && !isProductionBuild()) throw error;
    return serveUncachedFallback(children, error);
  }

  if (!routed) {
    if (missing === "notFound") notFound();
    return children;
  }

  return <RenderRoutedContent routed={routed} fallback={children} />;
}
