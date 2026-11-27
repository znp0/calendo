import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

const timestampWithOffset =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function TimestampWithOffset(): PropertyDecorator {
  return applyDecorators(
    IsISO8601({ strict: true }),
    Matches(timestampWithOffset, {
      message: '$property must include an explicit UTC offset or Z.',
    }),
  );
}
