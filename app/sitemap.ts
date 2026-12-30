import type { MetadataRoute } from "next";
import indexManifest from "@/content/data/index.json";
import { blogPostSlugs, isBlogPostSlug } from "@/lib/blog-posts";
import { isCodeOwnedMatrixPath } from "@/lib/cms/matrix-paths";
import { querySitemapEntries, type SitemapDoc } from "@/lib/cms/queries";
import { normalizeCmsPath, publicUrlFromCmsPath } from "@/lib/cms/url";
import { getPageContent } from "@/lib/content";
import { redirectedSitemapPaths } from "@/lib/seo-redirects";
import { SITE_URL } from "@/lib/site";
import { LEARN_PAGES } from "@/content/learn-data";
import { STATE_CONDITIONS, STATES } from "@/content/national-data";


export const revalidate = 3600;
const NATIONAL_DATE_PUBLISHED = new Date("2026-09-29");
const REDIRECTED = redirectedSitemapPaths();

function pathFromSitemapUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return normalizeCmsPath(parsed.pathname);
  } catch {
    return null;
  }
}

function isRedirectedPath(path: string | null | undefined): boolean {
  if (!path) return false;
  const normalized = path.replace(/\/$/, "") || "/";
  return REDIRECTED.has(normalized);
}

function hardcodedSitemap(): MetadataRoute.Sitemap {
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  const push = (entry: MetadataRoute.Sitemap[number], keyPath: string) => {
    const normalized = keyPath.replace(/\/$/, "") || "/";
    if (isRedirectedPath(normalized) || seen.has(normalized)) return;
    seen.add(normalized);
    entries.push(entry);
  };

  for (const entry of indexManifest) {
    const path = normalizeCmsPath(entry.path) ?? entry.path.replace(/\/$/, "");
    if (isRedirectedPath(path)) continue;
    const page = getPageContent(entry.key);
    const isPost = isBlogPostSlug(entry.key);
    const lastModified = page?.dateModified ? new Date(page.dateModified) : undefined;
    push(
      {
        url: `${SITE_URL}${entry.path.endsWith("/") ? entry.path : `${entry.path}/`}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: isPost || entry.key === "blog" ? "weekly" : "monthly",
        priority: entry.path === "/" ? 1 : isPost ? 0.6 : 0.7,
      },
      path,
    );
  }

  // Ensure every live blog post is listed (including posts missing from index.json).
  for (const slug of blogPostSlugs) {
    if (isRedirectedPath(`/${slug}`)) continue;
    const page = getPageContent(slug);
    const lastModified = page?.dateModified ? new Date(page.dateModified) : undefined;
    push(
      {
        url: `${SITE_URL}/${slug}/`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: "weekly",
        priority: 0.6,
      },
      `/${slug}`,
    );
  }

  // Privacy policy and other hardcoded marketing pages not always in the crawl index.
  push(
    {
      url: `${SITE_URL}/privacy-policy/`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    "/privacy-policy",
  );

  push(
    {
      url: `${SITE_URL}/careers/`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    "/careers",
  );

  push(
    {
      url: `${SITE_URL}/areas-we-serve/`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    "/areas-we-serve",
  );
  push(
    {
      url: `${SITE_URL}/areas-we-serve/colorado/`,
      lastModified: NATIONAL_DATE_PUBLISHED,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    "/areas-we-serve/colorado",
  );
  push(
    {
      url: `${SITE_URL}/areas-we-serve/colorado/denver/`,
      lastModified: NATIONAL_DATE_PUBLISHED,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    "/areas-we-serve/colorado/denver",
  );

  for (const state of STATES) {
    for (const condition of STATE_CONDITIONS) {
      push(
        {
          url: `${SITE_URL}/areas-we-serve/${state.slug}/${condition.slug}/`,
          lastModified: NATIONAL_DATE_PUBLISHED,
          changeFrequency: "monthly",
          priority: 0.55,
        },
        `/areas-we-serve/${state.slug}/${condition.slug}`,
      );
    }
  }

  push({ url: `${SITE_URL}/learn/`, changeFrequency: "weekly", priority: 0.6 }, "/learn");
  for (const page of LEARN_PAGES) {
    push(
      {
        url: `${SITE_URL}/learn/${page.slug}/`,
        lastModified: new Date(page.dateModified),
        changeFrequency: "monthly",
        priority: 0.6,
      },
      `/learn/${page.slug}`,
    );
  }

  return entries;
}

export function mergeSitemapEntries(
  fallback: MetadataRoute.Sitemap,
  cms: SitemapDoc[] | null,
): MetadataRoute.Sitemap {
  if (!cms) return fallback;

  const byPath = new Map(cms.map((doc) => [normalizeCmsPath(doc.path) ?? doc.path, doc]));
  const kept = fallback.filter((entry) => {
    const path = pathFromSitemapUrl(entry.url);
    if (isRedirectedPath(path)) return false;
    if (!path) return true;
    const doc = byPath.get(path);
    if (!doc) return true;
    // Production stubs for these URLs are flagged noIndex + excludeFromSitemap.
    // The rendered pages are the code templates (200, self-canonical, indexable),
    // so the flags must not remove them. Other CMS flags still apply.
    if (isCodeOwnedMatrixPath(path)) return true;
    return !doc.noIndex && !doc.excludeFromSitemap;
  });

  const present = new Set(
    kept.map((entry) => pathFromSitemapUrl(entry.url)).filter((path): path is string => Boolean(path)),
  );

  const merged = kept.map((entry) => {
    const path = pathFromSitemapUrl(entry.url);
    const doc = path ? byPath.get(path) : undefined;
    const stamp = doc?.sourceUpdatedAt || doc?.updatedAt;
    if (!stamp) return entry;
    return { ...entry, lastModified: new Date(stamp) };
  });

  for (const doc of cms) {
    const path = normalizeCmsPath(doc.path);
    if (!path) continue;
    if ((doc.noIndex || doc.excludeFromSitemap) && !isCodeOwnedMatrixPath(path)) continue;
    if (isRedirectedPath(path)) continue;
    if (present.has(path)) continue;
    merged.push({
      url: publicUrlFromCmsPath(path),
      lastModified:
        doc.sourceUpdatedAt || doc.updatedAt
          ? new Date(doc.sourceUpdatedAt || doc.updatedAt || "")
          : undefined,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }

  return merged;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    return mergeSitemapEntries(hardcodedSitemap(), await querySitemapEntries());
  } catch (error) {
    // A failed regeneration must throw so Next keeps the previous sitemap.
    // During `next build`, fall back to the designed URL list so the build succeeds.
    if (process.env.NEXT_PHASE === "phase-production-build") {
      console.error("[cms]", error);
      return hardcodedSitemap();
    }
    throw error;
  }
}
