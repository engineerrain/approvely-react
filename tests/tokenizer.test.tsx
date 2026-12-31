import React, { createRef } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApprovelyProvider } from '../src/context/ApprovelyProvider';
import {
  TokenizerForm,
  isTokenizerTokenExpired,
  type TokenizerHandle,
} from '../src/tokenizer';

function installMockTokenizer() {
  const instances: Array<{
    options: Record<string, unknown>;
    submit: ReturnType<typeof vi.fn>;
    setError: ReturnType<typeof vi.fn>;
    setExpDate: ReturnType<typeof vi.fn>;
    isSurchargeable: ReturnType<typeof vi.fn>;
  }> = [];

  class MockTokenizer {
    submit = vi.fn((amount?: string) => {
      const submission = this.options.submission as (resp: unknown) => void;
      if (amount === 'fail') {
        submission({ status: 'validation', invalid: ['cvv'] });
        return;
      }
      submission({
        status: 'success',
        token: 'tok_test_123',
        paay: amount ? { status: 'Y', eci: '05' } : undefined,
      });
    });
    setError = vi.fn();
    setExpDate = vi.fn();
    isSurchargeable = vi.fn(() => true);

    constructor(public options: Record<string, unknown>) {
      instances.push(this);
      setTimeout(() => {
        const onLoad = options.onLoad as (() => void) | undefined;
        onLoad?.();
      }, 0);
    }
  }

  window.Tokenizer = MockTokenizer as unknown as typeof window.Tokenizer;
  return instances;
}

function flushTokenizerScriptLoad() {
  const script = document.querySelector<HTMLScriptElement>(
    'script[src*="/tokenizer/tokenizer.js"]',
  );
  script?.dispatchEvent(new Event('load'));
}

describe('TokenizerForm & 3DS Tokenizer', () => {
  it('rejects secret api_ keys on the client', async () => {
    const renderError = vi.fn((err: Error) => (
      <div role="alert">{err.message}</div>
    ));

    const { getByRole } = render(
      <TokenizerForm apikey="api_secret_key" renderError={renderError} />,
    );

    await waitFor(() => {
      expect(getByRole('alert')).toHaveTextContent(/Security violation/i);
    });
  });

  it('initializes Tokenizer via ApprovelyProvider and resolves submit() Promise', async () => {
    const instances = installMockTokenizer();
    const ref = createRef<TokenizerHandle>();
    const onSubmission = vi.fn();

    const { container } = render(
      <ApprovelyProvider
        url="https://sandbox.approvely.net/"
        publicKey="pub_test_123"
      >
        <TokenizerForm
          ref={ref}
          amount={2500}
          settings={{
            paay: { sandbox: true, rejectChallenges: ['N', 'R'] },
            payment: { calculateFees: true },
          }}
          onSubmission={onSubmission}
        />
      </ApprovelyProvider>,
    );

    await act(async () => {
      flushTokenizerScriptLoad();
    });

    await waitFor(() => {
      const el = container.querySelector('[data-approvely-ready="true"]');
      expect(el).toBeInTheDocument();
    });

    expect(instances).toHaveLength(1);
    expect(instances[0]?.options.url).toBe('https://sandbox.approvely.net');
    expect(instances[0]?.options.apikey).toBe('pub_test_123');

    const result = await act(async () => ref.current!.submit('25.00'));
    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.token).toBe('tok_test_123');
      expect(result.paay?.status).toBe('Y');
      expect(isTokenizerTokenExpired(result.expiresAt)).toBe(false);
    }
    expect(onSubmission).toHaveBeenCalledWith(result);
  });

  it('warns when 3DS is enabled and submit() is called without an amount string', async () => {
    installMockTokenizer();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<TokenizerHandle>();

    const { container } = render(
      <TokenizerForm
        ref={ref}
        apikey="pub_test_123"
        settings={{ paay: { sandbox: true } }}
      />,
    );

    await act(async () => {
      flushTokenizerScriptLoad();
    });

    await waitFor(() => {
      expect(
        container.querySelector('[data-approvely-ready="true"]'),
      ).toBeInTheDocument();
    });

    await act(async () => {
      await ref.current!.submit();
    });

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Non-Payment Authentication'),
    );
    warnSpy.mockRestore();
  });

  it('exposes imperative helpers setError, setExpDate, and isSurchargeable', async () => {
    const instances = installMockTokenizer();
    const ref = createRef<TokenizerHandle>();

    const { container } = render(
      <TokenizerForm ref={ref} apikey="pub_test_123" />,
    );

    await act(async () => {
      flushTokenizerScriptLoad();
    });

    await waitFor(() => {
      expect(
        container.querySelector('[data-approvely-ready="true"]'),
      ).toBeInTheDocument();
    });

    ref.current!.setError('cvv');
    ref.current!.setExpDate('12/30');
    const surchargeable = ref.current!.isSurchargeable('IL', '411111');

    expect(instances[0]?.setError).toHaveBeenCalledWith('cvv');
    expect(instances[0]?.setExpDate).toHaveBeenCalledWith('12/30');
    expect(surchargeable).toBe(true);
  });
});
