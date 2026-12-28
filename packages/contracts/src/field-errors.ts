import type { z } from 'zod';
import type { ErrorResponse } from './api.js';

const REQUIRED_MESSAGE = 'This field is required';

/** Turns validation issues into one entry per field. The API and the web form share it. */
export function toFieldErrors(error: z.ZodError): ErrorResponse['fieldErrors'] {
  return error.issues.flatMap((issue) => {
    const path = issue.path.join('.');
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        path: path === '' ? key : `${path}.${key}`,
        message: 'Unknown field',
      }));
    }
    const isMissing = issue.message.endsWith('received undefined');
    return [{ path, message: isMissing ? REQUIRED_MESSAGE : issue.message }];
  });
}
