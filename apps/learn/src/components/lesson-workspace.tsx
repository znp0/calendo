'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function LessonWorkspace({
  read,
  exercises,
  check,
  initialView,
}: {
  read: ReactNode;
  exercises: ReactNode;
  check: ReactNode;
  initialView: string;
}) {
  const [view, setView] = useState(initialView);

  return (
    <Tabs
      value={view}
      onValueChange={(value) => setView(String(value))}
      className="lesson-tabs"
    >
      <TabsList variant="line" aria-label="Lesson sections">
        <TabsTrigger value="read">Understand</TabsTrigger>
        <TabsTrigger value="exercises">Try it yourself</TabsTrigger>
        <TabsTrigger value="check">Check your thinking</TabsTrigger>
      </TabsList>
      <TabsContent value="read" className="lesson-tab-content">
        {read}
      </TabsContent>
      <TabsContent value="exercises" className="lesson-tab-content">
        {exercises}
      </TabsContent>
      <TabsContent value="check" className="lesson-tab-content">
        {check}
      </TabsContent>
    </Tabs>
  );
}
