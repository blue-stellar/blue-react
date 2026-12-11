// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { Asset, Keypair, Networks, nativeToScVal, rpc, xdr } from '@stellar/stellar-sdk';
import { fetchBalance } from '../src/balance.js';

function server(val: unknown) {
  const getLedgerEntries = vi.fn().mockResolvedValue({ entries: val ? [{ val }] : [], latestLedger: 1 });
  return { rpc: { getLedgerEntries } as unknown as rpc.Server, getLedgerEntries };
}

const base = { networkPassphrase: Networks.TESTNET };

describe('fetchBalance', () => {
  it('reads native balances of G accounts from the account entry', async () => {
    const s = server({ type: 'account', account: { balance: 123_4567891n } });
    const res = await fetchBalance({ ...base, rpc: s.rpc, address: Keypair.random().publicKey() });
    expect(res).toEqual({ formatted: '123.4567891', symbol: 'XLM', value: '123.4567891', raw: '1234567891' });
  });

  it('reads classic asset balances from the trustline entry', async () => {
    const s = server({ type: 'trustline', trustLine: { balance: 25_0000000n } });
    const res = await fetchBalance({
      ...base,
      rpc: s.rpc,
      address: Keypair.random().publicKey(),
      assetCode: 'USDC',
      assetIssuer: Keypair.random().publicKey(),
    });
    expect(res).toMatchObject({ symbol: 'USDC', value: '25.0000000', formatted: '25.00' });
    const key: xdr.LedgerKey = s.getLedgerEntries.mock.calls[0]![0];
    expect(key.type).toBe('trustline');
  });

  it('reads contract (passkey) balances from the Stellar Asset Contract', async () => {
    const s = server({
      type: 'contractData',
      contractData: {
        val: nativeToScVal({ amount: 7_5000000n, authorized: true, clawback: false }, {
          type: { amount: ['symbol', 'i128'], authorized: ['symbol'], clawback: ['symbol'] },
        }),
      },
    });
    const contract = Asset.native().contractId(Networks.TESTNET);
    const res = await fetchBalance({ ...base, rpc: s.rpc, address: contract });
    expect(res.value).toBe('7.5000000');

    const key = s.getLedgerEntries.mock.calls[0]![0] as xdr.LedgerKeyContractDataVariant;
    expect(key.type).toBe('contractData');
  });

  it('returns zero for unfunded accounts and missing trustlines', async () => {
    const s = server(undefined);
    const res = await fetchBalance({ ...base, rpc: s.rpc, address: Keypair.random().publicKey() });
    expect(res.raw).toBe('0');
  });

  it('surfaces RPC errors', async () => {
    const getLedgerEntries = vi.fn().mockRejectedValue(new Error('503'));
    await expect(
      fetchBalance({ ...base, rpc: { getLedgerEntries } as any, address: Keypair.random().publicKey() })
    ).rejects.toThrow('503');
  });
});
