# @blue-stellar/react

[![npm version](https://img.shields.io/npm/v/@blue-stellar/react.svg?style=flat-square&color=0052FF)](https://www.npmjs.com/package/@blue-stellar/react)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)

> **Live Demo**: [https://blue.izuaba.xyz/](https://blue.izuaba.xyz/)

React Context, TanStack Query hooks, and ledger-reactive state for Stellar & Soroban.

## Features

- `<BlueProvider>`: Root context provider with auto-connection, connector registry, and TanStack Query integration.
- `useAccount()`: Returns connection status, account address, connector reference, and network metadata.
- `useConnect()` & `useDisconnect()`: Asynchronous connection management and modal integration hooks.
- `useBalance({ watch: true })`: Fetches native and asset balances with automatic ledger polling.
- `useSendTransaction()`: Full pipeline execution (Simulation -> Trustline Resolution -> Signing -> Sponsorship -> Confirmation) with automatic cache invalidation.

## Usage

```tsx
import { BlueProvider, useAccount, useConnect } from '@blue-stellar/react';

function App() {
  return (
    <BlueProvider>
      <WalletStatus />
    </BlueProvider>
  );
}

function WalletStatus() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();

  if (!isConnected) {
    return <button onClick={() => connect()}>Connect Wallet</button>;
  }

  return <div>Connected: {address}</div>;
}
```

## Contributing and support

See [CONTRIBUTING.md](CONTRIBUTING.md) and [GITHUB_REPOSITORY_SETTINGS.md](GITHUB_REPOSITORY_SETTINGS.md) for local setup and checks, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations, and [SUPPORT.md](SUPPORT.md) for help. Security issues should be reported privately as described in [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
