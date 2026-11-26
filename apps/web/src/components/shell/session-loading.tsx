import { AppFrame, GuestHeader } from '@/components/shell/app-frame';
import { Skeleton } from '@/components/ui/skeleton';

export function SessionLoading({
  message = 'Checking your session…',
}: {
  message?: string;
}) {
  return (
    <AppFrame>
      <GuestHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12"
      >
        <p role="status" className="font-medium text-body">
          {message}
        </p>
        <Skeleton className="mt-6 h-32 max-w-lg" />
      </main>
    </AppFrame>
  );
}
