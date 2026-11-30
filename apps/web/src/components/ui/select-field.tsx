'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface SelectOption {
  value: string;
  label: string;
}

type SelectFieldProps = Pick<
  ComponentProps<typeof SelectTrigger>,
  | 'id'
  | 'className'
  | 'aria-label'
  | 'aria-invalid'
  | 'aria-describedby'
  | 'onBlur'
  | 'ref'
> & {
  options: SelectOption[];
  name?: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  size?: 'sm' | 'default';
  onValueChange?: (value: string) => void;
};

export function SelectField({
  options,
  name,
  value,
  defaultValue,
  disabled,
  onValueChange,
  ref,
  ...triggerProps
}: SelectFieldProps) {
  const initialValue = defaultValue ?? options[0]?.value ?? '';
  const [selectedValue, setSelectedValue] = useState(initialValue);
  const trigger = useRef<HTMLButtonElement>(null);
  const mergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      trigger.current = node;
      if (typeof ref === 'function') {
        return ref(node);
      }
      if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  useEffect(() => {
    if (value !== undefined) {
      return;
    }
    const form = trigger.current?.form;
    function reset() {
      setSelectedValue(initialValue);
    }
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [initialValue, value]);

  return (
    <Select
      items={options}
      name={name}
      value={value ?? selectedValue}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) {
          setSelectedValue(next);
          onValueChange?.(next);
        }
      }}
    >
      <SelectTrigger {...triggerProps} ref={mergedRef}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false}>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
