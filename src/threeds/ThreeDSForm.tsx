import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import { generateThreeDSTransactionId } from './helpers';
import {
  type ThreeDSHandle,
  type UseThreeDSConfig,
  type UseThreeDSReturn,
  useThreeDS,
} from './useThreeDS';

export interface ThreeDSFormProps
  extends UseThreeDSConfig,
    Omit<React.FormHTMLAttributes<HTMLFormElement>, 'id' | 'onError' | 'children'> {
  /** Decimal transaction amount (e.g. `"25.00"`) injected as a hidden `data-threeds="amount"` input */
  amount?: string;
  /** Optional custom 3DS transaction ID injected as `data-threeds="id"` (auto-generated if omitted) */
  transactionId?: string;
  /** Form contents — either standard ReactNode or a render function receiving `UseThreeDSReturn` */
  children: React.ReactNode | ((state: UseThreeDSReturn) => React.ReactNode);
}

/**
 * Renders a `<form>` bound to PAAY's 3D Secure JS SDK (`ThreeDS`).
 * Automatically manages the `formId`, hidden `data-threeds="id"` and `data-threeds="amount"` inputs,
 * and exposes `verify()` via `ref` or render-prop children.
 */
export const ThreeDSForm = forwardRef<ThreeDSHandle, ThreeDSFormProps>(
  function ThreeDSForm(
    {
      formId: customFormId,
      apiKey,
      jwt,
      sandbox,
      options,
      cspNonce,
      scriptIntegrity,
      scriptTimeoutMs,
      onVerified,
      onError,
      amount,
      transactionId,
      children,
      ...formProps
    },
    ref,
  ) {
    const threeDS = useThreeDS({
      formId: customFormId,
      apiKey,
      jwt,
      sandbox,
      options,
      cspNonce,
      scriptIntegrity,
      scriptTimeoutMs,
      onVerified,
      onError,
    });

    const stableTransactionId = useMemo(
      () => transactionId ?? generateThreeDSTransactionId(),
      [transactionId],
    );

    useImperativeHandle(
      ref,
      () => ({
        verify: threeDS.verify,
      }),
      [threeDS.verify],
    );

    return (
      <form
        {...formProps}
        id={threeDS.formId}
        data-approvely-threeds-ready={threeDS.isReady ? 'true' : 'false'}
      >
        <input
          type="hidden"
          name="x_transaction_id"
          value={stableTransactionId}
          data-threeds="id"
          readOnly
        />
        {amount !== undefined ? (
          <input
            type="hidden"
            name="paayAmount"
            value={amount}
            data-threeds="amount"
            readOnly
          />
        ) : null}
        {typeof children === 'function' ? children(threeDS) : children}
      </form>
    );
  },
);
