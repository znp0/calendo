'use client';

import {
  BookOpen,
  Check,
  CheckCheck,
  Clock3,
  FlaskConical,
  FolderCode,
  Play,
  Terminal,
} from 'lucide-react';
import Link from 'next/link';

import { ButtonLink } from '@/components/button-link';
import { NetworkPlayground } from '@/components/network-playground';
import { useProgress } from '@/components/progress-provider';
import { Badge } from '@/components/ui/badge';
import { completedCount } from '@/lib/progress';
import { modules, nextModule } from '@/lib/curriculum';

export function CourseHome() {
  const { progress, ready } = useProgress();
  const count = completedCount(progress);
  const current = nextModule(progress.completed);
  const resume = current ?? modules[0]!;

  return (
    <div className="home-content">
      <section className="home-intro">
        <div className="home-intro-copy">
          <Badge variant="secondary">
            <FolderCode data-icon="inline-start" />
            Built around your Calendo project
          </Badge>
          <h1>Understand what happens behind the command.</h1>
          <p>
            A practical path from your first container to a deployment you can
            explain, troubleshoot, and recover.
          </p>
          <div className="hero-actions">
            <ButtonLink href={`/lessons/${resume.slug}`}>
              <Play data-icon="inline-start" />
              {count > 0 ? 'Continue learning' : 'Start learning'}
            </ButtonLink>
            <Link href="/resources/setup" className="text-link">
              Set up your lab
            </Link>
          </div>
          <div className="course-facts">
            <span>
              <BookOpen />8 focused modules
            </span>
            <span>
              <Terminal />
              24 hands-on exercises
            </span>
            <span>
              <Clock3 />
              At your own pace
            </span>
          </div>
        </div>
        <NetworkPlayground compact />
      </section>

      <section className="resume-panel" aria-label="Your next step">
        <div className="resume-icon">
          {current ? <BookOpen /> : <CheckCheck />}
        </div>
        <div className="resume-copy">
          <span>
            {count === 24 ? 'All exercises completed' : 'Pick up where you are'}
          </span>
          <h2>
            {count === 24
              ? 'Ready for your final rehearsal?'
              : `${String(resume.number).padStart(2, '0')}  ${resume.title}`}
          </h2>
          <p>
            {count === 24
              ? 'Bring deployment, delivery, and recovery together in the capstone.'
              : resume.outcome}
          </p>
        </div>
        <div className="resume-progress">
          <strong>
            {ready ? count : 0}
            <span> / 24 exercises</span>
          </strong>
          <progress
            max={24}
            value={count}
            aria-label="Overall exercise progress"
          />
        </div>
        <ButtonLink
          variant="outline"
          href={
            count === 24 ? '/resources/capstone' : `/lessons/${resume.slug}`
          }
        >
          {count === 24 ? 'Open capstone' : 'Open module'}
        </ButtonLink>
      </section>

      <div className="path-layout">
        <section id="learning-path" className="learning-path">
          <div className="section-heading">
            <div>
              <h2>Your learning path</h2>
              <p>Build your understanding, one layer at a time.</p>
            </div>
            <span className="quiet-label">Beginner to independent</span>
          </div>
          <ol className="path-list">
            {modules.map((module) => {
              const completed = module.exerciseIds.filter((id) =>
                progress.completed.includes(id),
              ).length;
              return (
                <li key={module.slug}>
                  <Link href={`/lessons/${module.slug}`} className="path-row">
                    <span
                      className={
                        completed === 3 ? 'path-number done' : 'path-number'
                      }
                    >
                      {completed === 3 ? (
                        <Check aria-label="Completed" />
                      ) : (
                        String(module.number).padStart(2, '0')
                      )}
                    </span>
                    <div className="path-description">
                      <h3>{module.title}</h3>
                      <p>{module.summary}</p>
                      <div className="module-topics">
                        {module.topics.map((topic) => (
                          <span key={topic}>{topic}</span>
                        ))}
                      </div>
                    </div>
                    <div className="path-meta">
                      <span>3 exercises</span>
                      <small>
                        {completed > 0
                          ? `${completed}/3 complete`
                          : '5–7 hours'}
                      </small>
                    </div>
                    <span className="path-open">Open</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
        <aside className="home-aside">
          <div className="learning-method">
            <FlaskConical />
            <h2>Make it make sense.</h2>
            <p>You learn more when a command becomes an experiment.</p>
            <ol>
              <li>
                <strong>Predict</strong>
                <span>What do you expect to happen?</span>
              </li>
              <li>
                <strong>Try it</strong>
                <span>Run the smallest useful experiment.</span>
              </li>
              <li>
                <strong>Break it</strong>
                <span>Change one thing. Follow the evidence.</span>
              </li>
              <li>
                <strong>Explain it</strong>
                <span>Write down why it worked.</span>
              </li>
            </ol>
            <Link href="/notebook" className="text-link">
              Open your notebook
            </Link>
          </div>
          <div className="local-lab-note">
            <Terminal />
            <h3>Your machine is enough.</h3>
            <p>
              All core labs run on Linux with isolated Docker resources. No
              extra VM or paid server required.
            </p>
            <Link href="/resources/setup" className="text-link">
              Check the prerequisites
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
