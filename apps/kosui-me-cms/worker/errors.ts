import type { ErrorCode } from '../shared/api.ts';

const STATUS = {
  unauthorized: 401,
  invalid: 400,
  not_found: 404,
  conflict: 409,
  stale_draft: 409,
  not_mergeable: 409,
  github: 502,
} as const satisfies Record<ErrorCode, number>;

export class CmsError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
  }
  get status() {
    return STATUS[this.code];
  }
}
