import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { fetchEventSourceMock } = vi.hoisted(() => ({
  fetchEventSourceMock: vi.fn(),
}));

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: fetchEventSourceMock,
}));

import apiClient from '../api/client';
import { chatApi } from '../api/chat';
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
