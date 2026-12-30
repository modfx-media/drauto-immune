import Header from "@/components/layout/Header";
import { queryGlobal } from "@/lib/cms/queries";
import { serveUncachedFallback } from "@/lib/cms/safe";
import type { NavItem } from "@/components/layout/nav-links";

type NavRow = {
  label?: string | null;
  href?: string | null;
  external?: boolean | null;
  mega?: boolean | null;
  children?: { label?: string | null; href?: string | null; external?: boolean | null }[] | null;
};

export default async function SiteHeader() {
  let header: Awaited<ReturnType<typeof queryGlobal>>;
  try {
    header = await queryGlobal("header");
  } catch (error) {
    header = await serveUncachedFallback(null, error);
  }

  const rows = (header?.nav as NavRow[] | undefined) ?? [];
  const navLinks: NavItem[] = rows
    .filter((row) => row.label && row.href)
    .map((row) => ({
      label: row.label as string,
      href: row.href as string,
      external: Boolean(row.external) || undefined,
      mega: Boolean(row.mega) || undefined,
      children: row.children
        ?.filter((child) => child.label && child.href)
        .map((child) => ({
          label: child.label as string,
          href: child.href as string,
          external: Boolean(child.external) || undefined,
        })),
    }));

  return <Header navLinks={navLinks.length ? navLinks : undefined} />;
}
