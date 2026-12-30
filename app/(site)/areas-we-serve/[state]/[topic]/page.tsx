import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CMSRoute } from "@/components/cms/CMSRoute";
import JsonLd from "@/components/JsonLd";
import AreaPageTemplate from "@/components/pages/areas/AreaPageTemplate";
import {
  getState,
  getStateSlugs,
  getStateCondition,
  getStateConditionSlugs,
  getFrontRangeCity,
  buildStateConditionContent,
  buildFrontRangeCityContent,
} from "@/content/national-data";
import { buildStateConditionJsonLd, buildFrontRangeCityJsonLd } from "@/lib/national-jsonld";
import { cmsMetadata } from "@/lib/cms/metadata";
import { areaOgImage, SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/** Colorado also serves Denver at this route position; all states serve condition pages. */
export async function generateStaticParams() {
  const params: { state: string; topic: string }[] = [];
  for (const state of getStateSlugs()) {
    for (const condition of getStateConditionSlugs()) {
      params.push({ state, topic: condition });
    }
    if (state === "colorado") {
      params.push({ state, topic: "denver" });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string; topic: string }>;
}): Promise<Metadata> {
  const { state: stateSlug, topic } = await params;
  const state = getState(stateSlug);
  if (!state) return {};

  const condition = getStateCondition(topic);
  if (condition) {
    const page = buildStateConditionContent(state, condition);
    const canonical = `${SITE_URL}/areas-we-serve/${state.slug}/${condition.slug}/`;
    return cmsMetadata(`/areas-we-serve/${state.slug}/${condition.slug}`, {
      title: page.title,
      description: page.metaDescription,
      alternates: { canonical },
      openGraph: {
        title: page.title,
        description: page.metaDescription,
        url: canonical,
        type: "website",
        images: [areaOgImage(condition.slug, page.title)],
      },
      twitter: {
        card: "summary_large_image",
        title: page.title,
        description: page.metaDescription,
        images: [areaOgImage(condition.slug).url],
      },
    });
  }

  const city = state.slug === "colorado" ? getFrontRangeCity(topic) : undefined;
  if (city?.slug === "denver") {
    const page = buildFrontRangeCityContent(city);
    const canonical = `${SITE_URL}/areas-we-serve/colorado/${city.slug}/`;
    return cmsMetadata(`/areas-we-serve/colorado/${city.slug}`, {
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

  return {};
}

export default async function StateTopicPage({
  params,
}: {
  params: Promise<{ state: string; topic: string }>;
}) {
  const { state: stateSlug, topic } = await params;
  const state = getState(stateSlug);
  if (!state) notFound();

  const condition = getStateCondition(topic);
  if (condition) {
    const page = buildStateConditionContent(state, condition);
    return (
      <CMSRoute path={`/areas-we-serve/${state.slug}/${condition.slug}`}>
        <>
          <JsonLd blocks={buildStateConditionJsonLd(state, condition, page)} />
          <AreaPageTemplate
            content={{
              eyebrow: "Telehealth Service Area",
              h1: page.h1,
              accent: page.accent,
              heroSubhead: page.heroSubhead,
              intro: page.intro,
              sections: page.sections,
              faqs: page.faqs,
              breadcrumb: [
                { label: "Home", href: "/" },
                { label: "Areas We Serve", href: "/areas-we-serve/" },
                { label: condition.name },
              ],
            }}
          />
        </>
      </CMSRoute>
    );
  }

  const city = state.slug === "colorado" ? getFrontRangeCity(topic) : undefined;
  if (city?.slug === "denver") {
    const page = buildFrontRangeCityContent(city);
    return (
      <CMSRoute path={`/areas-we-serve/colorado/${city.slug}`}>
        <>
          <JsonLd blocks={buildFrontRangeCityJsonLd(city, page)} />
          <AreaPageTemplate
            content={{
              eyebrow: "Telehealth Service Area",
              h1: page.h1,
              accent: page.accent,
              heroSubhead: page.heroSubhead,
              intro: page.intro,
              sections: page.sections,
              faqs: page.faqs,
              breadcrumb: [
                { label: "Home", href: "/" },
                { label: "Areas We Serve", href: "/areas-we-serve/" },
                { label: state.name, href: `/areas-we-serve/${state.slug}/` },
                { label: city.name },
              ],
            }}
          />
        </>
      </CMSRoute>
    );
  }

  notFound();
}
