import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider } from '../i18n/I18nProvider';

import CreateConnectionModal from '../components/connectors/CreateConnectionModal';
import ConnectionCard from '../components/connectors/ConnectionCard';
import ToolExplorerModal from '../components/connectors/ToolExplorerModal';
import AgentToolConfig from '../components/agents/builder/AgentToolConfig';
import ApprovalCard from '../components/approvals/ApprovalCard';
import ApprovalInbox from '../components/approvals/ApprovalInbox';
import { connectorCatalogApi, connectionApi } from '../api/connector';
import { chatApi } from '../api/chat';
import { approvalApi } from '../api/run';
import type {
  AgentApprovalDTO,
  AgentToolGrantDTO,
  ConnectorConnection,
  ConnectorDefinition,
  ConnectorTool,
} from '../types';

vi.mock('../components/ui/sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('../components/connectors/ConnectorIcon', () => ({
  default: ({ name }: { name?: string }) => (
    <span data-testid="connector-icon">{name?.[0] ?? 'C'}</span>
  ),
}));

vi.mock('../components/connectors/SpotlightCard', () => ({
  default: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>,
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  );
}

const SLACK_DEF: ConnectorDefinition = {
  id: 'def-slack',
  key: 'slack',
  name: 'Slack',
  description: 'Connect Slack workspace via Slack MCP.',
  type: 'MCP',
  supportedAuth: ['OAUTH2_AUTHORIZATION_CODE'],
  recommendedAuth: 'OAUTH2_AUTHORIZATION_CODE',
  oauthAvailable: true,
  requiresBaseUrl: false,
  transientDataOnly: true,
};

const SLACK_TOOLS: ConnectorTool[] = [
  {
    id: 'tool-1',
    connectionId: 'conn-slack-1',
    name: 'slack_read_channel',
    displayName: 'Read Channel',
    description: 'Read messages from a Slack channel',
    inputSchema: { type: 'object', properties: { channel: { type: 'string' } } },
    isEnabled: true,
    requiresApproval: false,
    riskTier: 'READ',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tool-2',
    connectionId: 'conn-slack-1',
    name: 'slack_post_message',
    displayName: 'Post Message',
    description: 'Post a message to a Slack channel',
    inputSchema: {
      type: 'object',
      properties: { channel: { type: 'string' }, text: { type: 'string' } },
    },
    isEnabled: true,
    requiresApproval: true,
    riskTier: 'WRITE_HIGH',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tool-3',
    connectionId: 'conn-slack-1',
    name: 'slack_admin_archive',
    displayName: 'Archive Channel',
    description: 'Archive a Slack channel',
    inputSchema: { type: 'object', properties: { channel: { type: 'string' } } },
    isEnabled: true,
    requiresApproval: true,
    riskTier: 'ADMIN',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

describe('Slack MCP Connection UX', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Slack OAuth modal without Base URL, shows transient privacy notice and Connect with Slack button', async () => {
    const user = userEvent.setup();
    const connectSpy = vi
      .spyOn(connectionApi, 'connect')
      .mockResolvedValue({ authUrl: 'https://slack.com/oauth/v2/authorize?state=abc' });

    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, href: '' },
    });

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <CreateConnectionModal
          open={true}
          onOpenChange={vi.fn()}
          connector={SLACK_DEF}
        />
      </Wrapper>,
    );

    // Should NOT prompt for Base URL
    expect(screen.queryByLabelText(/Base URL/i)).not.toBeInTheDocument();

    // Should show transient privacy notice
    expect(screen.getByTestId('transient-privacy-notice')).toHaveTextContent(
      /accessed transiently via Slack MCP and never stored in application databases/i,
    );

    // Should show Connect with Slack button
    const connectBtn = screen.getByRole('button', { name: /Connect with Slack/i });
    expect(connectBtn).toBeInTheDocument();

    await user.click(connectBtn);

    await waitFor(() => {
      expect(connectSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          connectorKey: 'slack',
          authType: 'OAUTH2_AUTHORIZATION_CODE',
          baseUrl: undefined,
        }),
      );
    });

    expect(window.location.href).toBe('https://slack.com/oauth/v2/authorize?state=abc');

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  it('displays slackTeamName and Reconnect prompt on EXPIRED ConnectionCard', () => {
    const conn: ConnectorConnection = {
      id: 'conn-slack-1',
      name: 'My Slack',
      status: 'EXPIRED',
      authType: 'OAUTH2_AUTHORIZATION_CODE',
      config: { slackTeamName: 'Acme Engineering', slackUserName: 'alice' },
      connectorDefinition: SLACK_DEF,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <ConnectionCard
          connection={conn}
          onInspectTools={vi.fn()}
          onReconnect={vi.fn()}
          onDelete={vi.fn()}
        />
      </Wrapper>,
    );

    expect(screen.getByText('Acme Engineering')).toBeInTheDocument();
    expect(screen.getByText('@alice')).toBeInTheDocument();
    expect(screen.getByText(/Session expired\. Reconnect to restore access\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reconnect/i })).toBeInTheDocument();
  });

  it('renders riskTier badges in ToolExplorerModal', async () => {
    vi.spyOn(connectionApi, 'getTools').mockResolvedValue(SLACK_TOOLS);

    const conn: ConnectorConnection = {
      id: 'conn-slack-1',
      name: 'Acme Slack',
      status: 'CONNECTED',
      authType: 'OAUTH2_AUTHORIZATION_CODE',
      connectorDefinition: SLACK_DEF,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <ToolExplorerModal open={true} onOpenChange={vi.fn()} connection={conn} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Read-Only').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Write · Approval Required')).toBeInTheDocument();
    expect(screen.getByText('Restricted')).toBeInTheDocument();
  });
});

describe('AgentToolConfig per-tool grant configuration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults new slack grant to USER_DELEGATED and supports expandable per-tool selection & approval policy', async () => {
    const user = userEvent.setup();
    vi.spyOn(connectorCatalogApi, 'getCatalog').mockResolvedValue([SLACK_DEF]);
    vi.spyOn(connectionApi, 'list').mockResolvedValue([
      {
        id: 'conn-slack-1',
        name: 'Slack Workspace',
        status: 'CONNECTED',
        authType: 'OAUTH2_AUTHORIZATION_CODE',
        connectorDefinition: SLACK_DEF,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ]);
    vi.spyOn(connectionApi, 'getTools').mockResolvedValue(SLACK_TOOLS);

    const onCreateGrant = vi.fn();
    const onUpdateGrant = vi.fn();
    const onDeleteGrant = vi.fn();

    const Wrapper = createWrapper();
    const { rerender } = render(
      <Wrapper>
        <AgentToolConfig
          agentId="agent-1"
          grants={[]}
          onCreateGrant={onCreateGrant}
          onUpdateGrant={onUpdateGrant}
          onDeleteGrant={onDeleteGrant}
        />
      </Wrapper>,
    );

    const enableBtn = await screen.findByRole('button', { name: 'Enable' });
    await user.click(enableBtn);

    expect(onCreateGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        capabilityType: 'MCP',
        toolKey: 'slack',
        connectionScope: 'USER_DELEGATED',
        connectionId: null,
      }),
    );

    // Re-render with an active grant to test per-tool selection and approval policy
    const activeGrant: AgentToolGrantDTO = {
      id: 'grant-1',
      agentId: 'agent-1',
      agentVersionId: null,
      workspaceId: 'ws-1',
      capabilityType: 'MCP',
      toolKey: 'slack',
      connectionScope: 'USER_DELEGATED',
      connectionId: null,
      allowedToolNames: [],
      requiresApproval: false,
      isEnabled: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    rerender(
      <Wrapper>
        <AgentToolConfig
          agentId="agent-1"
          grants={[activeGrant]}
          onCreateGrant={onCreateGrant}
          onUpdateGrant={onUpdateGrant}
          onDeleteGrant={onDeleteGrant}
        />
      </Wrapper>,
    );

    // Switch approval policy to "Require approval for all tools"
    const requireAllRadio = screen.getByLabelText(/Require approval for all tools/i);
    await user.click(requireAllRadio);
    expect(onUpdateGrant).toHaveBeenCalledWith('grant-1', { requiresApproval: true });

    // Expand Allowed Tools
    const expandBtn = screen.getByRole('button', { name: /Allowed Tools/i });
    await user.click(expandBtn);

    await waitFor(() => {
      expect(screen.getByText('Read Channel')).toBeInTheDocument();
    });

    // Uncheck "Post Message" -> should update allowedToolNames with remaining tools
    const postCheckbox = screen.getByRole('checkbox', { name: /Post Message/i });
    await user.click(postCheckbox);

    expect(onUpdateGrant).toHaveBeenCalledWith('grant-1', {
      allowedToolNames: ['slack_read_channel', 'slack_admin_archive'],
    });
  });
});

describe('HITL Approval Edit & Approve flow & ApprovalInbox', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('supports Edit & Approve with edited JSON parameters in ApprovalCard', async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn();
    const futureExpiry = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    render(
      <I18nProvider>
        <ApprovalCard
          approvalId="appr-1"
          toolName="slack_post_message"
          connectorName="Slack"
          targetSummary="#engineering"
          parameters={{ channel: '#engineering', text: 'Original message' }}
          expiresAt={futureExpiry}
          status="PENDING"
          onResolve={onResolve}
        />
      </I18nProvider>,
    );

    expect(screen.getByText('slack_post_message')).toBeInTheDocument();
    expect(screen.getByText('Slack')).toBeInTheDocument();
    expect(screen.getByText('#engineering')).toBeInTheDocument();
    expect(screen.getByTestId('approval-countdown')).toHaveTextContent(/Expires in/i);

    // Click Edit & Approve to enter edit mode
    await user.click(screen.getByRole('button', { name: /Edit & Approve/i }));

    const editor = screen.getByLabelText('Edit parameters JSON');
    fireEvent.change(editor, {
      target: { value: JSON.stringify({ channel: '#general', text: 'Edited message' }) },
    });

    await user.click(screen.getByRole('button', { name: /Confirm Edit & Approve/i }));

    expect(onResolve).toHaveBeenCalledWith('appr-1', 'EDIT_APPROVE', {
      channel: '#general',
      text: 'Edited message',
    });
  });

  it('loads pending approvals in ApprovalInbox and resolves via chatApi.approve', async () => {
    const user = userEvent.setup();
    const pendingItem: AgentApprovalDTO = {
      id: 'appr-inbox-1',
      workspaceId: 'ws-1',
      runId: 'run-1',
      conversationId: 'chat-1',
      agentVersionId: 'ver-1',
      userId: 'user-1',
      toolName: 'slack_post_message',
      connectorName: 'Slack',
      targetSummary: '#announcements',
      connectionId: 'conn-1',
      interruptId: 'int-1',
      parameters: { channel: '#announcements', text: 'Hello team' },
      status: 'PENDING',
      resolvedByUserId: null,
      resolvedAt: null,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    vi.spyOn(approvalApi, 'listPending').mockResolvedValue([pendingItem]);
    const approveSpy = vi
      .spyOn(chatApi, 'approve')
      .mockResolvedValue(undefined);

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <ApprovalInbox open={true} onOpenChange={vi.fn()} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('slack_post_message')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Approve$/i }));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith(
        {
          approvalId: 'appr-inbox-1',
          approved: true,
          action: 'APPROVE',
          editedParameters: {},
        },
        expect.any(Object),
        undefined,
      );
    });
  });
});
