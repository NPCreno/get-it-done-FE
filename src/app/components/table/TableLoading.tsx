/** The table's place while its tasks load. */
export function TableLoading() {
  return (
    <div role="status" className="overflow-hidden rounded-card border border-border bg-surface-raised">
      <span className="sr-only">Loading tasks…</span>
      {[52, 38, 61, 45, 33].map((w) => (
        <div key={w} aria-hidden="true" className="flex h-12 items-center border-b border-border px-4 last:border-b-0 md:h-9">
          <span className="h-3 animate-pulse rounded-full bg-surface-sunken motion-reduce:animate-none" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}
