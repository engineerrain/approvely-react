export type ApprovelyErrorCode =
  | 'SCRIPT_LOAD_ERROR'
  | 'SCRIPT_TIMEOUT'
  | 'INVALID_API_KEY'
  | 'SSR_UNSUPPORTED'
  | 'NOT_INITIALIZED'
  | 'SUBMISSION_ERROR'
  | 'THREEDS_ERROR';

/**
 * Structured error thrown by `@approvely-sdk/react` utilities and hooks.
 */
export class ApprovelyError extends Error {
  public readonly code: ApprovelyErrorCode;
  public readonly cause?: unknown;

  constructor(code: ApprovelyErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'ApprovelyError';
    this.code = code;
    this.cause = cause;
    Object.setPrototypeOf(this, ApprovelyError.prototype);
  }
}
