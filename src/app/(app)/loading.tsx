export default function Loading() {
  return (
    <div className="animate-page-enter space-y-6">
      <div className="space-y-2">
        <div className="animate-shimmer h-6 w-32 rounded-full" />
        <div className="animate-shimmer h-9 w-56 rounded-lg" />
      </div>
      <div className="tactile-card animate-shimmer h-16" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="tactile-card animate-shimmer h-32" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="tactile-card animate-shimmer h-80 lg:col-span-8" />
        <div className="tactile-card animate-shimmer h-80 lg:col-span-4" />
      </div>
    </div>
  );
}
