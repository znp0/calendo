import { ArrowLeft, Clock3, Terminal } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ButtonLink } from '@/components/button-link';
import { ExerciseNotes } from '@/components/exercise-notes';
import { KnowledgeCheck } from '@/components/knowledge-check';
import { LessonWorkspace } from '@/components/lesson-workspace';
import { Markdown } from '@/components/markdown';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { questions } from '@/content/questions';
import { exerciseAnchor, modules } from '@/lib/curriculum';
import { getDocument } from '@/lib/documents';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return {
    title:
      modules.find((entry) => entry.slug === slug)?.title ?? 'Lesson not found',
  };
}

export default async function LessonPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const lesson = modules.find((entry) => entry.slug === slug);
  if (!lesson) {
    notFound();
  }
  const [document, solutions] = await Promise.all([
    getDocument(lesson.file),
    getDocument('solutions.md'),
  ]);
  const exercises = document.sections.filter((section) =>
    /^Exercise \d\.\d/.test(section.title),
  );
  const reading = document.sections.filter(
    (section) => !/^Exercise \d\.\d/.test(section.title),
  );
  const solution = solutions.sections.find((section) =>
    section.title.includes(`${lesson.number}.1-`),
  );
  const requestedId =
    typeof query.exercise === 'string' &&
    lesson.exerciseIds.includes(query.exercise)
      ? query.exercise
      : lesson.exerciseIds[0]!;
  const initialView = query.view === 'exercises' ? 'exercises' : 'read';
  const next = modules[lesson.number];

  return (
    <article>
      <header className="page-heading">
        <Link href="/#learning-path" className="back-link">
          <ArrowLeft />
          Your learning path
        </Link>
        <div>
          <Badge variant="secondary">
            Module {String(lesson.number).padStart(2, '0')} of 08
          </Badge>
        </div>
        <h1>{lesson.title}</h1>
        <p>{lesson.summary}</p>
        <div className="lesson-meta">
          <span>
            <Clock3 />
            5–7 hours, at your own pace
          </span>
          <span>
            <Terminal />3 practical exercises
          </span>
        </div>
      </header>
      <div className="lesson-layout">
        <div className="lesson-main">
          <LessonWorkspace
            key={`${slug}-${initialView}-${requestedId}`}
            initialView={initialView}
            read={
              <>
                {reading.map((section) => (
                  <section key={section.id} id={section.id}>
                    <div className="prose">
                      <h2>{section.title}</h2>
                    </div>
                    <Markdown content={section.content} />
                  </section>
                ))}
              </>
            }
            exercises={
              <>
                <div className="prose">
                  <p>
                    Predict first, then run these commands in your local
                    terminal. Write what you observe and mark each exercise
                    understood when you can explain the result.
                  </p>
                </div>
                <Accordion multiple defaultValue={[requestedId]}>
                  {exercises.map((exercise) => {
                    const id = /^Exercise (\d\.\d)/.exec(exercise.title)![1]!;
                    const title = exercise.title.replace(
                      /^Exercise \d\.\d\s*—\s*/,
                      '',
                    );
                    return (
                      <AccordionItem
                        key={id}
                        value={id}
                        id={exerciseAnchor(id)}
                        className="exercise-item"
                      >
                        <AccordionTrigger className="exercise-trigger">
                          <span className="exercise-trigger-copy">
                            <small>Exercise {id}</small>
                            {title}
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="exercise-content">
                          <Markdown content={exercise.content} />
                          <ExerciseNotes
                            id={id}
                            hint={
                              solution ? (
                                <Markdown content={solution.content} />
                              ) : undefined
                            }
                          />
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
                <div className="prose">
                  <p>
                    Finished experimenting? Follow the module’s cleanup
                    instructions in the Understand tab. Keep shared lab
                    resources when a later guide needs them.
                  </p>
                </div>
              </>
            }
            check={<KnowledgeCheck question={questions[lesson.slug]!} />}
          />
        </div>
        <aside className="lesson-aside">
          <h2>By the end of this module</h2>
          <p>{lesson.outcome}</p>
          <ul>
            {lesson.topics.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
          <h2>Keep nearby</h2>
          <Link href="/resources/setup">Common shell & prerequisites</Link>
          <Link href="/notebook">Your observations</Link>
          <Link href="/resources/solutions">Hints & explanations</Link>
          <p>
            Progress records your own understanding. Commands run on your
            machine, outside this website.
          </p>
        </aside>
      </div>
      <footer className="lesson-footer">
        <ButtonLink variant="outline" href="/notebook">
          Open your notebook
        </ButtonLink>
        <ButtonLink
          href={next ? `/lessons/${next.slug}` : '/resources/capstone'}
        >
          {next ? `Next: ${next.title}` : 'Open the final rehearsal'}
        </ButtonLink>
      </footer>
    </article>
  );
}
