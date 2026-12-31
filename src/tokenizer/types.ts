import type { ThreeDSStatus } from '../threeds/types';

export interface TokenizerPaymentSettings {
  /** Automatically calculate surcharges or service fees based on card/processor */
  calculateFees?: boolean;
  /** Optional processor ID (uses default if omitted) */
  processorId?: string;
  [key: string]: unknown;
}

export interface TokenizerUserSettings {
  /** Show first name and last name inputs */
  showName?: boolean;
  /** Show email input */
  showEmail?: boolean;
  /** Show phone input */
  showPhone?: boolean;
  /** Show the section heading above the user fields */
  showTitle?: boolean;
  /** Render fields inline (side-by-side) instead of stacked */
  showInline?: boolean;
}

export interface TokenizerAddressSettings {
  /** Show the address fields */
  show?: boolean;
  /** Show the section heading above the address fields */
  showTitle?: boolean;
}

/**
 * Built-in 3D Secure (PAAY) configuration for 3DS Tokenizer.
 */
export interface TokenizerPaaySettings {
  /** Use the PAAY sandbox environment for testing (default: `false`) */
  sandbox?: boolean;
  /** Skip 3DS authentication entirely (default: `false`) */
  forceDisabled?: boolean;
  /** 3DS statuses to reject — transactions with these statuses won't return a token */
  rejectChallenges?: ThreeDSStatus[];
}

export type TokenizerStyles = Record<string, Record<string, string | number>>;

export interface TokenizerSettings {
  payment?: TokenizerPaymentSettings;
  user?: TokenizerUserSettings;
  billing?: TokenizerAddressSettings;
  shipping?: TokenizerAddressSettings;
  styles?: TokenizerStyles;
  paay?: TokenizerPaaySettings;
}

export interface TokenizerUserResult {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
}

export interface TokenizerAddressResult {
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
}

export interface TokenizerPaayResult {
  status?: ThreeDSStatus;
  eci?: string;
  authenticationValue?: string;
  dsTransId?: string;
  acsTransId?: string;
  protocolVersion?: string;
  scaIndicator?: boolean;
  [key: string]: unknown;
}

export interface TokenizerSuccessResponse {
  status: 'success';
  /** One-time payment token (valid for 2 minutes) */
  token: string;
  /** Epoch timestamp (ms) when the token expires (computed by `@approvely-sdk/react`) */
  expiresAt: number;
  user?: TokenizerUserResult;
  billing?: TokenizerAddressResult;
  shipping?: TokenizerAddressResult;
  /** 3DS authentication results when 3DS Tokenizer is enabled */
  paay?: TokenizerPaayResult;
}

export interface TokenizerValidationResponse {
  status: 'validation';
  /** List of invalid field names */
  invalid: string[];
  msg?: string;
}

export interface TokenizerErrorResponse {
  status: 'error';
  msg: string;
}

export type TokenizerSubmissionResponse =
  | TokenizerSuccessResponse
  | TokenizerValidationResponse
  | TokenizerErrorResponse;

export interface TokenizerValidCardInfo {
  isValid: boolean;
  bin?: unknown;
  RequestedAmount?: number;
  ServiceFee?: number;
  Surcharge?: number;
  PaymentAdjustment?: {
    value: number;
    type: string;
  };
  Disclosure?: string;
}

export interface TokenizerCallbacks {
  /** Fired after `submit()` completes with token, validation failures, or error */
  onSubmission?: (response: TokenizerSubmissionResponse) => void;
  /** Fired when the Tokenizer iframe finishes loading */
  onLoad?: () => void;
  /** Fired when the user switches between card and ACH */
  onPaymentChange?: (type: string) => void;
  /** Fired when a valid card number is entered (includes BIN & fee/surcharge data) */
  onValidCard?: (card: TokenizerValidCardInfo) => void;
  /** Fired when ACH account type or SEC code changes */
  onAchChange?: (data: unknown) => void;
  /** Fired when card reader mag-stripe swipe input is detected */
  onMagStripeSwipe?: (data: unknown) => void;
}

export interface TokenizerConfig extends TokenizerCallbacks {
  /** Approvely gateway URL (defaults to `ApprovelyProvider` url or sandbox) */
  url?: string;
  /** Public API key (`pub_XXXX`). Falls back to `ApprovelyProvider` `publicKey`. */
  apikey?: string;
  /** Base transaction amount in cents (used for fee/surcharge calculation) */
  amount?: number;
  /** Tokenizer form, styling, fee, and 3DS (PAAY) settings */
  settings?: TokenizerSettings;
  /** Optional CSP nonce for the Tokenizer script tag */
  cspNonce?: string;
  /** Optional SRI integrity hash for the Tokenizer script tag */
  scriptIntegrity?: string;
  /** Script load timeout in ms */
  scriptTimeoutMs?: number;
}

/**
 * Raw Approvely `Tokenizer` global instance.
 */
export interface TokenizerInstance {
  submit(amount?: string): void;
  setError(field: string): void;
  setExpDate(mmYy: string): void;
  isSurchargeable(state: string, bin: unknown): boolean;
}

export interface TokenizerConstructor {
  new (options: {
    url: string;
    apikey: string;
    container: string | HTMLElement;
    amount?: number;
    settings?: TokenizerSettings;
    submission: (resp: TokenizerSubmissionResponse) => void;
    onLoad?: () => void;
    onPaymentChange?: (type: string) => void;
    validCard?: (card: TokenizerValidCardInfo) => void;
    achOnChange?: (data: unknown) => void;
    magStripeSwipe?: (data: unknown) => void;
  }): TokenizerInstance;
}

/**
 * Imperative handle exposed by `<TokenizerForm ref={...} />` and `useTokenizer()`.
 */
export interface TokenizerHandle {
  /** Submit the form and resolve with the submission response. Pass `amount` as a decimal string (e.g. `'25.00'`) when 3DS is enabled. */
  submit: (amount?: string) => Promise<TokenizerSubmissionResponse>;
  /** Highlight a specific field as invalid */
  setError: (field: string) => void;
  /** Programmatically set the expiration date (`MM/YY`) */
  setExpDate: (mmYy: string) => void;
  /** Check if a card can be surcharged in a given US state */
  isSurchargeable: (state: string, bin: unknown) => boolean;
}
