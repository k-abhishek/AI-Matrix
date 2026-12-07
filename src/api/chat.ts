import apiClient from './client';
import { openSseStream, type StreamChatCallbacks } from './run';
import { getClientTimeContext } from '../utils/helpers';
import type {
  ApiResponse,
  ApprovalAction,
  ChatMessage,
  ChatRequestBody,
  ChatThread,
  IBackendStep,
  InitChatRequestBody,
  InitChatResponse,
  StatusStep,
} from '../types';

function normalizeStepStatus(status?: string): StatusStep['status'] {
  const normalized = status?.trim().toLowerCase();
  if (normalized === 'error' || normalized === 'failed' || normalized === 'fail') {
    return 'error';
  }
  if (
    normalized === 'in_progress' ||
    normalized === 'in-progress' ||
    normalized === 'running' ||
    normalized === 'pending'
  ) {
    return 'in_progress';
  }
  return 'completed';
}

export function normalizeStatusSteps(
  rawSteps: Array<StatusStep | IBackendStep> | undefined,
  prefix = 'step'
): StatusStep[] {
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) return [];
  return rawSteps.map((raw, idx) => {
    const step = raw as IBackendStep;
    return {
      id: step.id || step._id || `${prefix}-${idx}`,
      taskName:
        step.taskName ||
        step.name ||
        step.label ||
        step.title ||
        step.step ||
        'Step',
      status: normalizeStepStatus(step.status),
      ...(step.detail ? { detail: step.detail } : {}),
    };
  });
}

export function normalizeChatThread(thread: ChatThread): ChatThread {
  const rawMessages = Array.isArray(thread.messages) ? thread.messages : [];
  let hasAnyMessageSteps = false;

  const messages: ChatMessage[] = rawMessages.map((msg, msgIdx) => {
    const rawSteps =
      msg.statusSteps && msg.statusSteps.length > 0
        ? msg.statusSteps
        : msg.steps;
    const normalizedSteps = normalizeStatusSteps(rawSteps, `msg-${msgIdx}`);
    if (normalizedSteps.length > 0) {
      hasAnyMessageSteps = true;
      return { ...msg, statusSteps: normalizedSteps };
    }
    return msg;
  });

  if (!hasAnyMessageSteps && Array.isArray(thread.steps) && thread.steps.length > 0) {
    const threadSteps = normalizeStatusSteps(thread.steps, 'thread');
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') {
        messages[i] = { ...messages[i], statusSteps: threadSteps };
        break;
      }
    }
  }

  return { ...thread, messages };
}

export type { StreamChatCallbacks };

export interface ChatApproveRequestBody {
  approvalId: string;
  approved: boolean;
  action: ApprovalAction;
  editedParameters?: Record<string, unknown>;
}

export const chatApi = {
  /**
   * Non-blocking thread initialization (Option A):
   * Creates ChatThread + persists initial user prompt and immediately returns chatId.
   */
  initChat: async (data: InitChatRequestBody): Promise<InitChatResponse> => {
    const res = await apiClient.post<InitChatResponse | ApiResponse<InitChatResponse>>(
      '/chat',
      data
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as InitChatResponse;
  },

  /**
   * Stream response for an already-initialized chatId (e.g. after HomePage -> /chat/:chatId).
   */
  streamByChatId: async (
    chatId: string,
    callbacks: StreamChatCallbacks,
    signal?: AbortSignal
  ): Promise<void> => {
    await openSseStream(`/chat/${chatId}/stream`, { method: 'GET' }, callbacks, signal);
  },

  /**
   * Stream a subsequent conversational turn via POST /api/chat/stream.
   */
  streamMessage: async (
    data: ChatRequestBody,
    callbacks: StreamChatCallbacks,
    signal?: AbortSignal
  ): Promise<void> => {
    const clientTime = getClientTimeContext();
    const timezone = data.timezone?.trim() || clientTime.timezone;
    const userTime = data.userTime?.trim() || clientTime.userTime;

    const body: ChatRequestBody = {
      ...data,
      ...(timezone ? { timezone } : {}),
      ...(userTime ? { userTime } : {}),
    };

    const headers: Record<string, string> = {};
    if (timezone) headers['x-timezone'] = timezone;
    if (userTime) headers['x-user-time'] = userTime;

    await openSseStream(
      '/chat/stream',
      { method: 'POST', body, headers },
      callbacks,
      signal
    );
  },

  /**
   * Resume a paused chat turn after HITL approval/rejection via POST /api/chat/approve (SSE).
   */
  approve: async (
    data: ChatApproveRequestBody,
    callbacks: StreamChatCallbacks,
    signal?: AbortSignal
  ): Promise<void> => {
    const body: ChatApproveRequestBody = {
      approvalId: data.approvalId,
      approved: data.approved,
      action: data.action,
      editedParameters: data.editedParameters ?? {},
    };

    await openSseStream(
      '/chat/approve',
      { method: 'POST', body },
      callbacks,
      signal
    );
  },

  /**
   * Fetch complete chat thread & messages via GET /api/chat/:chatId
   */
  getChatById: async (chatId: string): Promise<ChatThread> => {
    const res = await apiClient.get<ChatThread | ApiResponse<ChatThread>>(
      `/chat/${chatId}`
    );
    const thread =
      res && typeof res === 'object' && 'data' in res && res.data
        ? res.data
        : (res as ChatThread);
    return normalizeChatThread(thread);
  },

  getConversationList: async () => {
    return apiClient.get<ChatThread[]>('/chat');
  },

  /**
   * Delete a chat thread by chatId via DELETE /api/chat/:chatId
   */
  deleteChat: async (
    chatId: string
  ): Promise<{ success: boolean; message: string; chatId: string }> => {
    return apiClient.delete(`/chat/${chatId}`);
  },
};

export default chatApi;
