import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CMSRoute } from "@/components/cms/CMSRoute";
import JsonLd from "@/components/JsonLd";
import AreaPageTemplate from "@/components/pages/areas/AreaPageTemplate";
import { getState, buildStateHubContent } from "@/content/national-data";
import { cmsMetadata } from "@/lib/cms/metadata";
import { buildStateHubJsonLd } from "@/lib/national-jsonld";
import { areaOgImage, SITE_URL } from "@/lib/site";

export const revalidate = 3600;

export async function generateStaticParams() {
  return [{ state: "colorado" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string }>;
}): Promise<Metadata> {
  const { state: stateSlug } = await params;
  const state = getState(stateSlug);
  if (!state || state.slug !== "colorado") return {};
  const page = buildStateHubContent(state);
  const canonical = `${SITE_URL}/areas-we-serve/${state.slug}/`;
  return cmsMetadata(`/areas-we-serve/${state.slug}`, {
    title: page.title,
    description: page.metaDescription,
    alternates: { canonical },
    openGraph: {
      title: page.title,
      description: page.metaDescription,
      url: canonical,
      type: "website",
      images: [areaOgImage(undefined, page.title)],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.metaDescription,
      images: [areaOgImage().url],
    },
  });
}

/** Colorado gets a bonus links section to its dedicated Front Range city pages (see content/national-data.ts). */
const FRONT_RANGE_SECTION = {
  heading: "Front Range Cities",
  paragraphs: [
    "A large share of our patients live along the Front Range, from Boulder and Denver north through Longmont and Fort Collins, and south toward Colorado Springs. Because every visit is conducted by telehealth, there's no commute, no waiting room, and no need to take extra time off work for an in-office visit.",
  ],
  links: [{ label: "Denver", href: "/areas-we-serve/colorado/denver/" }, { label: "About the Boulder practice", href: "/about-us/" }],
};

export default async function StateHubPage({
  params,
}: {
  params: Promise<{ state: string }>;
}) {
  const { state: stateSlug } = await params;
  const state = getState(stateSlug);
  if (!state || state.slug !== "colorado") notFound();

  const page = buildStateHubContent(state);
  const isColorado = state.slug === "colorado";
  const sections = isColorado ? [...page.sections, FRONT_RANGE_SECTION] : page.sections;

  return (
    <CMSRoute path={`/areas-we-serve/${state.slug}`}>
    <>
      <JsonLd blocks={buildStateHubJsonLd(state, page)} />
      <AreaPageTemplate
        content={{
          eyebrow: "Telehealth Service Area",
          h1: page.h1,
          accent: page.accent,
          heroSubhead: page.heroSubhead,
          intro: page.intro,
          sections,
          faqs: page.faqs,
          breadcrumb: [
            { label: "Home", href: "/" },
            { label: "Areas We Serve", href: "/areas-we-serve/" },
            { label: state.name },
          ],
        }}
      />
    </>
    </CMSRoute>
  );
}
