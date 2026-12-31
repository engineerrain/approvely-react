import React, { createContext, useContext, useMemo } from 'react';
import { APPROVELY_SANDBOX_URL } from '../core/constants';

export interface ApprovelyConfig {
  /** Approvely gateway base URL (e.g. `https://sandbox.approvely.net` or your production URL) */
  url?: string;
  /** Public API key (`pub_XXXX`) for Tokenizer */
  publicKey?: string;
  /** PAAY API key for standalone 3D Secure (`ThreeDS`) */
  paayApiKey?: string;
  /** Enable sandbox mode for 3DS / PAAY */
  sandbox?: boolean;
  /** Optional CSP nonce passed to dynamically injected script tags */
  cspNonce?: string;
  /** Timeout in ms for loading external scripts */
  scriptTimeoutMs?: number;
}

const ApprovelyContext = createContext<ApprovelyConfig>({});

export interface ApprovelyProviderProps extends ApprovelyConfig {
  children: React.ReactNode;
}

/**
 * Provides shared Approvely configuration (`url`, `publicKey`, `paayApiKey`, `sandbox`, `cspNonce`)
 * to nested `<TokenizerForm />` and `<ThreeDSForm />` components or hooks.
 */
export function ApprovelyProvider({
  url = APPROVELY_SANDBOX_URL,
  publicKey,
  paayApiKey,
  sandbox = false,
  cspNonce,
  scriptTimeoutMs,
  children,
}: ApprovelyProviderProps): React.ReactElement {
  const value = useMemo<ApprovelyConfig>(
    () => ({
      url,
      publicKey,
      paayApiKey,
      sandbox,
      cspNonce,
      scriptTimeoutMs,
    }),
    [url, publicKey, paayApiKey, sandbox, cspNonce, scriptTimeoutMs],
  );

  return (
    <ApprovelyContext.Provider value={value}>
      {children}
    </ApprovelyContext.Provider>
  );
}

/**
 * Reads the nearest `<ApprovelyProvider>` configuration.
 */
export function useApprovelyConfig(): ApprovelyConfig {
  return useContext(ApprovelyContext);
}
