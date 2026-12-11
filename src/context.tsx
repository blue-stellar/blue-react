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
import { Networks } from '@stellar/stellar-sdk';
import { BlueClient, type AccountState, type StellarNetwork } from '@blue-stellar/core';
import type { BlueProviderProps, BlueContextValue } from './types.js';

const STORAGE_LAST_CONNECTOR = 'blue_last_connector';
const DEFAULT_RPC_URL = 'https://soroban-testnet.stellar.org';

const PASSPHRASE_TO_NETWORK: Record<string, StellarNetwork> = {
  [Networks.PUBLIC]: 'PUBLIC',
  [Networks.TESTNET]: 'TESTNET',
  [Networks.FUTURENET]: 'FUTURENET',
  [Networks.STANDALONE]: 'STANDALONE',
};

function networkName(client: BlueClient, configured?: StellarNetwork): StellarNetwork {
  return configured ?? PASSPHRASE_TO_NETWORK[client.getNetworkPassphrase()] ?? 'CUSTOM';
}

export const BlueContext = createContext<BlueContextValue | null>(null);

function InnerProvider({
  children,
  client: externalClient,
  config,
  autoConnect = true,
}: BlueProviderProps): ReactElement {
  // `config` is read once: an inline object literal would otherwise build a new
  // client (and drop the connection) on every render. Pass `client` to swap it.
  const [ownClient] = useState(() =>
    externalClient ? undefined : new BlueClient(config ?? { rpcUrl: DEFAULT_RPC_URL })
  );
  const client = externalClient ?? ownClient!;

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
      network: networkName(client, config?.network),
      networkPassphrase: client.getNetworkPassphrase(),
      rpcUrl: config?.rpcUrl ?? ((client.getRpc() as any)?.serverURL?.toString() || DEFAULT_RPC_URL),
      horizonUrl: (client.getHorizon() as any)?.serverURL?.toString(),
      sponsorUrl: config?.sponsorUrl,
    };
  }, [client, config?.network, config?.rpcUrl, config?.sponsorUrl, account, activeConnector, connectors, connect, disconnect]);

  return <BlueContext.Provider value={value}>{children}</BlueContext.Provider>;
}

function useOptionalQueryClient(): QueryClient | undefined {
  try {
    return useQueryClient();
  } catch {
    return undefined;
  }
}

export function BlueProvider(props: BlueProviderProps): ReactElement {
  const existingQueryClient = useOptionalQueryClient();

  // Created once and kept across renders; a new client per render wiped the cache.
  const [fallbackQueryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  if (existingQueryClient) {
    return <InnerProvider {...props} />;
  }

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
