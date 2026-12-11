export function PortalLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-56 rounded-xl bg-slate-200/80" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-slate-200/60" />
        </div>
        <div className="h-9 w-28 rounded-xl bg-slate-200/80" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-white border border-[#e4e9f2] p-4 flex items-center gap-3"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-200/80 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-5 w-14 rounded-lg bg-slate-200/80" />
              <div className="h-3 w-20 rounded-md bg-slate-200/60" />
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-[#e4e9f2] p-6 space-y-4">
        <div className="h-5 w-44 rounded-lg bg-slate-200/80" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-11 rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
