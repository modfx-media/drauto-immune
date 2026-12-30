import MigratedContent from "@/components/MigratedContent";

/** Editor-only preview for non-blog drafts. Public pages never render this. */
export default function DraftDocView({ doc }: { doc: Record<string, unknown> }) {
  const title = typeof doc.title === "string" && doc.title.trim() ? doc.title : "Untitled draft";
  const body = typeof doc.bodyMarkdown === "string" ? doc.bodyMarkdown : "";

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-ink/60">Draft preview</p>
      <h1 className="mt-2 text-3xl font-bold text-ink">{title}</h1>
      <div className="mt-8">
        {body.trim() ? (
          <MigratedContent markdown={body} />
        ) : (
          <p className="text-ink/70">This draft has no body content yet.</p>
        )}
      </div>
    </main>
  );
}
