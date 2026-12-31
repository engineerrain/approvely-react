import { DEFAULT_SCRIPT_TIMEOUT_MS } from './constants';
import { ApprovelyError } from './errors';
import { isBrowser } from './guards';

export interface ScriptLoadOptions {
  /** Optional Content Security Policy nonce for the injected `<script>` tag */
  nonce?: string;
  /** Optional Subresource Integrity (SRI) hash */
  integrity?: string;
  /** Cross-origin attribute when using SRI or strict CORS policies */
  crossOrigin?: 'anonymous' | 'use-credentials';
  /** Maximum time in ms to wait for script load before rejecting */
  timeoutMs?: number;
}

const inFlightScripts = new Map<string, Promise<void>>();
const loadedScripts = new Set<string>();

/**
 * Clears the internal script loader cache. Intended for unit tests.
 * @internal
 */
export function resetScriptLoaderCache(): void {
  inFlightScripts.clear();
  loadedScripts.clear();
}

/**
 * Idempotently loads an external script in the browser.
 * - Deduplicates concurrent calls for the same `src`.
 * - Evicts failed loads from cache so subsequent retries can succeed.
 * - Supports CSP `nonce`, SRI `integrity`, and configurable timeout.
 */
export function loadExternalScript(
  src: string,
  options: ScriptLoadOptions = {},
): Promise<void> {
  if (!isBrowser()) {
    return Promise.reject(
      new ApprovelyError(
        'SSR_UNSUPPORTED',
        `Cannot load external script "${src}" outside of a browser environment.`,
      ),
    );
  }

  if (loadedScripts.has(src)) {
    return Promise.resolve();
  }

  const existing = inFlightScripts.get(src);
  if (existing) {
    return existing;
  }

  // Check if consumer already included the script tag manually in index.html
  const existingEl = document.querySelector<HTMLScriptElement>(
    `script[src="${src}"]`,
  );
  if (existingEl && existingEl.dataset.approvelyLoaded === 'true') {
    loadedScripts.add(src);
    return Promise.resolve();
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_SCRIPT_TIMEOUT_MS;

  const promise = new Promise<void>((resolve, reject) => {
    const script = existingEl ?? document.createElement('script');
    script.src = src;
    script.async = true;

    if (options.nonce) {
      script.nonce = options.nonce;
    }
    if (options.integrity) {
      script.integrity = options.integrity;
    }
    if (options.crossOrigin) {
      script.crossOrigin = options.crossOrigin;
    }

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      inFlightScripts.delete(src);
      reject(
        new ApprovelyError(
          'SCRIPT_TIMEOUT',
          `Timed out after ${timeoutMs}ms while loading script: ${src}`,
        ),
      );
    }, timeoutMs);

    const onLoad = () => {
      if (settled) return;
      settled = true;
      cleanup();
      script.dataset.approvelyLoaded = 'true';
      loadedScripts.add(src);
      inFlightScripts.delete(src);
      resolve();
    };

    const onError = (event: Event) => {
      if (settled) return;
      settled = true;
      cleanup();
      inFlightScripts.delete(src);
      reject(
        new ApprovelyError(
          'SCRIPT_LOAD_ERROR',
          `Failed to load external script: ${src}`,
          event,
        ),
      );
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    if (!existingEl) {
      (document.head ?? document.body ?? document.documentElement).appendChild(
        script,
      );
    }
  });

  inFlightScripts.set(src, promise);
  return promise;
}
