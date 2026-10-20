/** Shown while a page loads (slow connections): a thin bar at the top and a quiet skeleton. */
export function RouteLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="load-bar" />
      <div className="load-in space-y-5">
        <div className="space-y-2">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton h-8 w-64 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-28" />
          ))}
        </div>
        <div className="skeleton h-56" />
      </div>
    </div>
  );
}
