export const SkeletonCard = ({ className = '' }) => (
  <div className={`card p-5 animate-pulse ${className}`}>
    <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded mb-3" />
    <div className="h-7 w-32 bg-slate-200 dark:bg-slate-800 rounded mb-2" />
    <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800/60 rounded" />
  </div>
);

export const SkeletonTable = ({ rows = 6 }) => (
  <div className="card p-5 space-y-3 animate-pulse">
    <div className="h-5 w-40 bg-slate-200 dark:bg-slate-800 rounded mb-4" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center justify-between gap-4 py-2">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-2.5 w-24 bg-slate-100 dark:bg-slate-800/60 rounded" />
          </div>
        </div>
        <div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
      </div>
    ))}
  </div>
);

export const SkeletonChart = ({ height = 'h-72' }) => (
  <div className={`card p-5 animate-pulse ${height} flex flex-col justify-between`}>
    <div className="h-4 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
    <div className="flex items-end gap-3 flex-1 pt-6">
      {[40, 70, 55, 85, 65, 90, 50].map((h, idx) => (
        <div
          key={idx}
          style={{ height: `${h}%` }}
          className="flex-1 bg-slate-200 dark:bg-slate-800 rounded-t-lg"
        />
      ))}
    </div>
  </div>
);
