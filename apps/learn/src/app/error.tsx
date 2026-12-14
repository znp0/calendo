'use client';

import { ButtonLink } from '@/components/button-link';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>This lesson could not be loaded.</EmptyTitle>
        <EmptyDescription>
          Try loading it again. Your saved notes remain on this browser.
        </EmptyDescription>
      </EmptyHeader>
      <Button onClick={reset}>Try again</Button>
      <ButtonLink variant="outline" href="/">
        Back to the course
      </ButtonLink>
    </Empty>
  );
}
