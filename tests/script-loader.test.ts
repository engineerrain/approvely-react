import { describe, expect, it, vi } from 'vitest';
import { ApprovelyError } from '../src/core/errors';
import { loadExternalScript } from '../src/core/script-loader';

describe('loadExternalScript', () => {
  it('deduplicates concurrent loads for the same src', async () => {
    const src = 'https://sandbox.approvely.net/tokenizer/tokenizer.js';
    const p1 = loadExternalScript(src, { nonce: 'abc-123' });
    const p2 = loadExternalScript(src, { nonce: 'abc-123' });

    const scripts = document.querySelectorAll<HTMLScriptElement>(
      `script[src="${src}"]`,
    );
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.nonce).toBe('abc-123');

    scripts[0]?.dispatchEvent(new Event('load'));
    await expect(Promise.all([p1, p2])).resolves.toEqual([
      undefined,
      undefined,
    ]);
  });

  it('applies SRI integrity and crossOrigin attributes', async () => {
    const src = 'https://cdn.3dsintegrator.com/threeds.min.latest.js';
    const p = loadExternalScript(src, {
      integrity: 'sha384-test',
      crossOrigin: 'anonymous',
    });

    const script = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`,
    );
    expect(script?.integrity).toBe('sha384-test');
    expect(script?.crossOrigin).toBe('anonymous');

    script?.dispatchEvent(new Event('load'));
    await expect(p).resolves.toBeUndefined();
  });

  it('evicts failed loads so retries can succeed', async () => {
    const src = 'https://sandbox.approvely.net/tokenizer/retry.js';
    const p1 = loadExternalScript(src);

    const script1 = document.querySelector(`script[src="${src}"]`);
    script1?.dispatchEvent(new Event('error'));

    await expect(p1).rejects.toMatchObject({
      name: 'ApprovelyError',
      code: 'SCRIPT_LOAD_ERROR',
    });

    const p2 = loadExternalScript(src);
    const script2 = document.querySelector(`script[src="${src}"]`);
    script2?.dispatchEvent(new Event('load'));
    await expect(p2).resolves.toBeUndefined();
  });

  it('rejects with SCRIPT_TIMEOUT when script never loads', async () => {
    vi.useFakeTimers();
    const src = 'https://sandbox.approvely.net/tokenizer/slow.js';
    const p = loadExternalScript(src, { timeoutMs: 100 });

    vi.advanceTimersByTime(150);

    await expect(p).rejects.toBeInstanceOf(ApprovelyError);
    await expect(p).rejects.toMatchObject({ code: 'SCRIPT_TIMEOUT' });
    vi.useRealTimers();
  });
});
