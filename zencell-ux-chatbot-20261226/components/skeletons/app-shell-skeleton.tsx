import { Skeleton } from "@/components/ui/skeleton";

const AppShellSkeleton = () => (
  <div className="flex h-screen w-full overflow-x-hidden">
    <div className="hidden w-64 flex-shrink-0 space-y-4 border-r p-4 md:block">
      <Skeleton className="h-8 w-32" />
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="border-b p-4">
        <Skeleton className="h-8 w-40 max-w-full sm:w-48" />
      </div>
      <div className="flex-1 space-y-4 p-4 sm:p-8">
        <Skeleton className="h-9 w-52 max-w-full sm:w-64" />
        <Skeleton className="h-4 w-full max-w-sm" />
        <Skeleton className="h-72 w-full sm:h-96" />
      </div>
    </div>
  </div>
);

export default AppShellSkeleton;
