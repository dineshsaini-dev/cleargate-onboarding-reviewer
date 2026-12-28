import { z } from 'zod';
import { notFoundError, validationError } from './app-error.js';

export function parseRequest<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  throw validationError(
    result.error.issues.flatMap((issue) => {
      const path = issue.path.join('.');
      if (issue.code !== 'unrecognized_keys') {
        return [{ path, message: issue.message }];
      }
      return issue.keys.map((key) => ({
        path: path === '' ? key : `${path}.${key}`,
        message: 'Unknown field',
      }));
    }),
  );
}

/** A malformed ID cannot match a record, so it gets the same answer as an unknown one. */
export function parseId(entity: string, value: unknown): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) {
    throw notFoundError(entity);
  }
  return result.data;
}
