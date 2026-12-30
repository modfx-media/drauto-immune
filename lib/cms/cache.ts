/** Public CMS reads stay in the Next data cache for an hour; publish hooks bust them early. */
export const CMS_REVALIDATE_SECONDS = 3600;

export function cmsCacheOptions(...tags: string[]) {
  return {
    tags: ["cms", ...tags],
    revalidate: CMS_REVALIDATE_SECONDS,
  };
}
