import type {
  GatewayThreeDSecurePayload,
  ThreeDSAuthResult,
  ThreeDSStatus,
} from './types';

export type ThreeDSFieldName = 'pan' | 'month' | 'year' | 'id' | 'amount';

/**
 * Returns props `{ 'data-threeds': field }` for tagging custom form inputs
 * so PAAY's 3DS SDK can read card/transaction fields.
 */
export function threeDSFieldProps(field: ThreeDSFieldName): {
  'data-threeds': ThreeDSFieldName;
} {
  return { 'data-threeds': field };
}

/**
 * Returns true if the 3DS authentication status qualifies for chargeback liability shift
 * (`'Y'` Authenticated or `'A'` Attempted).
 */
export function isLiabilityShifted(status: ThreeDSStatus): boolean {
  return status === 'Y' || status === 'A';
}

/**
 * Maps a PAAY `ThreeDSAuthResult` into the `three_d_secure` object expected by
 * Approvely's `/api/transaction` endpoint (`cavv`, `eci`, `xid`).
 * Returns `null` if `authenticationValue` (CAVV) is not present.
 */
export function toGatewayThreeDSecure(
  result: ThreeDSAuthResult,
): GatewayThreeDSecurePayload | null {
  if (!result.authenticationValue || !result.eci || !result.dsTransId) {
    return null;
  }

  return {
    cavv: result.authenticationValue,
    eci: result.eci,
    xid: result.dsTransId,
  };
}

/**
 * Generates a unique 3DS session transaction ID for `data-threeds="id"`.
 */
export function generateThreeDSTransactionId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `id-${crypto.randomUUID()}`;
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
