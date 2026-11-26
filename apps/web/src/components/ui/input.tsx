import { Input as InputPrimitive } from '@base-ui/react/input';
import * as React from 'react';
import { cn } from 'cn';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        'form-control min-h-14 w-full min-w-0 rounded-sm px-3 py-3 transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
