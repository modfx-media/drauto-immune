import Footer from "@/components/layout/Footer";
import { QUICK_LINKS } from "@/components/layout/footer-links";
import { queryGlobal } from "@/lib/cms/queries";
import { serveUncachedFallback } from "@/lib/cms/safe";

type LinkRow = {
  label?: string | null;
  href?: string | null;
  external?: boolean | null;
};

const CAREERS_LINK = QUICK_LINKS.find((link) => link.label === "Careers");

/** CMS footer snapshots still point Careers at the PDF. Keep one Quick Link to the page. */
function withCareersLink(
  links: { label: string; href: string; external?: boolean }[] | undefined,
) {
  if (!links?.length || !CAREERS_LINK) return links;
  const item = { label: CAREERS_LINK.label, href: CAREERS_LINK.href };
  const index = links.findIndex(
    (link) =>
      link.label.toLowerCase() === "careers" ||
      link.href.includes("metabolic-coordinator") ||
      link.href.includes("/careers"),
  );
  if (index === -1) {
    const shopAt = links.findIndex((link) => link.label === "Shop");
    if (shopAt === -1) return [...links, item];
    return [...links.slice(0, shopAt), item, ...links.slice(shopAt)];
  }
  const next = [...links];
  next[index] = item;
  return next;
}

function mapLinks(rows: LinkRow[] | null | undefined) {
  return rows
    ?.filter((row) => row.label && row.href)
    .map((row) => ({
      label: row.label as string,
      href: row.href as string,
      external: Boolean(row.external) || undefined,
    }));
}

export default async function SiteFooter() {
  let footer: Awaited<ReturnType<typeof queryGlobal>>;
  try {
    footer = await queryGlobal("footer");
  } catch (error) {
    footer = await serveUncachedFallback(null, error);
  }

  const quickLinks = withCareersLink(mapLinks(footer?.quickLinks as LinkRow[] | undefined));
  const servicesLinks = mapLinks(footer?.servicesLinks as LinkRow[] | undefined);
  const conditionsLinks = mapLinks(footer?.conditionsLinks as LinkRow[] | undefined);

  return (
    <Footer
      quickLinks={quickLinks?.length ? quickLinks : undefined}
      servicesLinks={servicesLinks?.length ? servicesLinks : undefined}
      conditionsLinks={conditionsLinks?.length ? conditionsLinks : undefined}
    />
  );
}
