import { useMutation } from '@tanstack/react-query';
import { useBlue } from '../context.js';
import type { AccountState, BlueConnector } from '@blue-stellar/core';

export interface UseConnectResult {
  connect: (connectorId?: string) => void;
  connectAsync: (connectorId?: string) => Promise<AccountState>;
  connectors: BlueConnector[];
  activeConnector?: BlueConnector;
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
  error: Error | null;
  reset: () => void;
}

export function useConnect(): UseConnectResult {
  const { connect: contextConnect, connectors, activeConnector } = useBlue();

  const mutation = useMutation<AccountState, Error, string | undefined>({
    mutationFn: (connectorId) => contextConnect(connectorId),
  });

  return {
    connect: (connectorId) => mutation.mutate(connectorId),
    connectAsync: (connectorId) => mutation.mutateAsync(connectorId),
    connectors,
    activeConnector,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    error: mutation.error,
    reset: mutation.reset,
  };
}

export interface UseDisconnectResult {
  disconnect: () => void;
  disconnectAsync: () => Promise<void>;
  isPending: boolean;
}

export function useDisconnect(): UseDisconnectResult {
  const { disconnect: contextDisconnect } = useBlue();

  const mutation = useMutation<void, Error, void>({
    mutationFn: () => contextDisconnect(),
  });

  return {
    disconnect: () => mutation.mutate(),
    disconnectAsync: () => mutation.mutateAsync(),
    isPending: mutation.isPending,
  };
}
