import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';

export function AdminRequired() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="page-title">Administrator access required</h1>
      <Link href="/" className={buttonVariants({ variant: 'outline' })}>
        Back to dashboard
      </Link>
    </div>
  );
}
