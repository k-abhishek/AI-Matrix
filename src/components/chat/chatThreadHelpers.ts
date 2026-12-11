import type {
  AgentApprovalDTO,
  ApprovalRequiredPayload,
  ChatMessage,
} from '../../types';

export function findPendingApprovalForChat(
  approvals: AgentApprovalDTO[],
  targetChatId: string,
  nowMs: number = Date.now(),
): AgentApprovalDTO | undefined {
  return approvals.find((a) => {
    if (a.status !== 'PENDING' || a.conversationId !== targetChatId) {
      return false;
    }
    if (!a.expiresAt) return false;
    const expiresMs = new Date(a.expiresAt).getTime();
    return !Number.isNaN(expiresMs) && expiresMs > nowMs;
  });
}

export function toApprovalPayload(
  approval: AgentApprovalDTO,
): ApprovalRequiredPayload {
  return {
    approvalId: approval.id,
    runId: approval.runId,
    toolName: approval.toolName,
    connectorName: approval.connectorName,
    connectorKey: approval.connectorKey,
    targetSummary: approval.targetSummary,
    parameters: approval.parameters ?? {},
    expiresAt: approval.expiresAt,
    status: approval.status,
  };
}

export function mergeApprovalIntoMessages(
  baseMessages: ChatMessage[],
  approvalPayload: ApprovalRequiredPayload,
  createdAt?: string,
): ChatMessage[] {
  const next = [...baseMessages];
  const existingIdx = next.findIndex(
    (m) => m.approval?.approvalId === approvalPayload.approvalId,
  );
  if (existingIdx !== -1) {
    next[existingIdx] = {
      ...next[existingIdx],
      approval: {
        ...next[existingIdx].approval,
        ...approvalPayload,
      },
    };
    return next;
  }

  const lastMsg = next[next.length - 1];
  if (lastMsg && lastMsg.role === 'assistant') {
    next[next.length - 1] = {
      ...lastMsg,
      approval: approvalPayload,
    };
    return next;
  }

  next.push({
    role: 'assistant',
    content: '',
    approval: approvalPayload,
    createdAt: createdAt ?? new Date(),
  });
  return next;
}
