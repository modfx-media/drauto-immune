import { RenderRoutedContent } from "@/components/cms/RenderRoutedContent";
import { queryRoutedContentByPath } from "@/lib/cms/queries";

/**
 * Query-first overlay (payload-cms-integration skill):
 * published CMS doc wins; otherwise render hardcoded children.
 * Public renders never read draft state; drafts render from /next/draft.
 */
export async function CMSRoute({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const routed = await queryRoutedContentByPath(path);
  if (!routed) return children;

  return <RenderRoutedContent routed={routed} fallback={children} />;
}
