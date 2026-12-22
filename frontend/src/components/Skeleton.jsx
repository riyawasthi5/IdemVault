export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-slate-800/70 ${className}`} />;
}

export function BalanceSkeleton() {
  return (
    <div className="space-y-4">
      <SkeletonBlock className="h-4 w-32" />
      <SkeletonBlock className="h-10 w-52" />
      <SkeletonBlock className="h-4 w-72 max-w-full" />
    </div>
  );
}
