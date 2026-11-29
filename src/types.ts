import type { ReactNode } from 'react';
import type {
  BlueClient,
  BlueClientConfig,
  BlueConnector,
  AccountState,
  StellarNetwork,
} from '@blue-stellar/core';

export interface BlueProviderProps {
  children: ReactNode;
  client?: BlueClient;
  config?: BlueClientConfig;
  autoConnect?: boolean;
}

export interface BlueContextValue {
  client: BlueClient;
  account?: AccountState;
  activeConnector?: BlueConnector;
  connectors: BlueConnector[];
  connect: (connectorId?: string) => Promise<AccountState>;
  disconnect: () => Promise<void>;
  network: StellarNetwork;
  networkPassphrase: string;
  rpcUrl: string;
  horizonUrl?: string;
  sponsorUrl?: string;
}

export interface UseBalanceParams {
  address?: string;
  assetCode?: string;
  assetIssuer?: string;
  watch?: boolean;
  refetchInterval?: number;
}

export interface BalanceData {
  formatted: string;
  symbol: string;
  value: string;
  raw: string;
}
