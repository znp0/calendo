'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { FieldSet, FieldLegend } from '@/components/ui/field';

export type KnowledgeQuestion = {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

export function KnowledgeCheck({ question }: { question: KnowledgeQuestion }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  return (
    <section className="quiz">
      <h2>A small check before you move on.</h2>
      <p>
        Choose an answer, then compare the reasoning. This does not mark your
        practical exercises complete.
      </p>
      <FieldSet>
        <FieldLegend>{question.question}</FieldLegend>
        <div className="quiz-options">
          {question.options.map((option, index) => (
            <label className="quiz-option" key={option}>
              <input
                type="radio"
                name="knowledge-check"
                value={index}
                checked={selected === index}
                onChange={() => {
                  setSelected(index);
                  setChecked(false);
                }}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </FieldSet>
      <Button disabled={selected === null} onClick={() => setChecked(true)}>
        Check answer
      </Button>
      {checked ? (
        <div className="quiz-feedback" role="status">
          <strong>
            {selected === question.answer
              ? 'That’s right.'
              : 'Take another look.'}
          </strong>
          <p>{question.explanation}</p>
        </div>
      ) : null}
    </section>
  );
}
