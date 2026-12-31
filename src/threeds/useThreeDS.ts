import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useApprovelyConfig } from '../context/ApprovelyProvider';
import {
  PAAY_SANDBOX_ENDPOINT,
  PAAY_THREEDS_SCRIPT_URL,
} from '../core/constants';
import { ApprovelyError } from '../core/errors';
import { isBrowser } from '../core/guards';
import { loadExternalScript } from '../core/script-loader';
import type {
  ThreeDSAuthResult,
  ThreeDSConstructor,
  ThreeDSInstance,
  ThreeDSOptions,
} from './types';

declare global {
  interface Window {
    ThreeDS?: ThreeDSConstructor;
  }
}

export interface UseThreeDSConfig {
  /** Custom `<form id="...">`. If omitted, a unique React ID is generated. */
  formId?: string;
  /** Your PAAY API key. Falls back to `ApprovelyProvider` `paayApiKey`. */
  apiKey?: string;
  /** Optional server-generated JWT; pass `null` (default) to let PAAY generate one. */
  jwt?: string | null;
  /** Use PAAY sandbox endpoint (`https://api-sandbox.3dsintegrator.com/v2.2`) when `options.endpoint` is omitted. */
  sandbox?: boolean;
  /** PAAY ThreeDS constructor options */
  options?: ThreeDSOptions;
  /** Optional CSP nonce for the PAAY script tag */
  cspNonce?: string;
  /** Optional SRI integrity hash for the PAAY script tag */
  scriptIntegrity?: string;
  /** Script load timeout in ms */
  scriptTimeoutMs?: number;
  /** Callback invoked when `verify()` resolves */
  onVerified?: (result: ThreeDSAuthResult) => void;
  /** Callback invoked when `verify()` rejects */
  onError?: (error: ApprovelyError) => void;
}

export interface ThreeDSHandle {
  /** Manually trigger 3DS authentication (use with `options.autoSubmit: false`) */
  verify: () => Promise<ThreeDSAuthResult>;
}

export interface UseThreeDSReturn extends ThreeDSHandle {
  /** The `<form>` element `id` bound to the PAAY `ThreeDS` instance */
  formId: string;
  /** True once the PAAY script is loaded and `new ThreeDS(...)` is initialized */
  isReady: boolean;
  /** True while `verify()` is awaiting authentication */
  isVerifying: boolean;
  /** Latest 3DS authentication result */
  result: ThreeDSAuthResult | null;
  /** Script-loading, initialization, or verification error */
  error: ApprovelyError | null;
}

/**
 * React hook for integrating PAAY's 3D Secure JS SDK (`ThreeDS`) with custom
 * payment forms or hybrid Tokenizer + 3DS flows.
 */
export function useThreeDS(config: UseThreeDSConfig = {}): UseThreeDSReturn {
  const providerConfig = useApprovelyConfig();
  const rawId = useId();
  const fallbackFormId = `approvely-threeds-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const formId = config.formId ?? fallbackFormId;

  const instanceRef = useRef<ThreeDSInstance | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [result, setResult] = useState<ThreeDSAuthResult | null>(null);
  const [error, setError] = useState<ApprovelyError | null>(null);

  const resolvedApiKey = config.apiKey ?? providerConfig.paayApiKey ?? '';
  const resolvedSandbox = config.sandbox ?? providerConfig.sandbox ?? false;
  const resolvedNonce = config.cspNonce ?? providerConfig.cspNonce;
  const resolvedTimeout =
    config.scriptTimeoutMs ?? providerConfig.scriptTimeoutMs;

  const callbacksRef = useRef(config);
  callbacksRef.current = config;

  const serializedOptions = JSON.stringify({
    ...config.options,
    endpoint:
      config.options?.endpoint ??
      (resolvedSandbox ? PAAY_SANDBOX_ENDPOINT : undefined),
  });

  useEffect(() => {
    if (!isBrowser()) return;

    let cancelled = false;
    setIsReady(false);
    setError(null);

    if (!resolvedApiKey.trim()) {
      setError(
        new ApprovelyError(
          'INVALID_API_KEY',
          'PAAY API key (`apiKey`) is required for 3D Secure.',
        ),
      );
      return;
    }

    loadExternalScript(PAAY_THREEDS_SCRIPT_URL, {
      nonce: resolvedNonce,
      integrity: config.scriptIntegrity,
      crossOrigin: config.scriptIntegrity ? 'anonymous' : undefined,
      timeoutMs: resolvedTimeout,
    })
      .then(() => {
        if (cancelled) return;

        const ThreeDSCtor = window.ThreeDS;
        if (!ThreeDSCtor) {
          throw new ApprovelyError(
            'SCRIPT_LOAD_ERROR',
            `PAAY 3DS script loaded from "${PAAY_THREEDS_SCRIPT_URL}", but window.ThreeDS is undefined.`,
          );
        }

        const formEl = document.getElementById(formId);
        if (!formEl) {
          throw new ApprovelyError(
            'NOT_INITIALIZED',
            `ThreeDS form element with id="${formId}" was not found in the DOM.`,
          );
        }

        const parsedOptions = JSON.parse(serializedOptions) as ThreeDSOptions;
        const instance = new ThreeDSCtor(
          formId,
          resolvedApiKey,
          config.jwt ?? null,
          parsedOptions,
        );

        instanceRef.current = instance;
        setIsReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        const approvelyErr =
          err instanceof ApprovelyError
            ? err
            : new ApprovelyError(
                'THREEDS_ERROR',
                'Failed to initialize PAAY 3D Secure SDK.',
                err,
              );
        setError(approvelyErr);
      });

    return () => {
      cancelled = true;
      instanceRef.current = null;
    };
  }, [
    formId,
    resolvedApiKey,
    config.jwt,
    config.scriptIntegrity,
    resolvedNonce,
    resolvedTimeout,
    serializedOptions,
  ]);

  const verify = useCallback((): Promise<ThreeDSAuthResult> => {
    const instance = instanceRef.current;
    if (!instance) {
      const notReadyErr = new ApprovelyError(
        'NOT_INITIALIZED',
        'PAAY ThreeDS SDK is not initialized yet. Wait for `isReady` before calling `verify()`.',
      );
      return Promise.reject(notReadyErr);
    }

    setIsVerifying(true);
    setError(null);

    return new Promise<ThreeDSAuthResult>((resolve, reject) => {
      try {
        instance.verify({
          resolve: (data) => {
            setIsVerifying(false);
            setResult(data);
            callbacksRef.current.onVerified?.(data);
            resolve(data);
          },
          reject: (rawErr) => {
            setIsVerifying(false);
            const approvelyErr =
              rawErr instanceof ApprovelyError
                ? rawErr
                : new ApprovelyError(
                    'THREEDS_ERROR',
                    '3D Secure authentication failed.',
                    rawErr,
                  );
            setError(approvelyErr);
            callbacksRef.current.onError?.(approvelyErr);
            reject(approvelyErr);
          },
        });
      } catch (err) {
        setIsVerifying(false);
        const approvelyErr = new ApprovelyError(
          'THREEDS_ERROR',
          'ThreeDS.verify() threw synchronously.',
          err,
        );
        setError(approvelyErr);
        callbacksRef.current.onError?.(approvelyErr);
        reject(approvelyErr);
      }
    });
  }, []);

  return {
    formId,
    isReady,
    isVerifying,
    result,
    error,
    verify,
  };
}
