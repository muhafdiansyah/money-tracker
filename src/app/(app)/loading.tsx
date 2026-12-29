export default function Loading() {
  return (
    <div className="animate-tactile-in space-y-6">
      <div className="space-y-2">
        <div className="h-6 w-32 animate-pulse rounded-full bg-[var(--color-nested)]" />
        <div className="h-9 w-56 animate-pulse rounded-lg bg-[var(--color-nested)]" />
      </div>
      <div className="tactile-card h-16 animate-pulse" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="tactile-card h-32 animate-pulse" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="tactile-card h-80 animate-pulse lg:col-span-8" />
        <div className="tactile-card h-80 animate-pulse lg:col-span-4" />
      </div>
    </div>
  );
}
