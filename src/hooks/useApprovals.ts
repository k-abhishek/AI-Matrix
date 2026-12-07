import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chatApi, type StreamChatCallbacks } from '../api/chat';
import { approvalApi, type ResolveApprovalBody } from '../api/run';

export const approvalKeys = {
  pending: ['approvals', 'pending'] as const,
};

export function usePendingApprovals(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  return useQuery({
    queryKey: approvalKeys.pending,
    queryFn: () => approvalApi.listPending(),
    enabled: options?.enabled ?? true,
    staleTime: 10_000,
    refetchInterval: options?.refetchInterval ?? 30_000,
  });
}

export function useResolveApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      approvalId,
      body,
      callbacks = {},
      signal,
    }: {
      approvalId: string;
      body: ResolveApprovalBody;
      callbacks?: StreamChatCallbacks;
      signal?: AbortSignal;
    }) =>
      chatApi.approve(
        {
          approvalId,
          approved: body.action !== 'REJECT',
          action: body.action,
          editedParameters: body.editedParameters ?? {},
        },
        callbacks,
        signal,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.pending });
    },
  });
}
