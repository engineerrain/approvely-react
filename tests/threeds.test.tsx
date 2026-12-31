import React, { createRef } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PAAY_SANDBOX_ENDPOINT } from '../src/core/constants';
import {
  ThreeDSForm,
  isLiabilityShifted,
  threeDSFieldProps,
  toGatewayThreeDSecure,
  type ThreeDSHandle,
} from '../src/threeds';

function installMockThreeDS(mode: 'success' | 'reject' = 'success') {
  const instances: Array<{
    formId: string;
    apiKey: string;
    jwt: string | null;
    options?: Record<string, unknown>;
  }> = [];

  class MockThreeDS {
    constructor(
      public formId: string,
      public apiKey: string,
      public jwt: string | null,
      public options?: Record<string, unknown>,
    ) {
      instances.push(this);
    }

    verify = vi.fn(
      ({
        resolve,
        reject,
      }: {
        resolve: (data: unknown) => void;
        reject: (err: unknown) => void;
      }) => {
        if (mode === 'reject') {
          reject(new Error('ACS timeout'));
          return;
        }
        resolve({
          authenticationValue: 'XYi1pplo2XITHfJdT21SweFz1us=',
          eci: '05',
          status: 'Y',
          protocolVersion: '2.2.0',
          dsTransId: 'd65e93c3-35ab-41ba-b307-767bfc19eae3',
        });
      },
    );
  }

  window.ThreeDS = MockThreeDS as unknown as typeof window.ThreeDS;
  return instances;
}

function flushPaayScriptLoad() {
  const script = document.querySelector<HTMLScriptElement>(
    'script[src*="3dsintegrator.com"]',
  );
  script?.dispatchEvent(new Event('load'));
}

describe('ThreeDSForm & helpers', () => {
  it('renders form with data-threeds hidden fields and verifies 3DS', async () => {
    const instances = installMockThreeDS('success');
    const ref = createRef<ThreeDSHandle>();
    const onVerified = vi.fn();

    const { container } = render(
      <ThreeDSForm
        ref={ref}
        apiKey="paay_key_123"
        sandbox
        amount="25.00"
        options={{ autoSubmit: false }}
        onVerified={onVerified}
      >
        <input type="text" {...threeDSFieldProps('pan')} />
      </ThreeDSForm>,
    );

    expect(
      container.querySelector('input[data-threeds="id"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('input[data-threeds="amount"]'),
    ).toHaveValue('25.00');
    expect(
      container.querySelector('input[data-threeds="pan"]'),
    ).toBeInTheDocument();

    await act(async () => {
      flushPaayScriptLoad();
    });

    await waitFor(() => {
      expect(
        container.querySelector('[data-approvely-threeds-ready="true"]'),
      ).toBeInTheDocument();
    });

    expect(instances[0]?.options?.endpoint).toBe(PAAY_SANDBOX_ENDPOINT);

    const authResult = await act(async () => ref.current!.verify());
    expect(authResult.status).toBe('Y');
    expect(onVerified).toHaveBeenCalledWith(authResult);

    expect(isLiabilityShifted(authResult.status)).toBe(true);
    expect(isLiabilityShifted('N')).toBe(false);
    expect(toGatewayThreeDSecure(authResult)).toEqual({
      cavv: 'XYi1pplo2XITHfJdT21SweFz1us=',
      eci: '05',
      xid: 'd65e93c3-35ab-41ba-b307-767bfc19eae3',
    });
  });

  it('rejects with ApprovelyError when PAAY verify rejects', async () => {
    installMockThreeDS('reject');
    const ref = createRef<ThreeDSHandle>();
    const onError = vi.fn();

    const { container } = render(
      <ThreeDSForm
        ref={ref}
        apiKey="paay_key_123"
        options={{ autoSubmit: false }}
        onError={onError}
      >
        <input type="text" {...threeDSFieldProps('pan')} />
      </ThreeDSForm>,
    );

    await act(async () => {
      flushPaayScriptLoad();
    });

    await waitFor(() => {
      expect(
        container.querySelector('[data-approvely-threeds-ready="true"]'),
      ).toBeInTheDocument();
    });

    await expect(act(async () => ref.current!.verify())).rejects.toMatchObject({
      name: 'ApprovelyError',
      code: 'THREEDS_ERROR',
    });
    expect(onError).toHaveBeenCalled();
  });
});
