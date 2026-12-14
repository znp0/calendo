import { ButtonLink } from '@/components/button-link';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';

export default function NotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>That page is off the learning path.</EmptyTitle>
        <EmptyDescription>
          Choose a module from the course, or search for the concept you need.
        </EmptyDescription>
      </EmptyHeader>
      <ButtonLink href="/">Back to the course</ButtonLink>
    </Empty>
  );
}
