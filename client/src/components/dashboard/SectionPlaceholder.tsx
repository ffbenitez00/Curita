type Props = { title: string; description: string };

export function SectionPlaceholder({ title, description }: Props) {
  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-primary-dark/60">{description}</p>
      </header>
      <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
        Sección en construcción.
      </div>
    </section>
  );
}
