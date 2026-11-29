import { useBlue } from '../context.js';
import type { AccountState, BlueConnector } from '@blue-stellar/core';

export interface UseAccountResult {
  address?: string;
  accountType?: AccountState['accountType'];
  isConnected: boolean;
  connector?: BlueConnector;
  network: string;
  networkPassphrase: string;
}

export function useAccount(): UseAccountResult {
  const { account, activeConnector, network, networkPassphrase } = useBlue();

  return {
    address: account?.address,
    accountType: account?.accountType,
    isConnected: !!account?.isConnected,
    connector: activeConnector,
    network,
    networkPassphrase,
  };
}
