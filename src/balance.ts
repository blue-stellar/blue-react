import {
  Address,
  Asset,
  Horizon,
  Keypair,
  StrKey,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import type { BalanceData } from './types.js';

export interface FetchBalanceParams {
  address: string;
  /** Omit or 'XLM' for the native asset. */
  assetCode?: string;
  assetIssuer?: string;
  networkPassphrase: string;
  rpc: rpc.Server;
  horizon?: Horizon.Server;
}

/** Formats an integer amount with 7 decimals without losing precision. */
function formatStroops(amount: bigint): string {
  const whole = amount / 10_000_000n;
  const frac = (amount % 10_000_000n).toString().padStart(7, '0');
  return `${whole}.${frac}`;
}

function toStroops(amount: string): bigint {
  const [whole = '0', frac = ''] = amount.split('.');
  return BigInt(whole) * 10_000_000n + BigInt((frac + '0000000').slice(0, 7));
}

function toBalanceData(raw: bigint, symbol: string): BalanceData {
  const value = formatStroops(raw);
  const [whole, frac = ''] = value.split('.');
  const trimmed = frac.replace(/0+$/, '').padEnd(2, '0');
  return {
    formatted: `${BigInt(whole!).toLocaleString()}.${trimmed}`,
    symbol,
    value,
    raw: raw.toString(),
  };
}

async function classicBalanceFromRpc(
  server: rpc.Server,
  address: string,
  asset: Asset
): Promise<bigint> {
  const accountId = Keypair.fromPublicKey(address).xdrAccountId();
  const key = asset.isNative()
    ? xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }))
    : xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset: asset.toTrustLineXDRObject() }));

  const { entries } = await server.getLedgerEntries(key);
  const data = entries[0]?.val;
  if (data?.type === 'account') return data.account.balance;
  if (data?.type === 'trustline') return data.trustLine.balance;
  return 0n; // unfunded account or no trustline
}

/** Reads a contract's balance straight from the Stellar Asset Contract's storage. */
async function contractBalanceFromRpc(
  server: rpc.Server,
  address: string,
  asset: Asset,
  networkPassphrase: string
): Promise<bigint> {
  const key = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(asset.contractId(networkPassphrase)).toScAddress(),
      key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Balance'), Address.fromString(address).toScVal()]),
      durability: xdr.ContractDataDurability.persistent,
    })
  );

  const { entries } = await server.getLedgerEntries(key);
  const data = entries[0]?.val;
  if (data?.type !== 'contractData') return 0n;
  const value = scValToNative(data.contractData.val) as { amount?: bigint } | bigint;
  if (typeof value === 'bigint') return value;
  return value?.amount ?? 0n;
}

/**
 * Fetches a native or classic-asset balance for a G... or C... address.
 * Uses Horizon for G... accounts when configured, otherwise Soroban RPC.
 * Contract accounts (e.g. passkey smart accounts) are read from the
 * asset's Stellar Asset Contract.
 */
export async function fetchBalance(params: FetchBalanceParams): Promise<BalanceData> {
  const { address, assetIssuer, networkPassphrase } = params;
  const code = params.assetCode?.toUpperCase() || 'XLM';
  const asset = code === 'XLM' || !assetIssuer ? Asset.native() : new Asset(code, assetIssuer);
  const symbol = asset.isNative() ? 'XLM' : asset.getCode();

  if (StrKey.isValidContract(address)) {
    return toBalanceData(await contractBalanceFromRpc(params.rpc, address, asset, networkPassphrase), symbol);
  }

  if (params.horizon) {
    try {
      const account = await params.horizon.loadAccount(address);
      const line = account.balances.find((b: any) =>
        asset.isNative()
          ? b.asset_type === 'native'
          : b.asset_code === asset.getCode() && b.asset_issuer === asset.getIssuer()
      );
      return toBalanceData(line ? toStroops(line.balance) : 0n, symbol);
    } catch (err: any) {
      if (err?.status === 404 || err?.response?.status === 404) return toBalanceData(0n, symbol);
      throw err;
    }
  }

  return toBalanceData(await classicBalanceFromRpc(params.rpc, address, asset), symbol);
}
