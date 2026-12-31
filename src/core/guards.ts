import { ApprovelyError } from './errors';

/**
 * Returns true when running in a browser DOM environment.
 */
export function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Normalizes a gateway base URL by trimming trailing slashes.
 */
export function normalizeGatewayUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Enforces that a secret gateway API key (`api_*`) is never passed to client-side code.
 * Public keys for Approvely Tokenizer use the `pub_` prefix.
 */
export function assertPublicApiKey(apikey: string): void {
  const trimmed = apikey.trim();
  if (!trimmed) {
    throw new ApprovelyError(
      'INVALID_API_KEY',
      'Approvely public API key (`apikey`) is required and cannot be empty.',
    );
  }

  if (trimmed.startsWith('api_')) {
    throw new ApprovelyError(
      'INVALID_API_KEY',
      'Security violation: secret gateway key (`api_*`) must never be used in client-side React code. Use your public key (`pub_*`) instead.',
    );
  }
}
