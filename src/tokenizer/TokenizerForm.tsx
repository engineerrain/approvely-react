import React, { forwardRef, useImperativeHandle } from 'react';
import type { TokenizerConfig, TokenizerHandle } from './types';
import { useTokenizer } from './useTokenizer';

export interface TokenizerFormProps extends TokenizerConfig {
  /** Optional CSS class for the container `<div>` */
  className?: string;
  /** Optional inline styles for the container `<div>` */
  style?: React.CSSProperties;
  /** Optional fallback content rendered while the iframe is loading */
  fallback?: React.ReactNode;
  /** Optional error render prop when script loading or initialization fails */
  renderError?: (error: Error) => React.ReactNode;
}

/**
 * Renders an Approvely Tokenizer (or 3DS Tokenizer) hosted payment iframe.
 * Expose imperative methods (`submit`, `setError`, `setExpDate`, `isSurchargeable`) via `ref`.
 */
export const TokenizerForm = forwardRef<TokenizerHandle, TokenizerFormProps>(
  function TokenizerForm(
    { className, style, fallback, renderError, ...config },
    ref,
  ) {
    const {
      containerRef,
      containerId,
      isReady,
      error,
      submit,
      setError,
      setExpDate,
      isSurchargeable,
    } = useTokenizer(config);

    useImperativeHandle(
      ref,
      () => ({
        submit,
        setError,
        setExpDate,
        isSurchargeable,
      }),
      [submit, setError, setExpDate, isSurchargeable],
    );

    if (error && renderError) {
      return <>{renderError(error)}</>;
    }

    return (
      <>
        {!isReady && !error && fallback ? fallback : null}
        <div
          id={containerId}
          ref={containerRef}
          className={className}
          style={style}
          data-approvely-ready={isReady ? 'true' : 'false'}
        />
      </>
    );
  },
);
