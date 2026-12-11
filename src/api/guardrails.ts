import apiClient from './client';
import type {
  ApiResponse,
  GuardrailsConfig,
  GuardrailPolicy,
  UpdateGuardrailsPolicyPayload,
  UpdateProviderConfigPayload,
  SecurityProviderConfig,
  SecurityEvent,
  GuardrailsStats,
  ToolApproval,
  ToolApprovalStatus,
} from '../types';

function unwrap<T>(res: ApiResponse<T> | T): T {
  if (res && typeof res === 'object' && 'data' in res && 'success' in res) {
    return (res as ApiResponse<T>).data as T;
  }
  return res as T;
}

export const guardrailsApi = {
  getConfig: async (): Promise<GuardrailsConfig> => {
    const res = await apiClient.get<ApiResponse<GuardrailsConfig> | GuardrailsConfig>(
      '/guardrails/config'
    );
    return unwrap(res);
  },

  listPolicies: async (agentId?: string): Promise<GuardrailPolicy[]> => {
    const res = await apiClient.get<ApiResponse<GuardrailPolicy[]> | GuardrailPolicy[]>(
      '/guardrails/policies',
      agentId ? { params: { agentId } } : undefined
    );
    return unwrap(res) || [];
  },

  updatePolicy: async (payload: UpdateGuardrailsPolicyPayload): Promise<GuardrailPolicy> => {
    const res = await apiClient.put<ApiResponse<GuardrailPolicy> | GuardrailPolicy>(
      '/guardrails/policy',
      payload
    );
    return unwrap(res);
  },

  updateProvider: async (
    providerKey: string,
    payload: UpdateProviderConfigPayload
  ): Promise<SecurityProviderConfig> => {
    const res = await apiClient.put<
      ApiResponse<SecurityProviderConfig> | SecurityProviderConfig
    >(`/guardrails/providers/${encodeURIComponent(providerKey)}`, payload);
    return unwrap(res);
  },

  listEvents: async (limit = 50): Promise<SecurityEvent[]> => {
    const res = await apiClient.get<ApiResponse<SecurityEvent[]> | SecurityEvent[]>(
      '/guardrails/events',
      { params: { limit } }
    );
    return unwrap(res) || [];
  },

  getStats: async (): Promise<GuardrailsStats> => {
    const res = await apiClient.get<ApiResponse<GuardrailsStats> | GuardrailsStats>(
      '/guardrails/stats'
    );
    return unwrap(res);
  },

  listApprovals: async (status?: ToolApprovalStatus): Promise<ToolApproval[]> => {
    const res = await apiClient.get<ApiResponse<ToolApproval[]> | ToolApproval[]>(
      '/guardrails/approvals',
      status ? { params: { status } } : undefined
    );
    return unwrap(res) || [];
  },

  resolveApproval: async (approvalId: string, approved: boolean): Promise<ToolApproval> => {
    const res = await apiClient.post<ApiResponse<ToolApproval> | ToolApproval>(
      `/guardrails/approvals/${encodeURIComponent(approvalId)}/resolve`,
      { approved }
    );
    return unwrap(res);
  },
};
