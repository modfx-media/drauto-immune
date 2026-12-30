import type { CollectionConfig } from "payload";
import path from "path";
import { fileURLToPath } from "url";
import { contentCollectionHooks } from "@/lib/cms/revalidate";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export const Media: CollectionConfig = {
  slug: "media",
  hooks: contentCollectionHooks("media"),
  access: {
    read: () => true,
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    {
      name: "alt",
      type: "text",
    },
  ],
  upload: {
    staticDir: path.resolve(dirname, "../media"),
    mimeTypes: ["image/*", "video/*", "application/pdf"],
  },
};
