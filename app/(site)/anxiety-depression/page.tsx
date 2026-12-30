import type { Metadata } from "next";
import ConditionRoute from "@/components/pages/conditions/ConditionRoute";
import { cmsMetadata } from "@/lib/cms/metadata";
import { buildMetadata } from "@/lib/content";
import { getConditionEnrichment } from "@/content/condition-enrichment";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const enrichment = getConditionEnrichment("anxiety-depression");
  const fallback = buildMetadata("anxiety-depression");
  if (enrichment?.pageTitle || enrichment?.metaDescription) {
    return cmsMetadata("/anxiety-depression", {
      ...fallback,
      title: enrichment.pageTitle ?? fallback.title,
      description: enrichment.metaDescription ?? fallback.description,
      openGraph: {
        ...fallback.openGraph,
        title: enrichment.pageTitle ?? fallback.openGraph?.title,
        description: enrichment.metaDescription ?? fallback.openGraph?.description,
      },
    });
  }
  return cmsMetadata("/anxiety-depression", () => buildMetadata("anxiety-depression"));
}

export default function Page() {
  return <ConditionRoute slug="anxiety-depression" />;
}
