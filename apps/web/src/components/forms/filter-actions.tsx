import { Button } from '@/components/ui/button';

export function FilterActions({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4 min-[744px]:col-span-full">
      <Button type="submit">Apply filters</Button>
      <Button type="reset" variant="secondary" disabled={!hasFilters}>
        Clear filters
      </Button>
    </div>
  );
}
