import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { guardrailsApi } from '../api/guardrails';
import type {
  UpdateGuardrailsPolicyPayload,
  UpdateProviderConfigPayload,
  ToolApprovalStatus,
} from '../types';

export const guardrailsKeys = {
  config: ['guardrails', 'config'] as const,
  policies: (agentId?: string) => ['guardrails', 'policies', agentId ?? 'workspace'] as const,
  events: (limit?: number) => ['guardrails', 'events', limit ?? 50] as const,
  stats: ['guardrails', 'stats'] as const,
  approvals: (status?: ToolApprovalStatus) =>
    ['guardrails', 'approvals', status ?? 'ALL'] as const,
};

export function useGuardrailsConfig(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: guardrailsKeys.config,
    queryFn: () => guardrailsApi.getConfig(),
    enabled: options?.enabled ?? true,
    staleTime: 15_000,
  });
}

export function useGuardrailsPolicies(agentId?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: guardrailsKeys.policies(agentId),
    queryFn: () => guardrailsApi.listPolicies(agentId),
    enabled: options?.enabled ?? true,
    staleTime: 15_000,
  });
}

export function useUpdateGuardrailsPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateGuardrailsPolicyPayload) => guardrailsApi.updatePolicy(payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: guardrailsKeys.config });
      queryClient.invalidateQueries({
        queryKey: guardrailsKeys.policies(variables.agentId ?? undefined),
      });
    },
  });
}

export function useUpdateProviderConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      providerKey,
      payload,
    }: {
      providerKey: string;
      payload: UpdateProviderConfigPayload;
    }) => guardrailsApi.updateProvider(providerKey, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: guardrailsKeys.config });
    },
  });
}

export function useGuardrailsEvents(
  limit = 50,
  options?: { refetchInterval?: number | false; enabled?: boolean }
) {
  return useQuery({
    queryKey: guardrailsKeys.events(limit),
    queryFn: () => guardrailsApi.listEvents(limit),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval ?? 30_000,
    staleTime: 10_000,
  });
}

export function useGuardrailsStats(options?: {
  refetchInterval?: number | false;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: guardrailsKeys.stats,
    queryFn: () => guardrailsApi.getStats(),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval ?? 30_000,
    staleTime: 10_000,
  });
}

export function useGuardrailsApprovals(
  status?: ToolApprovalStatus,
  options?: { refetchInterval?: number | false; enabled?: boolean }
) {
  return useQuery({
    queryKey: guardrailsKeys.approvals(status),
    queryFn: () => guardrailsApi.listApprovals(status),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval ?? 15_000,
    staleTime: 5_000,
  });
}

export function useResolveGuardrailApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ approvalId, approved }: { approvalId: string; approved: boolean }) =>
      guardrailsApi.resolveApproval(approvalId, approved),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guardrails', 'approvals'] });
      queryClient.invalidateQueries({ queryKey: guardrailsKeys.stats });
      queryClient.invalidateQueries({ queryKey: ['guardrails', 'events'] });
    },
  });
}
