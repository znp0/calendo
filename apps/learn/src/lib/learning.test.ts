import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { questions } from '@/content/questions';
import {
  documentHref,
  exerciseIds,
  modules,
  nextModule,
  resources,
} from '@/lib/curriculum';
import { getDocument, getSearchResults, splitDocument } from '@/lib/documents';
import {
  completedCount,
  emptyProgress,
  parseProgress,
  updateCompletion,
} from '@/lib/progress';
import { recoveryEstimate, requestOutcome } from '@/lib/simulations';

describe('bundled course content', () => {
  it('preserves headings inside code fences instead of treating them as lesson sections', () => {
    const document = splitDocument(
      '# Title\nIntro\n## Concepts\n```bash\n## This is a comment\n```\n## Exercise 1.1 — Try\nRun it.',
    );
    expect(document.sections).toHaveLength(2);
    expect(document.sections[0]?.content).toContain('## This is a comment');
    expect(document.intro).toBe('Intro');
  });

  it('contains exactly three numbered exercises per module and all twelve documents', async () => {
    expect(exerciseIds).toHaveLength(24);
    for (const entry of [...modules, ...resources]) {
      const document = await getDocument(entry.file);
      expect(document.sections.length).toBeGreaterThan(0);
      if ('exerciseIds' in entry) {
        const ids = document.sections.flatMap(
          (section) => /^Exercise (\d\.\d)/.exec(section.title)?.[1] ?? [],
        );
        expect(ids).toEqual(entry.exerciseIds);
        expect(questions[entry.slug]).toBeDefined();
      }
    }
  });

  it('resolves source document links into usable frontend destinations', () => {
    expect(documentHref('README.md#set-up-your-lab-shell')).toBe(
      '/resources/setup#set-up-your-lab-shell',
    );
    expect(documentHref('solutions.md#docker-21-23')).toBe(
      '/resources/solutions#docker-21-23',
    );
    expect(documentHref('03-networking.md')).toBe('/lessons/networking');
    expect(documentHref('03-networking.md#concepts')).toBe(
      '/lessons/networking?view=read#concepts',
    );
    expect(documentHref('../../Dockerfile')).toBe(
      'https://github.com/znp0/calendo/blob/main/Dockerfile',
    );
    expect(documentHref('https://docs.docker.com/')).toBe(
      'https://docs.docker.com/',
    );
  });

  it('finds real exercise content and gives short and missing queries empty states', async () => {
    expect(await getSearchResults('x')).toEqual([]);
    expect(await getSearchResults('no-such-learning-concept-7391')).toEqual([]);
    const results = await getSearchResults('port conflict');
    expect(results.some((result) => result.href.includes('exercise=1.3'))).toBe(
      true,
    );
    await expect(getDocument('../package.json')).rejects.toThrow(
      'Unknown learning document',
    );
  });

  it('keeps bundled shell commands intact for exact copying', async () => {
    const source = await readFile(
      path.join(
        process.cwd(),
        'src/content/documents/04-compose-and-deployment.md',
      ),
      'utf8',
    );
    const parsed = await getDocument('04-compose-and-deployment.md');
    const commands = source.match(/```bash\n[\s\S]*?```/g) ?? [];
    for (const command of commands) {
      expect(
        parsed.sections.some((section) => section.content.includes(command)),
      ).toBe(true);
    }
  });
});

describe('saved learning data', () => {
  it('restores valid notes while rejecting malformed or unsupported saved data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress);
    expect(() => parseProgress('{broken')).toThrow();
    expect(() => parseProgress('{"version":99}')).toThrow();
    const result = parseProgress(
      JSON.stringify({
        version: 1,
        completed: ['1.1', '1.1', '99.9', 1],
        notes: {
          '1.1': { prediction: 'A', evidence: 'B', explanation: 'C' },
          '99.9': { prediction: 'bad', evidence: '', explanation: '' },
        },
      }),
    );
    expect(result.completed).toEqual(['1.1']);
    expect(Object.keys(result.notes)).toEqual(['1.1']);
  });

  it('toggles understanding, excludes the capstone from exercise totals, and resumes correctly', () => {
    let progress = updateCompletion(emptyProgress, '1.1');
    expect(completedCount(progress)).toBe(1);
    progress = updateCompletion(progress, 'capstone');
    expect(completedCount(progress)).toBe(1);
    progress = updateCompletion(progress, '1.1');
    expect(completedCount(progress)).toBe(0);
    expect(updateCompletion(progress, 'invalid')).toBe(progress);
    expect(nextModule(['1.1', '1.2', '1.3'])?.slug).toBe('docker');
    expect(nextModule(exerciseIds)).toBeUndefined();
  });
});

describe('concept models', () => {
  it('distinguishes resolution, upstream, and database failures', () => {
    expect(requestOutcome('none').code).toBe('HTTP 200');
    expect(requestOutcome('dns').step).toBe(0);
    expect(requestOutcome('api').code).toBe('HTTP 502');
    expect(requestOutcome('database').code).toBe('HTTP 503');
  });

  it('includes detection time in recovery estimates and checks objective boundaries', () => {
    expect(recoveryEstimate(24, 20, 10)).toEqual({
      worstCaseLostHours: 24,
      recoveryMinutes: 30,
      meetsRpo: true,
      meetsRto: true,
    });
    expect(recoveryEstimate(25, 20, 11)).toEqual({
      worstCaseLostHours: 25,
      recoveryMinutes: 31,
      meetsRpo: false,
      meetsRto: false,
    });
  });
});
