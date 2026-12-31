# Changelog

All notable changes to `@approvely-sdk/react` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-31

### Added
- **Core & Provider**: `ApprovelyProvider`, `useApprovelyConfig`, `ApprovelyError`, SSR-safe idempotent external script loader (`cspNonce`, `scriptIntegrity`, timeout & retry), and client-side `pub_*` API key validation.
- **Tokenizer & 3DS Tokenizer**: `TokenizerForm`, `useTokenizer`, Promise-based `submit()`, 2-minute token expiration tracking (`expiresAt`, `isTokenizerTokenExpired`), fee/surcharge callbacks (`onValidCard`), and built-in 3DS (`settings.paay`).
- **3D Secure (PAAY Pass-Through)**: `ThreeDSForm`, `useThreeDS`, `threeDSFieldProps`, `isLiabilityShifted`, `toGatewayThreeDSecure`, and `generateThreeDSTransactionId`.
- **Packaging**: Dual ESM/CJS builds with bundled `.d.ts`/`.d.cts` declarations and subpath exports (`@approvely-sdk/react`, `@approvely-sdk/react/tokenizer`, `@approvely-sdk/react/threeds`).
