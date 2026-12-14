import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { cache } from 'react';

import { headingId, modules, resources } from '@/lib/curriculum';

export type DocumentSection = { title: string; id: string; content: string };
export type CourseDocument = { intro: string; sections: DocumentSection[] };

export function splitDocument(markdown: string): CourseDocument {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const sections: DocumentSection[] = [];
  const intro: string[] = [];
  let fenced = false;
  let current: { title: string; lines: string[] } | undefined;

  for (const line of lines) {
    if (line.startsWith('```')) {
      fenced = !fenced;
    }
    if (!fenced && line.startsWith('## ')) {
      if (current) {
        sections.push({
          title: current.title,
          id: headingId(current.title),
          content: current.lines.join('\n').trim(),
        });
      }
      current = { title: line.slice(3), lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else if (!line.startsWith('# ')) {
      intro.push(line);
    }
  }
  if (current) {
    sections.push({
      title: current.title,
      id: headingId(current.title),
      content: current.lines.join('\n').trim(),
    });
  }
  return { intro: intro.join('\n').trim(), sections };
}

export const getDocument = cache(
  async (filename: string): Promise<CourseDocument> => {
    const entries = [...modules, ...resources];
    if (!entries.some((entry) => entry.file === filename)) {
      throw new Error('Unknown learning document.');
    }
    const markdown = await readFile(
      path.join(process.cwd(), 'src/content/documents', filename),
      'utf8',
    );
    return splitDocument(markdown);
  },
);

export const getSearchResults = cache(async (query: string) => {
  const normalized = query.trim().toLocaleLowerCase().slice(0, 120);
  if (normalized.length < 2) {
    return [];
  }
  const groups = await Promise.all(
    [...modules, ...resources].map(async (entry) => {
      const document = await getDocument(entry.file);
      const isModule = 'number' in entry;
      const base = isModule
        ? `/lessons/${entry.slug}`
        : `/resources/${entry.slug}`;
      return document.sections
        .filter((section) =>
          `${entry.title} ${section.title} ${section.content}`
            .toLocaleLowerCase()
            .includes(normalized),
        )
        .map((section) => {
          const exerciseId = /^Exercise (\d\.\d)/.exec(section.title)?.[1];
          let href = `${base}#${section.id}`;
          if (isModule) {
            href = `${base}?view=${exerciseId ? 'exercises' : 'read'}${exerciseId ? `&exercise=${exerciseId}` : ''}#${exerciseId ? `exercise-${exerciseId.replace('.', '-')}` : section.id}`;
          }
          return {
            title: section.title,
            moduleTitle: entry.title,
            href,
            excerpt: section.content
              .replace(/```[\s\S]*?```/g, '')
              .replace(/[#*`[\]]/g, '')
              .trim()
              .slice(0, 180),
          };
        });
    }),
  );
  return groups.flat().slice(0, 30);
});
