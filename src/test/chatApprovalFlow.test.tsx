import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ChatPage from '../pages/ChatPage';
import { useChatStore } from '../store';
import { approvalApi, chatApi, runApi } from '../api';
import type { AgentApprovalDTO } from '../types';

vi.mock('../components/PromptInput', () => ({
  default: ({
    value,
    onChange,
    onSubmit,
    disabled,
  }: {
    value: string;
    onChange: (v: string) => void;
    onSubmit: (v: string) => void;
    disabled?: boolean;
  }) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value);
      }}
    >
      <input
        aria-label="Prompt input"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="submit" disabled={disabled}>
        Send
      </button>
    </form>
  ),
}));

function renderChatRoute(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:chatId" element={<ChatPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ChatPage HITL approval flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useChatStore.getState().reset();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('handles approval_required from /chat/stream and resumes via chatApi.approve (not resolveApprovalStream)', async () => {
    const user = userEvent.setup();
    const resolveStreamSpy = vi.spyOn(runApi, 'resolveApprovalStream');

    vi.spyOn(chatApi, 'getChatById').mockResolvedValue({
      chatId: 'chat-hitl-1',
      messages: [{ role: 'user', content: 'Send Slack message' }],
    });
    vi.spyOn(approvalApi, 'listPending').mockResolvedValue([]);

    vi.spyOn(chatApi, 'streamMessage').mockImplementationOnce(async (_body, callbacks) => {
      callbacks.onStatus?.({ status: 'running_tool', tool: 'slack_post_message' });
      callbacks.onApprovalRequired?.({
        approvalId: 'appr-stream-1',
        approvalToken: 'tok-stream-1',
        toolName: 'slack_post_message',
        parameters: { channel: '#engineering', text: 'Deploy starting' },
        message: 'Confirm posting to #engineering?',
      });
    });

    const approveSpy = vi
      .spyOn(chatApi, 'approve')
      .mockImplementationOnce(async (_body, callbacks) => {
        callbacks.onToken?.('Message sent to #engineering.');
        callbacks.onDone?.({
          chatId: 'chat-hitl-1',
          message: 'Message sent to #engineering.',
        });
      });

    renderChatRoute('/chat/chat-hitl-1');

    await waitFor(() => {
      expect(screen.getByText('Send Slack message')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Prompt input'), 'Please post it');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => {
      expect(screen.getByText('slack_post_message')).toBeInTheDocument();
      expect(screen.getByText('Confirm posting to #engineering?')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Approve$/i }));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledTimes(1);
    });

    expect(approveSpy.mock.calls[0][0]).toEqual({
      approvalId: 'appr-stream-1',
      approved: true,
      action: 'APPROVE',
      editedParameters: {},
    });
    expect(resolveStreamSpy).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByText('Message sent to #engineering.')).toBeInTheDocument();
      expect(screen.getByText(/APPROVED/)).toBeInTheDocument();
    });
  });

  it('restores valid pending approval from GET /api/approvals on chat load and resumes on Reject', async () => {
    const user = userEvent.setup();
    const futureExpiry = new Date(Date.now() + 300_000).toISOString();
    const pastExpiry = new Date(Date.now() - 60_000).toISOString();

    const approvals: AgentApprovalDTO[] = [
      {
        id: 'appr-expired',
        workspaceId: 'ws-1',
        runId: 'run-0',
        conversationId: 'chat-restore-1',
        agentVersionId: 'ver-1',
        userId: 'user-1',
        toolName: 'expired_tool',
        connectionId: null,
        interruptId: null,
        parameters: {},
        status: 'PENDING',
        resolvedByUserId: null,
        resolvedAt: null,
        expiresAt: pastExpiry,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'appr-other-chat',
        workspaceId: 'ws-1',
        runId: 'run-2',
        conversationId: 'other-chat',
        agentVersionId: 'ver-1',
        userId: 'user-1',
        toolName: 'other_chat_tool',
        connectionId: null,
        interruptId: null,
        parameters: {},
        status: 'PENDING',
        resolvedByUserId: null,
        resolvedAt: null,
        expiresAt: futureExpiry,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'appr-valid-1',
        workspaceId: 'ws-1',
        runId: 'run-1',
        conversationId: 'chat-restore-1',
        agentVersionId: 'ver-1',
        userId: 'user-1',
        toolName: 'github_create_issue',
        connectorName: 'GitHub',
        targetSummary: 'repo: ai-matrix',
        connectionId: 'conn-1',
        interruptId: 'int-1',
        parameters: { repo: 'ai-matrix', title: 'Bug report' },
        status: 'PENDING',
        resolvedByUserId: null,
        resolvedAt: null,
        expiresAt: futureExpiry,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    vi.spyOn(chatApi, 'getChatById').mockResolvedValue({
      chatId: 'chat-restore-1',
      messages: [{ role: 'user', content: 'Open an issue on ai-matrix' }],
    });
    vi.spyOn(approvalApi, 'listPending').mockResolvedValue(approvals);

    const approveSpy = vi
      .spyOn(chatApi, 'approve')
      .mockImplementationOnce(async (_body, callbacks) => {
        callbacks.onDone?.({
          chatId: 'chat-restore-1',
          message: 'Okay, I cancelled creating the issue.',
        });
      });

    renderChatRoute('/chat/chat-restore-1');

    await waitFor(() => {
      expect(screen.getByText('github_create_issue')).toBeInTheDocument();
    });

    expect(screen.queryByText('expired_tool')).not.toBeInTheDocument();
    expect(screen.queryByText('other_chat_tool')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Reject$/i }));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledTimes(1);
    });

    expect(approveSpy.mock.calls[0][0]).toEqual({
      approvalId: 'appr-valid-1',
      approved: false,
      action: 'REJECT',
      editedParameters: {},
    });

    await waitFor(() => {
      expect(screen.getByText('Okay, I cancelled creating the issue.')).toBeInTheDocument();
      expect(screen.getByText(/REJECTED/)).toBeInTheDocument();
    });
  });
});
