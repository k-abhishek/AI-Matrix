import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MessageCheckpointStepper } from '../components/chat/MessageCheckpointStepper';
import ChatPage from '../pages/ChatPage';
import { useChatStore } from '../store';
import { approvalApi, chatApi } from '../api';

vi.mock('../components/PromptInput', () => ({
  default: () => <div data-testid="prompt-input" />,
}));

describe('MessageCheckpointStepper', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useChatStore.getState().reset();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('does not render when there are 3 or fewer user messages', () => {
    const { container } = render(
      <MessageCheckpointStepper
        checkpoints={[
          { id: '1', preview: 'First' },
          { id: '2', preview: 'Second' },
          { id: '3', preview: 'Third' },
        ]}
        activeId="3"
        onSelect={vi.fn()}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders fixed right-middle stepper with >3 checkpoints and triggers onSelect on click', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <MessageCheckpointStepper
        checkpoints={[
          { id: 'u1', preview: 'First prompt' },
          { id: 'u2', preview: 'Second prompt' },
          { id: 'u3', preview: 'Third prompt' },
          { id: 'u4', preview: 'Fourth prompt' },
        ]}
        activeId="u4"
        onSelect={onSelect}
      />
    );

    const nav = screen.getByRole('navigation', { name: 'User message checkpoints' });
    expect(nav.className).toContain('fixed');
    expect(nav.className).toContain('top-1/2');
    expect(nav.className).toContain('hidden md:flex');

    const secondBtn = screen.getByRole('button', {
      name: /Jump to message 2: Second prompt/i,
    });
    await user.click(secondBtn);
    expect(onSelect).toHaveBeenCalledWith('u2');
  });

  it('scrolls to the selected user message in ChatPage when a checkpoint dot is clicked', async () => {
    const user = userEvent.setup();
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    vi.spyOn(chatApi, 'getChatById').mockResolvedValue({
      chatId: 'chat-cp-1',
      messages: [
        { _id: 'm1', role: 'user', content: 'Question 1' },
        { _id: 'a1', role: 'assistant', content: 'Answer 1' },
        { _id: 'm2', role: 'user', content: 'Question 2' },
        { _id: 'a2', role: 'assistant', content: 'Answer 2' },
        { _id: 'm3', role: 'user', content: 'Question 3' },
        { _id: 'a3', role: 'assistant', content: 'Answer 3' },
        { _id: 'm4', role: 'user', content: 'Question 4' },
        { _id: 'a4', role: 'assistant', content: 'Answer 4' },
      ],
    });
    vi.spyOn(approvalApi, 'listPending').mockResolvedValue([]);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/chat/chat-cp-1']}>
          <Routes>
            <Route path="/chat/:chatId" element={<ChatPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Question 4')).toBeInTheDocument();
    });

    scrollIntoViewMock.mockClear();

    const firstCheckpoint = screen.getByRole('button', {
      name: /Jump to message 1: Question 1/i,
    });
    await user.click(firstCheckpoint);

    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    });
  });
});
