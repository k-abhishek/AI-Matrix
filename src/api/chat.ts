import apiClient from './client';
import { openSseStream, type StreamChatCallbacks } from './run';
import { getClientTimeContext } from '../utils/helpers';
import type {
  ApiResponse,
  ApprovalAction,
  ChatRequestBody,
  ChatThread,
  InitChatRequestBody,
  InitChatResponse,
} from '../types';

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
    return apiClient.get<ChatThread>(`/chat/${chatId}`);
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
