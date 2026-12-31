import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useApprovelyConfig } from '../context/ApprovelyProvider';
import {
  APPROVELY_SANDBOX_URL,
  TOKENIZER_SCRIPT_PATH,
  TOKEN_TTL_MS,
} from '../core/constants';
import { ApprovelyError } from '../core/errors';
import {
  assertPublicApiKey,
  isBrowser,
  normalizeGatewayUrl,
} from '../core/guards';
import { loadExternalScript } from '../core/script-loader';
import type {
  TokenizerConfig,
  TokenizerConstructor,
  TokenizerHandle,
  TokenizerInstance,
  TokenizerSubmissionResponse,
} from './types';

declare global {
  interface Window {
    Tokenizer?: TokenizerConstructor;
  }
}

export interface UseTokenizerReturn extends TokenizerHandle {
  /** Ref to attach to the container `<div>` where Tokenizer will mount its iframe */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Stable DOM ID applied to the container element */
  containerId: string;
  /** True once the Tokenizer script is loaded and the iframe has finished loading */
  isReady: boolean;
  /** True while `submit()` is in progress */
  isSubmitting: boolean;
  /** Initialization or script-loading error, if any */
  error: ApprovelyError | null;
}

/**
 * Checks whether a Tokenizer token's `expiresAt` timestamp has passed.
 */
export function isTokenizerTokenExpired(expiresAt: number): boolean {
  return Date.now() >= expiresAt;
}

/**
 * React hook for managing an Approvely Tokenizer (and 3DS Tokenizer) instance.
 * Handles SSR-safe script loading, React 18/19 StrictMode cleanup, ref-backed callbacks,
 * and a Promise-based `submit()` wrapper.
 */
export function useTokenizer(config: TokenizerConfig = {}): UseTokenizerReturn {
  const providerConfig = useApprovelyConfig();
  const rawId = useId();
  const containerId = `approvely-tokenizer-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<TokenizerInstance | null>(null);
  const pendingSubmitRef = useRef<{
    resolve: (resp: TokenizerSubmissionResponse) => void;
    reject: (err: unknown) => void;
  } | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setErrorState] = useState<ApprovelyError | null>(null);

  const resolvedUrl = normalizeGatewayUrl(
    config.url ?? providerConfig.url ?? APPROVELY_SANDBOX_URL,
  );
  const resolvedApiKey = config.apikey ?? providerConfig.publicKey ?? '';
  const resolvedNonce = config.cspNonce ?? providerConfig.cspNonce;
  const resolvedTimeout =
    config.scriptTimeoutMs ?? providerConfig.scriptTimeoutMs;

  // Keep latest callbacks in a ref so inline functions never force iframe re-creation
  const callbacksRef = useRef(config);
  callbacksRef.current = config;

  // Serialize settings so object identity changes in render don't unnecessarily tear down the iframe
  const serializedSettings = JSON.stringify(config.settings ?? {});

  useEffect(() => {
    if (!isBrowser()) return;

    let cancelled = false;
    setIsReady(false);
    setErrorState(null);

    try {
      assertPublicApiKey(resolvedApiKey);
    } catch (err) {
      const approvelyErr =
        err instanceof ApprovelyError
          ? err
          : new ApprovelyError('INVALID_API_KEY', String(err), err);
      setErrorState(approvelyErr);
      return;
    }

    const scriptSrc = `${resolvedUrl}${TOKENIZER_SCRIPT_PATH}`;

    loadExternalScript(scriptSrc, {
      nonce: resolvedNonce,
      integrity: config.scriptIntegrity,
      crossOrigin: config.scriptIntegrity ? 'anonymous' : undefined,
      timeoutMs: resolvedTimeout,
    })
      .then(() => {
        if (cancelled) return;

        const containerEl = containerRef.current;
        if (!containerEl) return;

        const TokenizerCtor = window.Tokenizer;
        if (!TokenizerCtor) {
          throw new ApprovelyError(
            'SCRIPT_LOAD_ERROR',
            `Tokenizer script loaded from "${scriptSrc}", but window.Tokenizer is undefined.`,
          );
        }

        // Clear any leftover iframe from prior mount (e.g. StrictMode double-invoke)
        containerEl.innerHTML = '';

        const parsedSettings = serializedSettings
          ? (JSON.parse(serializedSettings) as TokenizerConfig['settings'])
          : undefined;

        const instance = new TokenizerCtor({
          url: resolvedUrl,
          apikey: resolvedApiKey,
          container: `#${containerId}`,
          amount: callbacksRef.current.amount,
          settings: parsedSettings,
          submission: (rawResp) => {
            const enrichedResp: TokenizerSubmissionResponse =
              rawResp.status === 'success'
                ? {
                    ...rawResp,
                    expiresAt: Date.now() + TOKEN_TTL_MS,
                  }
                : rawResp;

            setIsSubmitting(false);

            if (pendingSubmitRef.current) {
              const { resolve } = pendingSubmitRef.current;
              pendingSubmitRef.current = null;
              resolve(enrichedResp);
            }

            callbacksRef.current.onSubmission?.(enrichedResp);
          },
          onLoad: () => {
            if (!cancelled) {
              setIsReady(true);
              callbacksRef.current.onLoad?.();
            }
          },
          onPaymentChange: (type) => {
            callbacksRef.current.onPaymentChange?.(type);
          },
          validCard: (card) => {
            callbacksRef.current.onValidCard?.(card);
          },
          achOnChange: (data) => {
            callbacksRef.current.onAchChange?.(data);
          },
          magStripeSwipe: (data) => {
            callbacksRef.current.onMagStripeSwipe?.(data);
          },
        });

        instanceRef.current = instance;
      })
      .catch((err) => {
        if (cancelled) return;
        const approvelyErr =
          err instanceof ApprovelyError
            ? err
            : new ApprovelyError(
                'SCRIPT_LOAD_ERROR',
                'Failed to initialize Approvely Tokenizer.',
                err,
              );
        setErrorState(approvelyErr);
      });

    return () => {
      cancelled = true;
      instanceRef.current = null;
      if (pendingSubmitRef.current) {
        pendingSubmitRef.current.reject(
          new ApprovelyError(
            'SUBMISSION_ERROR',
            'Tokenizer unmounted before submission completed.',
          ),
        );
        pendingSubmitRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [
    resolvedUrl,
    resolvedApiKey,
    resolvedNonce,
    resolvedTimeout,
    config.scriptIntegrity,
    config.amount,
    serializedSettings,
    containerId,
  ]);

  const submit = useCallback(
    (amount?: string): Promise<TokenizerSubmissionResponse> => {
      const instance = instanceRef.current;
      if (!instance) {
        return Promise.reject(
          new ApprovelyError(
            'NOT_INITIALIZED',
            'Tokenizer is not initialized yet. Wait for `isReady` before calling `submit()`.',
          ),
        );
      }

      const paaySettings = callbacksRef.current.settings?.paay;
      if (paaySettings && !paaySettings.forceDisabled && amount === undefined) {
        console.warn(
          '[@approvely-sdk/react] Calling `submit()` without an amount string when 3DS (`settings.paay`) is enabled triggers Non-Payment Authentication. Pass an amount string (e.g. `submit("25.00")`) for payment authentication.',
        );
      }

      setIsSubmitting(true);

      return new Promise<TokenizerSubmissionResponse>((resolve, reject) => {
        pendingSubmitRef.current = { resolve, reject };
        try {
          if (amount !== undefined) {
            instance.submit(amount);
          } else {
            instance.submit();
          }
        } catch (err) {
          setIsSubmitting(false);
          pendingSubmitRef.current = null;
          reject(
            new ApprovelyError(
              'SUBMISSION_ERROR',
              'Tokenizer.submit() threw synchronously.',
              err,
            ),
          );
        }
      });
    },
    [],
  );

  const setError = useCallback((field: string) => {
    instanceRef.current?.setError(field);
  }, []);

  const setExpDate = useCallback((mmYy: string) => {
    instanceRef.current?.setExpDate(mmYy);
  }, []);

  const isSurchargeable = useCallback((state: string, bin: unknown): boolean => {
    if (!instanceRef.current) return false;
    return instanceRef.current.isSurchargeable(state, bin);
  }, []);

  return {
    containerRef,
    containerId,
    isReady,
    isSubmitting,
    error,
    submit,
    setError,
    setExpDate,
    isSurchargeable,
  };
}
