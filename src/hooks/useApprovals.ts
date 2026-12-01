import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
    }: {
      approvalId: string;
      body: ResolveApprovalBody;
    }) => approvalApi.resolve(approvalId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.pending });
    },
  });
}
