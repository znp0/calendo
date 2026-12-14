import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div
      className="loading-content"
      role="status"
      aria-label="Loading learning content"
    >
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
