<p align="center">
  <img src="./assets/approvely-logo.png" alt="Approvely" width="220" />
</p>

# @approvely-sdk/react

Enterprise-grade React 18+ and TypeScript SDK for **Approvely** payment integrations:

- **Tokenizer** (`<TokenizerForm />`, `useTokenizer`) — PCI SAQ-A hosted iframe tokenization
- **3DS Tokenizer** (`settings.paay`) — Built-in 3D Secure authentication inside the Tokenizer iframe
- **3D Secure (PAAY Pass-Through)** (`<ThreeDSForm />`, `useThreeDS`) — Custom checkout form 3DS authentication

## Features

- **Zero runtime dependencies** & tree-shakeable subpath exports (`@approvely-sdk/react`, `@approvely-sdk/react/tokenizer`, `@approvely-sdk/react/threeds`)
- **SSR & Next.js App Router safe** (`typeof window !== 'undefined'` guards + idempotent script loading)
- **React 18 & 19 StrictMode safe** (automatic iframe/container cleanup and deduplicated script injection)
- **Enterprise CSP & SRI ready** (`cspNonce`, `scriptIntegrity`, `scriptTimeoutMs`)
- **Client-side security guardrails** (blocks accidental use of secret `api_` keys in browser code; tracks 2-minute token expiration via `expiresAt` and `isTokenizerTokenExpired`)
- **Strict TypeScript** with discriminated union responses and full JSDoc

## Installation

```bash
npm install @approvely-sdk/react
```

## Quick Start

### 1. Wrap your app (or checkout) in `ApprovelyProvider`

```tsx
import { ApprovelyProvider } from "@approvely-sdk/react";

export function App({ children }: { children: React.ReactNode }) {
  return (
    <ApprovelyProvider
      url="https://sandbox.approvely.net"
      publicKey="pub_XXXXXXXXXXXXXX"
      paayApiKey="YOUR_PAAY_API_KEY"
      sandbox
    >
      {children}
    </ApprovelyProvider>
  );
}
```

### 2. Tokenizer & 3DS Tokenizer

```tsx
import { useRef } from "react";
import {
  TokenizerForm,
  isTokenizerTokenExpired,
  type TokenizerHandle,
} from "@approvely-sdk/react/tokenizer";

export function Checkout() {
  const tokenizerRef = useRef<TokenizerHandle>(null);

  async function handlePay() {
    const res = await tokenizerRef.current?.submit("25.00");
    if (!res) return;

    if (res.status === "success") {
      if (isTokenizerTokenExpired(res.expiresAt)) {
        // Token expired (> 2 minutes old)
        return;
      }
      // Send res.token (and res.paay if 3DS enabled) to your backend
      await fetch("/api/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: res.token, paay: res.paay }),
      });
    } else if (res.status === "validation") {
      console.warn("Invalid fields:", res.invalid);
    } else {
      console.error("Tokenizer error:", res.msg);
    }
  }

  return (
    <div>
      <TokenizerForm
        ref={tokenizerRef}
        amount={2500}
        settings={{
          paay: {
            sandbox: true,
            rejectChallenges: ["N", "R"],
          },
          payment: {
            calculateFees: true,
          },
        }}
        onValidCard={(card) => {
          console.log("Service fee:", card.ServiceFee, card.Disclosure);
        }}
        fallback={<p>Loading secure payment form...</p>}
      />
      <button type="button" onClick={handlePay}>
        Pay $25.00
      </button>
    </div>
  );
}
```

### 3. Standalone 3D Secure (PAAY Pass-Through)

```tsx
import { useRef } from "react";
import {
  ThreeDSForm,
  isLiabilityShifted,
  threeDSFieldProps,
  toGatewayThreeDSecure,
  type ThreeDSHandle,
} from "@approvely-sdk/react/threeds";

export function CustomThreeDSCheckout() {
  const threeDSRef = useRef<ThreeDSHandle>(null);

  async function handlePay() {
    const auth = await threeDSRef.current?.verify();
    if (!auth) return;

    if (isLiabilityShifted(auth.status)) {
      const threeDSecure = toGatewayThreeDSecure(auth);
      // Submit card + threeDSecure ({ cavv, eci, xid }) to your backend
      console.log("Ready for /api/transaction:", threeDSecure);
    }
  }

  return (
    <ThreeDSForm
      ref={threeDSRef}
      amount="25.00"
      options={{ autoSubmit: false }}
    >
      <input
        type="text"
        placeholder="Card number"
        {...threeDSFieldProps("pan")}
      />
      <input type="text" placeholder="MM" {...threeDSFieldProps("month")} />
      <input type="text" placeholder="YY" {...threeDSFieldProps("year")} />
      <button type="button" onClick={handlePay}>
        Verify & Pay $25.00
      </button>
    </ThreeDSForm>
  );
}
```

## License

MIT © [engineerrain](https://www.ojolowo.com)
