import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ExerciseNotes } from '@/components/exercise-notes';
import { Markdown } from '@/components/markdown';
import { resources } from '@/lib/curriculum';
import { getDocument } from '@/lib/documents';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return resources.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return {
    title:
      resources.find((entry) => entry.slug === slug)?.title ??
      'Resource not found',
  };
}

export default async function ResourcePage({ params }: Props) {
  const { slug } = await params;
  const resource = resources.find((entry) => entry.slug === slug);
  if (!resource) {
    notFound();
  }
  const document = await getDocument(resource.file);

  return (
    <article>
      <header className="page-heading">
        <Link href="/" className="back-link">
          <ArrowLeft />
          Back to learning
        </Link>
        <h1>{resource.title}</h1>
        <p>{resource.summary}</p>
      </header>
      <div className="resource-layout">
        <div className="lesson-main">
          <Markdown content={document.intro} />
          {document.sections.map((section) => (
            <section key={section.id} id={section.id}>
              <div className="prose">
                <h2>{section.title}</h2>
              </div>
              <Markdown content={section.content} />
            </section>
          ))}
          {slug === 'capstone' ? <ExerciseNotes id="capstone" /> : null}
        </div>
        <aside className="resource-navigation">
          <h2>In this guide</h2>
          {document.sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
          <h2>More resources</h2>
          {resources
            .filter((entry) => entry.slug !== slug)
            .map((entry) => (
              <Link href={`/resources/${entry.slug}`} key={entry.slug}>
                {entry.title}
              </Link>
            ))}
        </aside>
      </div>
    </article>
  );
}
