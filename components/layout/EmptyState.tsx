interface EmptyStateProps {
  title: string;
  body: string;
}

/** Empty section copy for shell screens that have no product data yet. */
export function EmptyState({ title, body }: EmptyStateProps) {
  return (
    <section className="max-w-prose py-6">
      <span className="mb-4 block h-1 w-10 rounded-full bg-cta" aria-hidden />
      <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
      <p className="mt-2 max-w-prose text-sm leading-6 text-primary/80">{body}</p>
    </section>
  );
}
