import { draftMode } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { LivePreviewListener } from "@/components/cms/LivePreviewListener";
import DraftDocView from "@/components/cms/DraftDocView";
import { RenderRoutedContent } from "@/components/cms/RenderRoutedContent";
import { queryDraftRoutedContentByPath } from "@/lib/cms/queries";
import { normalizeCmsPath } from "@/lib/cms/url";

/**
 * Editor-only draft renderer. proxy.ts rewrites cookie-bearing public requests
 * here, so public pages never call draftMode() and stay cacheable.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ path?: string[] }>;
};

function publicPathFor(segments: string[] | undefined): string {
  const path = normalizeCmsPath(`/${(segments ?? []).join("/")}`);
  if (!path) notFound();
  return path;
}

function publicUrlFor(path: string): string {
  return path === "/" ? "/" : `${path}/`;
}

function redirectToPublic(path: string): never {
  redirect(`${publicUrlFor(path)}?cms_draft=off`);
}

export default async function DraftPreviewPage({ params }: Props) {
  const { path: segments } = await params;
  const path = publicPathFor(segments);

  const draft = await draftMode();
  if (!draft.isEnabled) redirectToPublic(path);

  const routed = await queryDraftRoutedContentByPath(path);
  if (!routed) redirectToPublic(path);

  return (
    <>
      <LivePreviewListener />
      <RenderRoutedContent routed={routed} fallback={<DraftDocView doc={routed.doc} />} />
    </>
  );
}
