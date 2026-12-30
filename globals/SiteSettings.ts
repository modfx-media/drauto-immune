import { globalHooks } from "@/lib/cms/revalidate";
import type { GlobalConfig } from "payload";

export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  label: "Site Settings",
  access: {
    read: () => true,
  },
  hooks: globalHooks("site-settings"),
  fields: [
    {
      name: "siteName",
      type: "text",
    },
    {
      name: "tagline",
      type: "textarea",
    },
  ],
};
