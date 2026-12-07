import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { fetchEventSourceMock } = vi.hoisted(() => ({
  fetchEventSourceMock: vi.fn(),
}));

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: fetchEventSourceMock,
}));

import apiClient from '../api/client';
import { chatApi, normalizeChatThread } from '../api/chat';
import { getClientTimeContext, getTimeOfDayGreeting } from '../utils/helpers';

describe('getTimeOfDayGreeting', () => {
  it('returns Good Morning, Good Afternoon, or Good Evening based on local hour', () => {
    expect(getTimeOfDayGreeting(new Date(2026, 11, 1, 8, 0, 0))).toBe('Good Morning');
    expect(getTimeOfDayGreeting(new Date(2026, 11, 1, 13, 30, 0))).toBe('Good Afternoon');
    expect(getTimeOfDayGreeting(new Date(2026, 11, 1, 19, 0, 0))).toBe('Good Evening');
    expect(getTimeOfDayGreeting(new Date(2026, 11, 1, 2, 0, 0))).toBe('Good Evening');
  });
});

describe('getClientTimeContext', () => {
  it('formats userTime as a local ISO-8601 timestamp with UTC offset', () => {
    const sampleDate = new Date('2026-12-01T08:00:00.000Z');
    const ctx = getClientTimeContext(sampleDate);
    expect(ctx.userTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
  });
});

describe('chatApi.streamMessage', () => {
  beforeEach(() => {
    fetchEventSourceMock.mockReset();
    fetchEventSourceMock.mockResolvedValue(undefined);
    vi.spyOn(apiClient, 'getAuthHeaders').mockResolvedValue({
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches auto-detected timezone and userTime to body and headers when omitted', async () => {
    const resolvedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

    await chatApi.streamMessage({ prompt: 'Hello', chatId: 'chat-123' }, {});

    expect(fetchEventSourceMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchEventSourceMock.mock.calls[0];
    expect(url).toMatch(/\/chat\/stream$/);
    expect(options.method).toBe('POST');

    const parsedBody = JSON.parse(options.body);
    expect(parsedBody.prompt).toBe('Hello');
    expect(parsedBody.chatId).toBe('chat-123');
    expect(parsedBody.userTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    expect(options.headers['x-user-time']).toBe(parsedBody.userTime);
    expect(options.headers['Authorization']).toBe('Bearer test-token');

    if (resolvedTz) {
      expect(parsedBody.timezone).toBe(resolvedTz);
      expect(options.headers['x-timezone']).toBe(resolvedTz);
    }
  });

  it('uses explicit timezone and userTime overrides in both body and headers', async () => {
    await chatApi.streamMessage(
      {
        prompt: 'What time is it?',
        chatId: 'chat-456',
        timezone: 'Asia/Kolkata',
        userTime: '2026-12-01T13:28:39+05:30',
      },
      {}
    );

    expect(fetchEventSourceMock).toHaveBeenCalledTimes(1);
    const [, options] = fetchEventSourceMock.mock.calls[0];
    const parsedBody = JSON.parse(options.body);

    expect(parsedBody.timezone).toBe('Asia/Kolkata');
    expect(parsedBody.userTime).toBe('2026-12-01T13:28:39+05:30');
    expect(options.headers['x-timezone']).toBe('Asia/Kolkata');
    expect(options.headers['x-user-time']).toBe('2026-12-01T13:28:39+05:30');
  });

  it('omits timezone and x-timezone when Intl timezone is unavailable', async () => {
    const dtfSpy = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () =>
        ({
          resolvedOptions: () => ({ timeZone: '' }),
        }) as unknown as Intl.DateTimeFormat
    );

    await chatApi.streamMessage({ prompt: 'Hi' }, {});
    dtfSpy.mockRestore();

    const [, options] = fetchEventSourceMock.mock.calls[0];
    const parsedBody = JSON.parse(options.body);

    expect(parsedBody.timezone).toBeUndefined();
    expect(options.headers['x-timezone']).toBeUndefined();
    expect(parsedBody.userTime).toBeDefined();
    expect(options.headers['x-user-time']).toBe(parsedBody.userTime);
  });
});

describe('chatApi.approve', () => {
  beforeEach(() => {
    fetchEventSourceMock.mockReset();
    fetchEventSourceMock.mockResolvedValue(undefined);
    vi.spyOn(apiClient, 'getAuthHeaders').mockResolvedValue({
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts to /chat/approve with approved, action, and editedParameters and dispatches SSE events', async () => {
    const onToken = vi.fn();
    const onApprovalRequired = vi.fn();
    const onDone = vi.fn();

    fetchEventSourceMock.mockImplementationOnce(async (_url, opts) => {
      opts.onmessage?.({
        id: '1',
        event: 'token',
        data: JSON.stringify({ chunk: 'Resumed ' }),
      });
      opts.onmessage?.({
        id: '2',
        event: 'approval_required',
        data: JSON.stringify({
          approvalId: 'appr-2',
          approvalToken: 'tok-2',
          toolName: 'gmail_send',
          parameters: { to: 'a@b.com' },
          message: 'Send email?',
        }),
      });
      opts.onmessage?.({
        id: '3',
        event: 'done',
        data: JSON.stringify({ chatId: 'chat-1', message: 'Resumed response' }),
      });
    });

    await chatApi.approve(
      {
        approvalId: 'appr-1',
        approved: true,
        action: 'APPROVE',
      },
      { onToken, onApprovalRequired, onDone }
    );

    expect(fetchEventSourceMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchEventSourceMock.mock.calls[0];
    expect(url).toMatch(/\/chat\/approve$/);
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({
      approvalId: 'appr-1',
      approved: true,
      action: 'APPROVE',
      editedParameters: {},
    });

    expect(onToken).toHaveBeenCalledWith('Resumed ');
    expect(onApprovalRequired).toHaveBeenCalledWith(
      expect.objectContaining({
        approvalId: 'appr-2',
        approvalToken: 'tok-2',
        toolName: 'gmail_send',
        message: 'Send email?',
      })
    );
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ chatId: 'chat-1', message: 'Resumed response' })
    );
  });

  it('sends approved: false for REJECT and editedParameters for EDIT_APPROVE', async () => {
    await chatApi.approve(
      { approvalId: 'appr-rej', approved: false, action: 'REJECT' },
      {}
    );
    expect(JSON.parse(fetchEventSourceMock.mock.calls[0][1].body)).toEqual({
      approvalId: 'appr-rej',
      approved: false,
      action: 'REJECT',
      editedParameters: {},
    });

    await chatApi.approve(
      {
        approvalId: 'appr-edit',
        approved: true,
        action: 'EDIT_APPROVE',
        editedParameters: { channel: '#general' },
      },
      {}
    );
    expect(JSON.parse(fetchEventSourceMock.mock.calls[1][1].body)).toEqual({
      approvalId: 'appr-edit',
      approved: true,
      action: 'EDIT_APPROVE',
      editedParameters: { channel: '#general' },
    });
  });
});

describe('normalizeChatThread / chatApi.getChatById steps mapping', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps per-message steps from GET /api/chat/:chatId into statusSteps', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      chatId: 'chat-steps-1',
      messages: [
        { role: 'user', content: 'Search docs' },
        {
          role: 'assistant',
          content: 'Found it.',
          steps: [
            { taskName: 'Searching knowledge base...', status: 'COMPLETED' },
            { name: 'Drafting response', status: 'done', detail: '2 sources' },
          ],
        },
      ],
    } as any);

    const thread = await chatApi.getChatById('chat-steps-1');
    expect(thread.messages[1].statusSteps).toEqual([
      {
        id: 'msg-1-0',
        taskName: 'Searching knowledge base...',
        status: 'completed',
      },
      {
        id: 'msg-1-1',
        taskName: 'Drafting response',
        status: 'completed',
        detail: '2 sources',
      },
    ]);
  });

  it('maps thread-level steps to the last assistant message when message steps are absent', () => {
    const normalized = normalizeChatThread({
      chatId: 'chat-steps-2',
      messages: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello!' },
      ],
      steps: [{ title: 'Thinking...', status: 'completed' }],
    });

    expect(normalized.messages[1].statusSteps).toEqual([
      { id: 'thread-0', taskName: 'Thinking...', status: 'completed' },
    ]);
  });
});
