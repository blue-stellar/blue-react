# @blue-stellar/react

[![CI](https://github.com/blue-stellar/blue-react/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/blue-stellar/blue-react/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@blue-stellar/react.svg?style=flat-square&color=0052FF)](https://www.npmjs.com/package/@blue-stellar/react)
[![Stellar & Soroban](https://img.shields.io/badge/Stellar-React%20Hooks-0052FF?style=flat-square)](https://stellar.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Open Issues](https://img.shields.io/github/issues/blue-stellar/blue-react?style=flat-square)](https://github.com/blue-stellar/blue-react/issues)

React Context, TanStack Query hooks, and ledger-reactive state for **Stellar** and **Soroban** — seamlessly supporting classic `G...` wallets and Soroban `C...` passkey smart accounts.

| Resource | Link |
| --- | --- |
| Live Showcase & Docs | [https://blue.izuaba.xyz/](https://blue.izuaba.xyz/) |
| npm Package | [`@blue-stellar/react`](https://www.npmjs.com/package/@blue-stellar/react) |
| Production Adoption | [QreeGames/snowmotion](https://github.com/QreeGames/snowmotion) ([`BlueStellarProvider.tsx`](https://github.com/QreeGames/snowmotion/blob/master/frontend/src/providers/BlueStellarProvider.tsx)) |
| Core Architecture | [blue-core Architecture](https://github.com/blue-stellar/blue-core/blob/dev/docs/ARCHITECTURE.md) |
| Changelog | [CHANGELOG.md](CHANGELOG.md) |
| Contributing & Security | [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) |

---

## Stellar & Soroban Features

- **`<BlueProvider>`**: Root context provider with optional `autoConnect`, connector registry, account-change subscriptions, and TanStack Query integration.
- **`useAccount()`**: Returns `address`, `accountType` (`classic` or `smart-passkey`), `isConnected`, active `connector`, and `networkPassphrase`.
- **`useConnect()` & `useDisconnect()`**: Asynchronous wallet & passkey connection lifecycle with automatic session persistence.
- **`useBalance({ assetCode, assetIssuer, watch })`**: Queries exact string balances for native XLM and issued assets across **both** classic `G...` Horizon/RPC accounts and Soroban `C...` smart accounts via Stellar Asset Contracts (SAC), with optional ledger polling.
- **`useSendTransaction()`**: Executes the full Stellar pipeline (Simulate -> Trustline Pre-Flight -> Sign -> CAP-0015 Fee-Bump -> Confirm) and automatically invalidates balance queries on confirmation.

---

## Reactive Data Flow

```mermaid
flowchart LR
    Comp["React Component"] --> Hooks["useAccount / useBalance / useSendTransaction"]
    Hooks --> TQ["TanStack Query Cache"]
    Hooks --> Client["@blue-stellar/core BlueClient"]
    Client -->|"Horizon / Soroban RPC & SAC"| Stellar["Stellar Ledger"]
    Client -->|"On tx confirmed"| TQ
```

---

## Installation

```bash
pnpm add @blue-stellar/react @blue-stellar/core @stellar/stellar-sdk @tanstack/react-query
```

## Quick Start

```tsx
'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BlueClient, StellarWalletsKitAdapter } from '@blue-stellar/core';
import { BlueProvider, useAccount, useBalance, useConnect, useSendTransaction } from '@blue-stellar/react';
import { Networks } from '@stellar/stellar-sdk';

export function App() {
  const [queryClient] = useState(() => new QueryClient());
  const [client] = useState(
    () =>
      new BlueClient({
        rpcUrl: 'https://soroban-testnet.stellar.org',
        networkPassphrase: Networks.TESTNET,
        sponsorUrl: '/api/sponsor',
        connectors: [new StellarWalletsKitAdapter({ id: 'stellar-kit', name: 'Stellar Wallets' })],
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BlueProvider client={client} autoConnect>
        <WalletStatus />
      </BlueProvider>
    </QueryClientProvider>
  );
}

function WalletStatus() {
  const { address, accountType, isConnected } = useAccount();
  const { connect } = useConnect();
  const { data: xlm } = useBalance({ assetCode: 'XLM', watch: true });

  if (!isConnected) {
    return <button onClick={() => connect()}>Connect Stellar Wallet</button>;
  }

  return (
    <div>
      {address} ({accountType}) — {xlm?.formatted ?? '0.00'} XLM
    </div>
  );
}
```

---

## Used in Production

- **[SnowMotion](https://github.com/QreeGames/snowmotion)** ([Live on Stellar Testnet](https://snowmotion.vercel.app)) — Uses `BlueProvider` and `useAccount` in [`BlueStellarProvider.tsx`](https://github.com/QreeGames/snowmotion/blob/master/frontend/src/providers/BlueStellarProvider.tsx) to keep gameplay state synchronized across WebAuthn Passkey Smart Accounts and classic Stellar wallets.

---

## Project Blue Ecosystem

| Repository | npm Package | Role |
| --- | --- | --- |
| [`blue-core`](https://github.com/blue-stellar/blue-core) | `@blue-stellar/core` | Client, connectors, CAP-0015 fee bumps, trustlines, SEP-41 simulation |
| [`blue-passkey`](https://github.com/blue-stellar/blue-passkey) | `@blue-stellar/passkey` | WebAuthn secp256r1 connector + Rust Soroban smart-account contract |
| [`blue-react`](https://github.com/blue-stellar/blue-react) | `@blue-stellar/react` | React context & TanStack Query ledger-reactive hooks |
| [`blue-ui`](https://github.com/blue-stellar/blue-ui) | `@blue-stellar/ui` | Accessible, themeable Connect, Account & TxPreview modals |
| [`blue-examples`](https://github.com/blue-stellar/blue-examples) | Showcase App | Live demo, interactive button studio, docs & hardened relayer routes |

---

## Development & Verification

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

## Contributing & Support

All pull requests target the **`dev`** branch. Browse open issues in [GitHub Issues](https://github.com/blue-stellar/blue-react/issues), read [CONTRIBUTING.md](CONTRIBUTING.md) and [GITHUB_REPOSITORY_SETTINGS.md](GITHUB_REPOSITORY_SETTINGS.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SUPPORT.md](SUPPORT.md). Report vulnerabilities privately via [SECURITY.md](SECURITY.md).

## License

Open-source under the [MIT License](LICENSE).
