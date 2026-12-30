import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from "payload";
import { normalizeCmsPath } from "@/lib/cms/url";

type ContentCollection = "pages" | "posts" | "media";

type PathBust = { path: string; type?: "layout" | "page" };

function revalidationDisabled(context: Record<string, unknown> | undefined): boolean {
  return (
    Boolean(context?.disableRevalidate || context?.skipRevalidate) ||
    process.env.CMS_IMPORT_APPLY === "1"
  );
}

function pathsForDoc(
  collection: ContentCollection,
  doc: Record<string, unknown> | null | undefined,
): PathBust[] {
  if (!doc || collection === "media") return [];

  const paths = new Set<string>();
  const path = normalizeCmsPath(typeof doc.path === "string" ? doc.path : null);
  if (path) paths.add(path);

  paths.add("/sitemap.xml");
  if (collection === "posts") {
    paths.add("/blog");
    const slug = typeof doc.slug === "string" ? doc.slug.trim() : "";
    if (slug) {
      paths.add(`/blog/${slug}`);
      paths.add(`/${slug}`);
    }
  }

  return [...paths].map((value) => ({ path: value }));
}

/** Each step is isolated so one failed Next cache call never blocks the Payload save. */
async function bustCms(tags: string[], paths: PathBust[]) {
  let nextCache: typeof import("next/cache");
  try {
    nextCache = await import("next/cache");
  } catch (error) {
    console.error("[cms] next/cache unavailable", error);
    return;
  }

  for (const tag of tags) {
    try {
      nextCache.revalidateTag(tag, "max");
    } catch (error) {
      console.error("[cms] revalidateTag failed", tag, error);
    }
  }

  for (const bust of paths) {
    try {
      if (bust.type === "layout") nextCache.revalidatePath(bust.path, "layout");
      else nextCache.revalidatePath(bust.path);
    } catch (error) {
      console.error("[cms] revalidatePath failed", bust.path, error);
    }
  }
}

export function contentCollectionHooks(collection: ContentCollection) {
  const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, context }) => {
    if (!revalidationDisabled(context)) {
      await bustCms(
        ["cms", `cms:${collection}`],
        [...pathsForDoc(collection, doc), ...pathsForDoc(collection, previousDoc)],
      );
    }
    return doc;
  };

  const afterDelete: CollectionAfterDeleteHook = async ({ doc, context }) => {
    if (!revalidationDisabled(context)) {
      await bustCms(
        ["cms", `cms:${collection}`],
        pathsForDoc(collection, doc as Record<string, unknown>),
      );
    }
    return doc;
  };

  return { afterChange: [afterChange], afterDelete: [afterDelete] };
}

export function globalHooks(slug: string) {
  const afterChange: GlobalAfterChangeHook = async ({ doc, context }) => {
    if (!revalidationDisabled(context)) {
      await bustCms(["cms", `cms:global:${slug}`], [{ path: "/", type: "layout" }]);
    }
    return doc;
  };

  return { afterChange: [afterChange] };
}
