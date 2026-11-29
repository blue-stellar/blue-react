import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBlue } from '../context.js';
import type { SendTransactionParams, SendTransactionResult } from '@blue-stellar/core';

export interface UseSendTransactionResult {
  sendTransaction: (params: SendTransactionParams) => void;
  sendTransactionAsync: (params: SendTransactionParams) => Promise<SendTransactionResult>;
  data?: SendTransactionResult;
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
  error: Error | null;
  reset: () => void;
}

export function useSendTransaction(): UseSendTransactionResult {
  const { client } = useBlue();
  const queryClient = useQueryClient();

  const mutation = useMutation<SendTransactionResult, Error, SendTransactionParams>({
    mutationFn: async (params) => {
      return client.sendTransaction(params);
    },
    onSuccess: () => {
      // Invalidate balance queries on transaction success for instant reactivity
      queryClient.invalidateQueries({
        queryKey: ['blue', 'balance'],
      });
    },
  });

  return {
    sendTransaction: (params) => mutation.mutate(params),
    sendTransactionAsync: (params) => mutation.mutateAsync(params),
    data: mutation.data,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    error: mutation.error,
    reset: mutation.reset,
  };
}
