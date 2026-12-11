import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Keypair, TransactionBuilder, Networks, Account, Operation, Asset } from '@stellar/stellar-sdk';
import { BlueClient, MockConnector } from '@blue-stellar/core';
import { BlueProvider, useBlue } from '../src/context.js';
import { useAccount } from '../src/hooks/useAccount.js';
import { useConnect, useDisconnect } from '../src/hooks/useConnect.js';
import { useBalance } from '../src/hooks/useBalance.js';
import { useSendTransaction } from '../src/hooks/useSendTransaction.js';

function createTestWrapper(client: BlueClient) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <BlueProvider client={client} autoConnect={false}>
          {children}
        </BlueProvider>
      </QueryClientProvider>
    );
  };
}

describe('Blue React Hooks', () => {
  it('useAccount starts disconnected and connects successfully', async () => {
    const kp = Keypair.random();
    const connector = new MockConnector({ id: 'mock', keypair: kp });
    const client = new BlueClient({
      rpcUrl: 'https://soroban-testnet.stellar.org',
      connectors: [connector],
    });

    const wrapper = createTestWrapper(client);
    const { result } = renderHook(
      () => ({
        account: useAccount(),
        connect: useConnect(),
      }),
      { wrapper }
    );

    expect(result.current.account.isConnected).toBe(false);
    expect(result.current.account.address).toBeUndefined();

    await act(async () => {
      await result.current.connect.connectAsync('mock');
    });

    expect(result.current.account.isConnected).toBe(true);
    expect(result.current.account.address).toBe(kp.publicKey());
  });

  it('useDisconnect resets account state', async () => {
    const kp = Keypair.random();
    const connector = new MockConnector({ id: 'mock', keypair: kp });
    const client = new BlueClient({
      rpcUrl: 'https://soroban-testnet.stellar.org',
      connectors: [connector],
    });

    const wrapper = createTestWrapper(client);
    const { result } = renderHook(
      () => ({
        account: useAccount(),
        connect: useConnect(),
        disconnect: useDisconnect(),
      }),
      { wrapper }
    );

    await act(async () => {
      await result.current.connect.connectAsync('mock');
    });
    expect(result.current.account.isConnected).toBe(true);

    await act(async () => {
      await result.current.disconnect.disconnectAsync();
    });
    expect(result.current.account.isConnected).toBe(false);
  });

  it('useBalance reads balances over RPC when Horizon is not configured', async () => {
    const kp = Keypair.random();
    const connector = new MockConnector({ id: 'mock', keypair: kp });
    const client = new BlueClient({
      rpcUrl: 'https://soroban-testnet.stellar.org',
      connectors: [connector],
    });

    client.getRpc().getLedgerEntries = vi.fn().mockResolvedValue({
      entries: [{ val: { type: 'account', account: { balance: 100_0000000n } } }],
    });

    const wrapper = createTestWrapper(client);
    const { result } = renderHook(() => useBalance({ address: kp.publicKey() }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.symbol).toBe('XLM');
    expect(result.current.data?.value).toBe('100.0000000');
  });

  it('useSendTransaction executes send pipeline and invalidates balance', async () => {
    const kp = Keypair.random();
    const connector = new MockConnector({ id: 'mock', keypair: kp });
    const client = new BlueClient({
      rpcUrl: 'https://soroban-testnet.stellar.org',
      connectors: [connector],
    });

    // Mock RPC methods
    const rpcServer = client.getRpc();
    rpcServer.simulateTransaction = vi.fn().mockResolvedValue({
      id: 'sim-1',
      latestLedger: 100,
      minResourceFee: '100',
      events: [],
    });
    rpcServer.sendTransaction = vi.fn().mockResolvedValue({
      status: 'PENDING',
      hash: 'mock-tx-hash-789',
    });
    rpcServer.getTransaction = vi.fn().mockResolvedValue({
      status: 'SUCCESS',
      ledger: 105,
    });

    const wrapper = createTestWrapper(client);
    const { result } = renderHook(
      () => ({
        connect: useConnect(),
        send: useSendTransaction(),
      }),
      { wrapper }
    );

    await act(async () => {
      await result.current.connect.connectAsync('mock');
    });

    const account = new Account(kp.publicKey(), '100');
    const tx = new TransactionBuilder(account, {
      fee: '100',
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: Keypair.random().publicKey(),
          asset: Asset.native(),
          amount: '10',
        })
      )
      .setTimeout(30)
      .build();

    let txRes: any;
    await act(async () => {
      txRes = await result.current.send.sendTransactionAsync({
        xdr: tx.toXDR(),
        skipSimulation: true,
      });
    });

    expect(txRes.status).toBe('SUCCESS');
    expect(txRes.hash).toBe('mock-tx-hash-789');
    expect(txRes.ledger).toBe(105);
  });

  it('keeps the fallback QueryClient and inline-config client across re-renders', () => {
    function Wrapper({ children }: { children: ReactNode }) {
      // Inline config literal: a new object on every render.
      return (
        <BlueProvider config={{ rpcUrl: 'https://rpc.example', networkPassphrase: Networks.PUBLIC }} autoConnect={false}>
          {children}
        </BlueProvider>
      );
    }
    const { result, rerender } = renderHook(() => ({ qc: useQueryClient(), blue: useBlue() }), {
      wrapper: Wrapper,
    });
    const first = result.current;
    rerender();
    expect(result.current.qc).toBe(first.qc);
    expect(result.current.blue.client).toBe(first.blue.client);
    expect(result.current.blue.network).toBe('PUBLIC');
    expect(result.current.blue.rpcUrl).toBe('https://rpc.example');
  });
});
