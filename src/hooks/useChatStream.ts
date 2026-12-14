import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  approvalApi,
  chatApi,
  normalizeChatThread,
  type StreamChatCallbacks,
} from '../api';
import { approvalKeys } from './useApprovals';
import { useChatStore } from '../store';
import {
  findPendingApprovalForChat,
  mergeApprovalIntoMessages,
  toApprovalPayload,
} from '../components/chat/chatThreadHelpers';
import type { AgentApprovalDTO, ApprovalAction } from '../types';

export interface UseChatStreamOptions {
  chatId?: string;
  selectedAgentId: string | null;
  pinnedAgentId: string | null;
  onQuerySubmitted: () => void;
  onResetTopAnchor: () => void;
  onClearPrompt: () => void;
}

export function useChatStream({
  chatId,
  selectedAgentId,
  pinnedAgentId,
  onQuerySubmitted,
  onResetTopAnchor,
  onClearPrompt,
}: UseChatStreamOptions) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const {
    messages,
    currentChatId,
    setCurrentChat,
    setCurrentChatId,
    setMessages,
    addMessage,
    appendStreamChunk,
    updateLastMessage,
    updateApprovalById,
    addStatusStep,
    completeStatusSteps,
    addChat,
    clearCurrentChat,
  } = useChatStore();

  const [isLoading, setIsLoading] = useState(false);
  const [isResolvingApproval, setIsResolvingApproval] = useState(false);
  const [isFetchingThread, setIsFetchingThread] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const skipNextFetchRef = useRef<string | null>(null);
  const autoStreamHandledRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const buildStreamCallbacks = useCallback(
    (abortSignal: AbortSignal): StreamChatCallbacks => ({
      onInit: (data) => {
        if (data.chatId && !currentChatId) {
          setCurrentChatId(data.chatId);
        }
      },
      onStatus: (data) => {
        if (data.taskName) {
          addStatusStep(data.taskName, 'in_progress');
        } else if (data.status === 'searching_kb') {
          addStatusStep('Searching knowledge base...', 'in_progress');
        } else if (data.tool) {
          addStatusStep(`Using ${data.tool}...`, 'in_progress');
        } else {
          addStatusStep('Thinking...', 'in_progress');
        }
      },
      onToken: (chunk) => {
        completeStatusSteps('completed');
        appendStreamChunk(chunk);
      },
      onSkillLoad: (data) => {
        addStatusStep(`Loaded skill: ${data.skillName}`, 'completed', data.skillKey);
      },
      onToolStart: (data) => {
        if (data.tool === 'search_knowledge_base') {
          addStatusStep('Searching knowledge base...', 'in_progress');
        } else {
          addStatusStep(data.taskName || `Using ${data.tool}...`, 'in_progress');
        }
      },
      onToolEnd: (data) => {
        completeStatusSteps('completed');
        if (data.citations && data.citations.length > 0) {
          updateLastMessage({ citations: data.citations });
        }
      },
      onApprovalRequired: (data) => {
        completeStatusSteps('completed');
        addStatusStep(`Waiting for approval: ${data.toolName}`, 'in_progress');
        updateLastMessage({
          approval: { ...data, status: 'PENDING' },
        });
        queryClient.invalidateQueries({ queryKey: approvalKeys.pending });
      },
      onConnectionIssue: (data) => {
        completeStatusSteps('error');
        updateLastMessage({ connectionIssue: data });
      },
      onDone: (data) => {
        completeStatusSteps('completed');
        updateLastMessage({
          ...(data.message ? { content: data.message } : {}),
          ...(data.toolCalls && data.toolCalls.length > 0 ? { toolCalls: data.toolCalls } : {}),
          ...(data.citations && data.citations.length > 0 ? { citations: data.citations } : {}),
        });
      },
      onError: (err) => {
        if (abortSignal.aborted) return;
        completeStatusSteps('error');
        const message =
          err instanceof Error
            ? err.message
            : 'Failed to stream message. Please try again.';
        setError(message);
        toast.error(message);
        console.error('Error streaming chat response:', err);
      },
    }),
    [
      appendStreamChunk,
      updateLastMessage,
      addStatusStep,
      completeStatusSteps,
      currentChatId,
      setCurrentChatId,
      queryClient,
    ],
  );

  const startPendingStreamForChat = useCallback(
    async (targetChatId: string, initialPrompt?: string, initialAgentId?: string | null) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      setIsLoading(true);
      setError(null);
      addStatusStep('Thinking...', 'in_progress');

      try {
        await chatApi.streamMessage(
          {
            chatId: targetChatId,
            prompt: initialPrompt || '',
            agentId: initialAgentId || undefined,
          },
          buildStreamCallbacks(abortController.signal),
          abortController.signal,
        );
      } catch (err) {
        if (!abortController.signal.aborted) {
          const message =
            err instanceof Error
              ? err.message
              : 'Failed to stream message. Please try again.';
          setError(message);
          toast.error(message);
          console.error('Error in autoStream:', err);
        }
      } finally {
        setIsLoading(false);
        completeStatusSteps('completed');
      }
    },
    [addStatusStep, buildStreamCallbacks, completeStatusSteps],
  );

  const handleResolveApproval = useCallback(
    async (
      approvalId: string,
      actionOrApproved: ApprovalAction | boolean,
      editedParameters?: Record<string, unknown>,
    ) => {
      if (isResolvingApproval) return;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      const action: ApprovalAction =
        typeof actionOrApproved === 'boolean'
          ? actionOrApproved
            ? 'APPROVE'
            : 'REJECT'
          : actionOrApproved;
      const approved = action !== 'REJECT';

      setIsResolvingApproval(true);
      setIsLoading(true);
      setError(null);
      updateApprovalById(approvalId, {
        status: approved ? 'APPROVED' : 'REJECTED',
      });
      completeStatusSteps('completed');
      addStatusStep(
        approved ? 'Approval granted, resuming tool...' : 'Tool execution rejected',
        approved ? 'in_progress' : 'completed',
      );

      try {
        await chatApi.approve(
          {
            approvalId,
            approved,
            action,
            editedParameters: editedParameters ?? {},
          },
          buildStreamCallbacks(abortController.signal),
          abortController.signal,
        );
      } catch (err) {
        if (!abortController.signal.aborted) {
          updateApprovalById(approvalId, { status: 'PENDING' });
          const message =
            err instanceof Error ? err.message : 'Failed to resolve approval.';
          setError(message);
          toast.error(message);
        }
      } finally {
        setIsResolvingApproval(false);
        setIsLoading(false);
        completeStatusSteps('completed');
        queryClient.invalidateQueries({ queryKey: approvalKeys.pending });
      }
    },
    [
      isResolvingApproval,
      updateApprovalById,
      completeStatusSteps,
      addStatusStep,
      buildStreamCallbacks,
      queryClient,
    ],
  );

  const handleSend = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading || isFetchingThread) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      onQuerySubmitted();
      addMessage({
        role: 'user',
        content: trimmed,
        createdAt: new Date(),
      });
      addMessage({
        role: 'assistant',
        content: '',
        statusSteps: [
          { id: `${Date.now()}-0`, taskName: 'Thinking...', status: 'in_progress' },
        ],
        createdAt: new Date(),
      });

      setIsLoading(true);
      setError(null);
      onClearPrompt();

      try {
        if (!chatId) {
          const initRes = await chatApi.initChat({
            prompt: trimmed,
            agentId: selectedAgentId || undefined,
          });
          skipNextFetchRef.current = initRes.chatId;
          addChat({
            chatId: initRes.chatId,
            title: initRes.title || trimmed.replace(/\s+/g, ' ').slice(0, 50),
            agentId: initRes.agentId ?? selectedAgentId,
            agentVersionId: initRes.agentVersionId ?? null,
            messages: [{ role: 'user', content: trimmed, createdAt: new Date() }],
          });
          setCurrentChatId(initRes.chatId);
          navigate(`/chat/${initRes.chatId}`, { replace: true });

          await chatApi.streamMessage(
            {
              prompt: trimmed,
              chatId: initRes.chatId,
              agentId: (initRes.agentId ?? selectedAgentId) || undefined,
            },
            buildStreamCallbacks(abortController.signal),
            abortController.signal,
          );
        } else {
          await chatApi.streamMessage(
            {
              prompt: trimmed,
              chatId,
              agentId: pinnedAgentId || undefined,
            },
            buildStreamCallbacks(abortController.signal),
            abortController.signal,
          );
        }
      } catch (err) {
        if (!abortController.signal.aborted) {
          const message =
            err instanceof Error
              ? err.message
              : 'Failed to stream message. Please try again.';
          setError(message);
          toast.error(message);
          console.error('Error in chat streaming:', err);
        }
      } finally {
        setIsLoading(false);
        completeStatusSteps('completed');
      }
    },
    [
      isLoading,
      isFetchingThread,
      onQuerySubmitted,
      addMessage,
      onClearPrompt,
      chatId,
      selectedAgentId,
      addChat,
      setCurrentChatId,
      navigate,
      buildStreamCallbacks,
      pinnedAgentId,
      completeStatusSteps,
    ],
  );

  // Handle autoStream passed from HomePage after POST /api/chat -> navigate('/chat/:chatId')
  useEffect(() => {
    const state = location.state as {
      autoStream?: boolean;
      prompt?: string;
      agentId?: string;
    } | null;
    if (chatId && state?.autoStream && autoStreamHandledRef.current !== chatId) {
      autoStreamHandledRef.current = chatId;
      skipNextFetchRef.current = chatId;
      onQuerySubmitted();
      window.history.replaceState({}, document.title);
      const fallbackPrompt =
        state.prompt ||
        [...messages].reverse().find((m) => m.role === 'user')?.content ||
        '';
      startPendingStreamForChat(chatId, fallbackPrompt, state.agentId ?? pinnedAgentId);
    }
  }, [
    chatId,
    location.state,
    startPendingStreamForChat,
    messages,
    pinnedAgentId,
    onQuerySubmitted,
  ]);

  // When chatId changes, fetch messages for that thread and update the chatscreen
  useEffect(() => {
    onResetTopAnchor();
    if (!chatId) {
      clearCurrentChat();
      setError(null);
      setIsFetchingThread(false);
      return;
    }

    const state = location.state as { autoStream?: boolean } | null;
    if (state?.autoStream || autoStreamHandledRef.current === chatId) {
      setIsFetchingThread(false);
      return;
    }

    if (skipNextFetchRef.current === chatId) {
      skipNextFetchRef.current = null;
      setIsFetchingThread(false);
      return;
    }

    let isCurrent = true;

    if (currentChatId === chatId && messages.length > 0) {
      setIsFetchingThread(false);
      const hasPendingInState = messages.some(
        (m) => m.approval?.status === 'PENDING',
      );
      if (!hasPendingInState) {
        approvalApi
          .listPending()
          .then((pendingApprovals) => {
            if (!isCurrent) return;
            const matching = findPendingApprovalForChat(pendingApprovals, chatId);
            if (matching) {
              setMessages(
                mergeApprovalIntoMessages(
                  messages,
                  toApprovalPayload(matching),
                  matching.createdAt,
                ),
              );
            }
          })
          .catch(() => {
            // ignore background approval sync failure
          });
      }
      return () => {
        isCurrent = false;
      };
    }

    setIsFetchingThread(true);
    setError(null);

    const loadThread = async () => {
      try {
        const [chatThread, pendingApprovals] = await Promise.all([
          chatApi.getChatById(chatId),
          approvalApi.listPending().catch(() => [] as AgentApprovalDTO[]),
        ]);
        if (isCurrent && chatThread) {
          const normalizedThread = normalizeChatThread(chatThread);
          const matching = findPendingApprovalForChat(pendingApprovals, chatId);
          const baseMessages = normalizedThread.messages || [];
          const loadedMessages = matching
            ? mergeApprovalIntoMessages(
                baseMessages,
                toApprovalPayload(matching),
                matching.createdAt,
              )
            : baseMessages;
          setCurrentChat(normalizedThread.chatId, loadedMessages);
        }
      } catch (err) {
        if (isCurrent) {
          const errorMessage =
            err instanceof Error
              ? err.message
              : 'Failed to load chat messages.';
          setError(errorMessage);
          toast.error(errorMessage);
          console.error('Error fetching chat thread:', err);
        }
      } finally {
        if (isCurrent) {
          setIsFetchingThread(false);
        }
      }
    };

    loadThread();

    return () => {
      isCurrent = false;
    };
  }, [
    chatId,
    setCurrentChat,
    setMessages,
    clearCurrentChat,
    location.state,
    onResetTopAnchor,
  ]);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return {
    isLoading,
    isResolvingApproval,
    isFetchingThread,
    error,
    handleSend,
    handleStop,
    handleResolveApproval,
  };
}
