import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactElement,
} from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from '@tanstack/react-query';
import { BlueClient, type AccountState } from '@blue-stellar/core';
import type { BlueProviderProps, BlueContextValue } from './types.js';

const STORAGE_LAST_CONNECTOR = 'blue_last_connector';

export const BlueContext = createContext<BlueContextValue | null>(null);

function InnerProvider({
  children,
  client: externalClient,
  config,
  autoConnect = true,
}: BlueProviderProps): ReactElement {
  const client = useMemo(() => {
    if (externalClient) return externalClient;
    if (config) return new BlueClient(config);
    return new BlueClient({ rpcUrl: 'https://soroban-testnet.stellar.org' });
  }, [externalClient, config]);

  const [account, setAccount] = useState<AccountState | undefined>(() => client.getAccount());
  const [connectors, setConnectors] = useState(() => client.getConnectors());

  const activeConnector = useMemo(() => {
    return client.getActiveConnector();
  }, [client, account]);

  const connect = useCallback(
    async (connectorId?: string) => {
      const state = await client.connect(connectorId);
      setAccount({ ...state });
      setConnectors([...client.getConnectors()]);

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_LAST_CONNECTOR, state.connectorId);
        } catch {
          // Ignore
        }
      }
      return state;
    },
    [client]
  );

  const disconnect = useCallback(async () => {
    await client.disconnect();
    setAccount(undefined);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_LAST_CONNECTOR);
      } catch {
        // Ignore
      }
    }
  }, [client]);

  // Handle auto-connect on mount (SSR safe)
  useEffect(() => {
    setConnectors([...client.getConnectors()]);

    if (!autoConnect || typeof window === 'undefined') return;

    try {
      const lastConnectorId = localStorage.getItem(STORAGE_LAST_CONNECTOR);
      if (lastConnectorId && client.getConnector(lastConnectorId)) {
        connect(lastConnectorId).catch((err) => {
          console.debug('Blue auto-connect silently bypassed:', err);
        });
      }
    } catch {
      // Ignore
    }
  }, [client, autoConnect, connect]);

  const value = useMemo<BlueContextValue>(() => {
    return {
      client,
      account,
      activeConnector,
      connectors,
      connect,
      disconnect,
      network: 'TESTNET',
      networkPassphrase: client.getNetworkPassphrase(),
      rpcUrl: (client.getRpc() as any)?.serverURL || 'https://soroban-testnet.stellar.org',
      horizonUrl: (client.getHorizon() as any)?.serverURL?.toString(),
    };
  }, [client, account, activeConnector, connectors, connect, disconnect]);

  return <BlueContext.Provider value={value}>{children}</BlueContext.Provider>;
}

export function BlueProvider(props: BlueProviderProps): ReactElement {
  let hasQueryClient = false;
  try {
    const qc = useQueryClient();
    if (qc) hasQueryClient = true;
  } catch {
    hasQueryClient = false;
  }

  if (hasQueryClient) {
    return <InnerProvider {...props} />;
  }

  // Provide fallback query client
  const fallbackQueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5000,
        refetchOnWindowFocus: false,
      },
    },
  });

  return (
    <QueryClientProvider client={fallbackQueryClient}>
      <InnerProvider {...props} />
    </QueryClientProvider>
  );
}

export function useBlue(): BlueContextValue {
  const context = useContext(BlueContext);
  if (!context) {
    throw new Error('useBlue must be used within a <BlueProvider />');
  }
  return context;
}
