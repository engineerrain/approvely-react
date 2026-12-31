/**
 * 3D Secure authentication status codes returned by PAAY / Approvely.
 * - `Y`: Authenticated — Cardholder verified (Liability shift: Yes)
 * - `A`: Attempted — Issuer doesn't fully support 3DS (Liability shift: Yes, typically)
 * - `N`: Not Authenticated — Cardholder failed authentication (Liability shift: No)
 * - `R`: Rejected — Issuer rejected authentication (Liability shift: No)
 * - `U`: Unavailable — Technical issue / could not be performed (Liability shift: No)
 * - `C`: Challenge — Cardholder was challenged (handled by SDK)
 */
export type ThreeDSStatus = 'Y' | 'A' | 'N' | 'R' | 'U' | 'C';

/**
 * Raw 3DS authentication response returned by PAAY's `ThreeDS.verify()`.
 */
export interface ThreeDSAuthResult {
  /** CAVV — Base64-encoded cryptographic proof of authentication. Pass as `cavv`. */
  authenticationValue?: string;
  /** Electronic Commerce Indicator (e.g. `"05"` Visa, `"02"` Mastercard). Pass as `eci`. */
  eci: string;
  /** Authentication status code */
  status: ThreeDSStatus;
  /** Directory Server Transaction ID (used as `xid` for 3DS 2.x). */
  dsTransId: string;
  /** Access Control Server transaction ID */
  acsTransId?: string;
  /** 3DS protocol version (e.g. `"2.2.0"`, `"2.1.0"`) */
  protocolVersion?: string;
  /** Whether Strong Customer Authentication (SCA) was applied */
  scaIndicator?: boolean;
  /** Rebill CAVV when `rebill` option is enabled */
  rebill_cavv?: string;
  /** Rebill ECI when `rebill` option is enabled */
  rebill_eci?: string;
  /** Rebill XID when `rebill` option is enabled */
  rebill_xid?: string;
}

/**
 * Gateway-ready `three_d_secure` payload for `/api/transaction`.
 */
export interface GatewayThreeDSecurePayload {
  cavv: string;
  eci: string;
  xid: string;
}

/**
 * Options passed to PAAY's `new ThreeDS(formId, apiKey, jwt, options)` constructor.
 */
export interface ThreeDSOptions {
  /** Auto-trigger authentication as card fields are filled (default: `true`) */
  autoSubmit?: boolean;
  /** PAAY API endpoint. Use `PAAY_SANDBOX_ENDPOINT` for testing; omit for production. */
  endpoint?: string;
  /** Enable detailed console logging for debugging (default: `false`) */
  verbose?: boolean;
  /** Automatically inject `cavv`, `eci`, and `xid` hidden inputs into the form (default: `true`) */
  appendForm?: boolean;
  /** Custom `name` attribute for the auto-appended ECI input (default: `"eci"`) */
  eciInputId?: string;
  /** Custom `name` attribute for the auto-appended CAVV input (default: `"cavv"`) */
  cavvInputId?: string;
  /** Custom `name` attribute for the auto-appended XID input (default: `"xid"`) */
  xidInputId?: string;
  /** Decimal amount (e.g. `"89.95"`) to also authenticate a recurring rebill, or `false` */
  rebill?: false | string;
}

/**
 * Raw PAAY `ThreeDS` global instance interface.
 */
export interface ThreeDSInstance {
  verify(callbacks: {
    resolve: (data: ThreeDSAuthResult) => void;
    reject: (error: unknown) => void;
  }): void;
}

export interface ThreeDSConstructor {
  new (
    formId: string,
    apiKey: string,
    jwt: string | null,
    options?: ThreeDSOptions,
  ): ThreeDSInstance;
}
