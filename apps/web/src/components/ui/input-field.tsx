'use client';

import type { ComponentProps } from 'react';
import { useId } from 'react';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface InputFieldProps extends ComponentProps<typeof Input> {
  label: string;
  error?: string;
  description?: string;
  hideLabel?: boolean;
  fieldClassName?: string;
}

export function InputField({
  label,
  error,
  description,
  hideLabel,
  fieldClassName,
  ...input
}: InputFieldProps) {
  const id = useId();
  const hint = description === error ? undefined : description;
  const descriptionId = hint ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <Field data-invalid={Boolean(error)} className={fieldClassName}>
      <FieldLabel htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>
        {label}
      </FieldLabel>
      <Input
        {...input}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {hint && <FieldDescription id={descriptionId}>{hint}</FieldDescription>}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}
