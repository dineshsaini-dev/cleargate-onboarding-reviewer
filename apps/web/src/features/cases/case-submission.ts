import {
  type CreateCaseRequest,
  CreateCaseRequestSchema,
  type ErrorResponse,
  toFieldErrors,
} from '@cleargate/contracts';

type FieldErrors = ErrorResponse['fieldErrors'];

/** What both ways of creating a case need. */
export interface CaseSubmission {
  isSaving: boolean;
  /** An error that does not belong to one field. */
  error: string | undefined;
  submit: (request: CreateCaseRequest, onFieldErrors: (errors: FieldErrors) => void) => void;
  cancel: () => void;
}

export function validateCase(
  value: unknown,
): { request: CreateCaseRequest } | { fieldErrors: FieldErrors } {
  const result = CreateCaseRequestSchema.safeParse(value);
  return result.success
    ? { request: result.data }
    : { fieldErrors: toFieldErrors(result.error) };
}
