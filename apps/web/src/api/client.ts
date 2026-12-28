import {
  type AuditLogResponse,
  AuditLogResponseSchema,
  type CaseDetailResponse,
  CaseDetailResponseSchema,
  type CaseListResponse,
  CaseListResponseSchema,
  type CreateCaseRequest,
  type CreateCaseResponse,
  CreateCaseResponseSchema,
  type DecisionRequest,
  type ErrorResponse,
  ErrorResponseSchema,
  type RunDetailResponse,
  RunDetailResponseSchema,
  type RunMode,
  type StartRunResponse,
  StartRunResponseSchema,
} from '@cleargate/contracts';
import type { z } from 'zod';

const UNREACHABLE_MESSAGE = 'The review service cannot be reached. Try again in a moment.';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: ErrorResponse['fieldErrors'] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = ErrorResponseSchema.safeParse(body);
  // A proxy answers without our error shape when the API itself is down.
  return parsed.success
    ? new ApiError(parsed.data.message, parsed.data.fieldErrors)
    : new ApiError(UNREACHABLE_MESSAGE);
}

async function request<T>(schema: z.ZodType<T>, path: string, body?: unknown): Promise<T> {
  const init: RequestInit =
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        };
  const response = await fetch(`/api${path}`, init).catch(() => {
    throw new ApiError(UNREACHABLE_MESSAGE);
  });
  if (!response.ok) {
    throw await toApiError(response);
  }
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    throw new ApiError('The review service sent an answer this page does not understand.');
  }
  return parsed.data;
}

export const api = {
  listCases: (): Promise<CaseListResponse> => request(CaseListResponseSchema, '/cases'),
  getCase: (id: string): Promise<CaseDetailResponse> =>
    request(CaseDetailResponseSchema, `/cases/${id}`),
  createCase: (body: CreateCaseRequest): Promise<CreateCaseResponse> =>
    request(CreateCaseResponseSchema, '/cases', body),
  startRun: (caseId: string, mode: RunMode): Promise<StartRunResponse> =>
    request(StartRunResponseSchema, `/cases/${caseId}/runs`, { mode }),
  getRun: (id: string): Promise<RunDetailResponse> =>
    request(RunDetailResponseSchema, `/runs/${id}`),
  decide: (runId: string, body: DecisionRequest): Promise<RunDetailResponse> =>
    request(RunDetailResponseSchema, `/runs/${runId}/decision`, body),
  getAuditLog: (runId: string): Promise<AuditLogResponse> =>
    request(AuditLogResponseSchema, `/runs/${runId}/audit`),
};
