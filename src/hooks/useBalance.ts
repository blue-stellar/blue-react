import { useQuery } from '@tanstack/react-query';
import { useBlue } from '../context.js';
import { useAccount } from './useAccount.js';
import { fetchBalance } from '../balance.js';
import type { UseBalanceParams, BalanceData } from '../types.js';

export function useBalance(params: UseBalanceParams = {}) {
  const { client, rpcUrl, networkPassphrase } = useBlue();
  const { address: connectedAddress } = useAccount();

  const targetAddress = params.address || connectedAddress;
  const assetCode = params.assetCode?.toUpperCase() || 'XLM';

  return useQuery<BalanceData, Error>({
    queryKey: ['blue', 'balance', targetAddress, assetCode, params.assetIssuer, rpcUrl],
    enabled: !!targetAddress,
    refetchInterval: params.watch ? params.refetchInterval || 4000 : false,
    queryFn: () =>
      fetchBalance({
        address: targetAddress!,
        assetCode,
        assetIssuer: params.assetIssuer,
        networkPassphrase,
        rpc: client.getRpc(),
        horizon: client.getHorizon(),
      }),
  });
}
