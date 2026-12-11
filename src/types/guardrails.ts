export type GuardrailMode = 'HYBRID' | 'LOCAL_ONLY';

export type GuardrailProviderKey = 'azure-prompt-shields' | 'semantic-classifier';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | string;

export type ToolApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | string;

export interface SecurityProviderConfig {
  providerKey: GuardrailProviderKey | string;
  enabled: boolean;
  endpoint?: string | null;
  hasApiKey?: boolean;
  timeoutMs?: number;
  updatedAt?: string;
}

export interface GuardrailsConfig {
  enabled: boolean;
  mode: GuardrailMode;
  azureEndpoint?: string | null;
  hasAzureApiKey: boolean;
  timeoutMs?: number;
  cacheEnabled?: boolean;
  cacheTtlMs?: number;
  providers?: SecurityProviderConfig[];
  policy?: GuardrailPolicyConfig | null;
}

export interface GuardrailPolicyConfig {
  enabled?: boolean;
  mode?: GuardrailMode;
  blockThreshold?: number;
  approvalThreshold?: number;
  [key: string]: unknown;
}

export interface GuardrailPolicy {
  id: string;
  workspaceId?: string | null;
  agentId?: string | null;
  version: number;
  policy: GuardrailPolicyConfig;
  approvalRequiredTools?: string[];
  createdAt: string;
  createdByUserId?: string;
}

export interface UpdateGuardrailsPolicyPayload {
  agentId?: string | null;
  policy: GuardrailPolicyConfig;
  approvalRequiredTools?: string[];
}

export interface UpdateProviderConfigPayload {
  enabled?: boolean;
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
}

export interface SecurityEvent {
  id: string;
  eventType?: string;
  riskLevel: RiskLevel;
  action?: string;
  blocked?: boolean;
  provider?: string;
  agentId?: string | null;
  reason?: string;
  redactedPayload?: string;
  createdAt: string;
}

export interface GuardrailsStats {
  totalScans: number;
  totalEvents: number;
  blockedCount: number;
  byRiskLevel: Record<string, number>;
  cache?: {
    hits?: number;
    misses?: number;
    size?: number;
  };
}

export interface ToolApproval {
  id: string;
  toolName: string;
  agentId?: string | null;
  runId?: string | null;
  status: ToolApprovalStatus;
  riskLevel?: RiskLevel;
  reason?: string;
  argumentsSummary?: string;
  requestedByUserId?: string;
  resolvedByUserId?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}
