import { useQuery } from '@tanstack/react-query';
import { useBlue } from '../context.js';
import { useAccount } from './useAccount.js';
import type { UseBalanceParams, BalanceData } from '../types.js';

export function useBalance(params: UseBalanceParams = {}) {
  const { client, rpcUrl } = useBlue();
  const { address: connectedAddress } = useAccount();

  const targetAddress = params.address || connectedAddress;
  const assetCode = params.assetCode?.toUpperCase() || 'XLM';
  const isNative = assetCode === 'XLM' || !params.assetIssuer;

  return useQuery<BalanceData, Error>({
    queryKey: [
      'blue',
      'balance',
      targetAddress,
      assetCode,
      params.assetIssuer,
      rpcUrl,
    ],
    enabled: !!targetAddress,
    refetchInterval: params.watch ? params.refetchInterval || 4000 : false,
    queryFn: async (): Promise<BalanceData> => {
      if (!targetAddress) {
        throw new Error('No address provided for balance query.');
      }

      const horizon = client.getHorizon();
      if (horizon) {
        try {
          const account = await horizon.loadAccount(targetAddress);
          if (isNative) {
            const native = account.balances.find((b) => b.asset_type === 'native');
            const bal = native ? native.balance : '0.0000000';
            return {
              formatted: parseFloat(bal).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 7,
              }),
              symbol: 'XLM',
              value: bal,
              raw: (parseFloat(bal) * 1e7).toFixed(0),
            };
          } else {
            const token = account.balances.find(
              (b: any) => b.asset_code === assetCode && b.asset_issuer === params.assetIssuer
            );
            const bal = (token as any)?.balance || '0.0000000';
            return {
              formatted: parseFloat(bal).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 7,
              }),
              symbol: assetCode,
              value: bal,
              raw: (parseFloat(bal) * 1e7).toFixed(0),
            };
          }
        } catch (err: any) {
          if (err?.status === 404 || err?.response?.status === 404) {
            return {
              formatted: '0.00',
              symbol: assetCode,
              value: '0',
              raw: '0',
            };
          }
          throw err;
        }
      }

      // Fallback via RPC
      return {
        formatted: '0.00',
        symbol: assetCode,
        value: '0',
        raw: '0',
      };
    },
  });
}
