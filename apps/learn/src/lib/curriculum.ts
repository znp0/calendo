import catalog from '@/content/catalog.json';

export const modules = catalog.modules.map((lesson, index) => ({
  ...lesson,
  number: index + 1,
  exerciseIds: [1, 2, 3].map((exercise) => `${index + 1}.${exercise}`),
}));

export const resources = catalog.resources;
export const exerciseIds = modules.flatMap((lesson) => lesson.exerciseIds);

export type CourseModule = (typeof modules)[number];
export type Resource = (typeof resources)[number];

export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

export function exerciseAnchor(id: string): string {
  return `exercise-${id.replace('.', '-')}`;
}

export function documentHref(href: string): string {
  if (/^(https?:|mailto:|#)/.test(href)) {
    return href;
  }

  const [file, fragment] = href.split('#');
  const lesson = modules.find((entry) => entry.file === file);
  const resource = resources.find((entry) => entry.file === file);
  const suffix = fragment ? `#${fragment}` : '';

  if (lesson) {
    return `/lessons/${lesson.slug}${fragment ? '?view=read' : ''}${suffix}`;
  }
  if (resource) {
    return `/resources/${resource.slug}${suffix}`;
  }

  const repoPath = file?.replace(/^\.\.\/\.\.\//, '');
  return `https://github.com/znp0/calendo/blob/main/${repoPath ?? ''}${suffix}`;
}

export function nextModule(
  completed: readonly string[],
): CourseModule | undefined {
  return modules.find((lesson) =>
    lesson.exerciseIds.some((id) => !completed.includes(id)),
  );
}
