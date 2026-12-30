import { unstable_cache } from "next/cache";
import type { Where } from "payload";
import { cmsCacheOptions } from "@/lib/cms/cache";
import { withCMS } from "@/lib/cms/safe";
import { normalizeCmsPath } from "@/lib/cms/url";

export type RoutedDoc = {
  collection: "pages" | "posts";
  doc: Record<string, unknown>;
};

export type CmsPostSummary = {
  slug: string;
  path: string;
  title: string;
  excerpt: string;
  publishedAt: string | null;
  metaImageUrl: string | null;
  metaImageAlt: string | null;
};

export type SitemapDoc = {
  path: string;
  updatedAt?: string;
  sourceUpdatedAt?: string;
  noIndex: boolean;
  excludeFromSitemap: boolean;
};

export type CmsGlobalSlug = "header" | "footer";

type LookupMode = "published" | "draft";

function cmsConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET);
}

async function getCmsPayload() {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import("payload"),
    import("@payload-config"),
  ]);
  return getPayload({ config });
}

function scopeToMode(where: Where, mode: LookupMode): Where {
  if (mode === "draft") return where;
  return { and: [where, { _status: { equals: "published" } }] };
}

async function findOne(
  payload: Awaited<ReturnType<typeof getCmsPayload>>,
  collection: "pages" | "posts",
  where: Where,
  mode: LookupMode,
): Promise<Record<string, unknown> | null> {
  const result = await payload.find({
    collection,
    where: scopeToMode(where, mode),
    limit: 1,
    pagination: false,
    draft: mode === "draft",
    overrideAccess: mode === "draft",
  });
  return (result.docs[0] as unknown as Record<string, unknown> | undefined) ?? null;
}

async function findRoutedDoc(
  payload: Awaited<ReturnType<typeof getCmsPayload>>,
  normalized: string,
  mode: LookupMode,
): Promise<RoutedDoc | null> {
  const pathWhere: Where = { path: { equals: normalized } };

  const page = await findOne(payload, "pages", pathWhere, mode);
  if (page) return { collection: "pages", doc: page };

  const post = await findOne(payload, "posts", pathWhere, mode);
  if (post) return { collection: "posts", doc: post };

  // Public blog URLs are /blog/:slug, but some CMS docs still store path as /:slug.
  const blogSlug = normalized.match(/^\/blog\/([^/]+)$/)?.[1];
  if (blogSlug) {
    const aliased = await findOne(
      payload,
      "posts",
      {
        or: [
          { slug: { equals: blogSlug } },
          { path: { equals: `/${blogSlug}` } },
          { path: { equals: `/blog/${blogSlug}` } },
        ],
      },
      mode,
    );
    if (aliased) return { collection: "posts", doc: aliased };
  }

  return null;
}

const loadPublishedRoutedContent = unstable_cache(
  async (normalized: string): Promise<RoutedDoc | null> => {
    const payload = await getCmsPayload();
    return findRoutedDoc(payload, normalized, "published");
  },
  ["cms-routed-content"],
  cmsCacheOptions("cms:pages", "cms:posts"),
);

export async function queryRoutedContentByPath(path: string): Promise<RoutedDoc | null> {
  if (!cmsConfigured()) return null;
  const normalized = normalizeCmsPath(path);
  if (!normalized) return null;
  return withCMS(() => loadPublishedRoutedContent(normalized), null);
}

/** Editor-only lookup for /next/draft. Never cached and never used by public routes. */
export async function queryDraftRoutedContentByPath(path: string): Promise<RoutedDoc | null> {
  if (!cmsConfigured()) return null;
  const normalized = normalizeCmsPath(path);
  if (!normalized) return null;
  return withCMS(async () => {
    const payload = await getCmsPayload();
    return findRoutedDoc(payload, normalized, "draft");
  }, null);
}

const loadPublishedPosts = unstable_cache(
  async (): Promise<CmsPostSummary[]> => {
    const payload = await getCmsPayload();
    const result = await payload.find({
      collection: "posts",
      where: {
        and: [{ path: { exists: true } }, { _status: { equals: "published" } }],
      },
      sort: "-publishedAt",
      limit: 1000,
      pagination: false,
      draft: false,
      depth: 1,
      overrideAccess: false,
    });

    return result.docs
      .map((raw) => {
        const doc = raw as unknown as Record<string, unknown>;
        const path = normalizeCmsPath(typeof doc.path === "string" ? doc.path : null);
        if (!path || path === "/") return null;
        const slug =
          (typeof doc.slug === "string" && doc.slug.trim()) ||
          path.split("/").filter(Boolean).pop() ||
          "";
        if (!slug) return null;

        const meta =
          doc.meta && typeof doc.meta === "object"
            ? (doc.meta as Record<string, unknown>)
            : {};
        const image = meta.image;
        let metaImageUrl: string | null = null;
        let metaImageAlt: string | null = null;
        if (image && typeof image === "object") {
          const media = image as Record<string, unknown>;
          metaImageUrl = typeof media.url === "string" ? media.url : null;
          metaImageAlt = typeof media.alt === "string" ? media.alt : null;
        }

        return {
          slug,
          path,
          title: typeof doc.title === "string" ? doc.title : slug,
          excerpt: typeof doc.excerpt === "string" ? doc.excerpt : "",
          publishedAt: typeof doc.publishedAt === "string" ? doc.publishedAt : null,
          metaImageUrl,
          metaImageAlt,
        } satisfies CmsPostSummary;
      })
      .filter((entry): entry is CmsPostSummary => Boolean(entry));
  },
  ["cms-published-posts"],
  cmsCacheOptions("cms:posts"),
);

/** Published posts for the blog hub + generateStaticParams (future-dated filtered by plugin). */
export async function queryPublishedPosts(): Promise<CmsPostSummary[] | null> {
  if (!cmsConfigured()) return null;
  return withCMS(() => loadPublishedPosts(), null);
}

export async function queryPublishedPostSlugs(): Promise<string[]> {
  const posts = await queryPublishedPosts();
  if (!posts) return [];
  return posts.map((post) => post.slug);
}

const loadSitemapEntries = unstable_cache(
  async (): Promise<SitemapDoc[]> => {
    const payload = await getCmsPayload();
    const where: Where = {
      and: [{ path: { exists: true } }, { _status: { equals: "published" } }],
    };

    const [pages, posts] = await Promise.all([
      payload.find({
        collection: "pages",
        where,
        limit: 10000,
        pagination: false,
        draft: false,
        depth: 0,
        overrideAccess: false,
      }),
      payload.find({
        collection: "posts",
        where,
        limit: 10000,
        pagination: false,
        draft: false,
        depth: 0,
        overrideAccess: false,
      }),
    ]);

    const mapDoc = (doc: Record<string, unknown>): SitemapDoc | null => {
      const path = normalizeCmsPath(typeof doc.path === "string" ? doc.path : null);
      if (!path) return null;
      return {
        path,
        updatedAt: typeof doc.updatedAt === "string" ? doc.updatedAt : undefined,
        sourceUpdatedAt:
          typeof doc.sourceUpdatedAt === "string" ? doc.sourceUpdatedAt : undefined,
        noIndex: Boolean(doc.noIndex),
        excludeFromSitemap: Boolean(doc.excludeFromSitemap),
      };
    };

    return [...pages.docs, ...posts.docs]
      .map((doc) => mapDoc(doc as unknown as Record<string, unknown>))
      .filter((entry): entry is SitemapDoc => Boolean(entry));
  },
  ["cms-sitemap-entries"],
  cmsCacheOptions("cms:pages", "cms:posts"),
);

export async function querySitemapEntries(): Promise<SitemapDoc[] | null> {
  if (!cmsConfigured()) return null;
  return withCMS(() => loadSitemapEntries(), null);
}

const loadGlobal = unstable_cache(
  async (slug: CmsGlobalSlug): Promise<Record<string, unknown>> => {
    const payload = await getCmsPayload();
    const global = await payload.findGlobal({ slug, draft: false, overrideAccess: false });
    return global as unknown as Record<string, unknown>;
  },
  ["cms-global"],
  cmsCacheOptions("cms:globals"),
);

export async function queryGlobal(slug: CmsGlobalSlug): Promise<Record<string, unknown> | null> {
  if (!cmsConfigured()) return null;
  return withCMS(() => loadGlobal(slug), null);
}
