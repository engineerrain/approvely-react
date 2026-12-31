import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { resetScriptLoaderCache } from '../src/core/script-loader';

afterEach(() => {
  cleanup();
  resetScriptLoaderCache();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  delete window.Tokenizer;
  delete window.ThreeDS;
});
