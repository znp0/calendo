import Link from 'next/link';

import { ButtonLink } from '@/components/button-link';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { getSearchResults } from '@/lib/documents';

export const metadata = { title: 'Search the course' };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const query =
    typeof params.q === 'string' ? params.q.trim().slice(0, 120) : '';
  const results = await getSearchResults(query);

  return (
    <section>
      <header className="page-heading">
        <h1>Find the missing piece.</h1>
        <p>
          {query
            ? `Results for “${query}” across the lessons, exercises, and resources.`
            : 'Search for a command, concept, or exercise using the search field above.'}
        </p>
      </header>
      {results.length > 0 ? (
        <>
          <p className="quiet-label">{results.length} matching sections</p>
          {results.map((result) => (
            <Link
              key={result.href}
              href={result.href}
              className="search-result"
            >
              <span>{result.moduleTitle}</span>
              <h2>{result.title}</h2>
              <p>{result.excerpt}…</p>
            </Link>
          ))}
        </>
      ) : (
        <Empty className="notebook-empty">
          <EmptyHeader>
            <EmptyTitle>
              {query.length < 2
                ? 'Start with two characters.'
                : 'No matching sections yet.'}
            </EmptyTitle>
            <EmptyDescription>
              Try “volume”, “localhost”, “migration”, or “backup”. You can also
              browse the full learning path.
            </EmptyDescription>
          </EmptyHeader>
          <ButtonLink variant="outline" href="/#learning-path">
            Browse modules
          </ButtonLink>
        </Empty>
      )}
    </section>
  );
}
