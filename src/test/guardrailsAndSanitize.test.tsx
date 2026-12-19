import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '../components/ui/tooltip';

vi.mock('../components/ui/PageHeader', () => ({
  default: ({ title, description }: { title: string; description?: string }) => (
    <header>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  ),
}));

const { mockAuthState, mockGuardrailsApi, mockKbApi, mockCrawlerApi, mockAgentApi } =
  vi.hoisted(() => ({
    mockAuthState: {
      isLoaded: true,
      isSignedIn: true,
      hasPendingSession: false,
      sessionStatus: 'active',
      userId: 'user-1',
      orgId: 'org-1',
      orgRole: 'org:admin' as string | null,
      orgPermissions: [],
      isOrganization: true,
      user: null,
      token: 'test-token',
      getToken: vi.fn(async () => 'test-token'),
      signOut: vi.fn(async () => {}),
      openUserProfile: vi.fn(),
    },
    mockGuardrailsApi: {
      getConfig: vi.fn(),
      listPolicies: vi.fn(),
      updatePolicy: vi.fn(),
      updateProvider: vi.fn(),
      listEvents: vi.fn(),
      getStats: vi.fn(),
      listApprovals: vi.fn(),
      resolveApproval: vi.fn(),
    },
    mockKbApi: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      createWithCrawler: vi.fn(),
      startCrawl: vi.fn(),
      cancelCrawl: vi.fn(),
      listCrawlRuns: vi.fn(),
      update: vi.fn(),
      archive: vi.fn(),
      listDocuments: vi.fn(),
      ingestText: vi.fn(),
      deleteDocument: vi.fn(),
      testRetrieval: vi.fn(),
    },
    mockCrawlerApi: {
      getAll: vi.fn(),
      getMetrics: vi.fn(),
    },
    mockAgentApi: {
      list: vi.fn(),
    },
  }));

vi.mock('@clerk/react', () => ({
  useOrganization: () => ({
    organization: { id: 'org-1', name: 'Test Org' },
    membership: { role: 'org:admin' },
  }),
}));

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => mockAuthState,
}));

vi.mock('../api/guardrails', () => ({
  guardrailsApi: mockGuardrailsApi,
}));

vi.mock('../api/knowledgeBase', () => ({
  kbApi: mockKbApi,
  crawlerApi: mockCrawlerApi,
  crawlRunApi: {
    getRuns: vi.fn(async () => ({ items: [], pagination: { total: 0, page: 1, limit: 10, totalPages: 0 } })),
  },
}));

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>();
  return {
    ...actual,
    agentApi: mockAgentApi,
    kbApi: mockKbApi,
  };
});

vi.mock('../store', () => ({
  useChatStore: () => ({
    chatList: [],
    isLoadingChatList: false,
    fetchChatList: vi.fn(),
    deleteChat: vi.fn(),
  }),
}));

import { sanitizeInput, sanitizeHtml, sanitizeRecord } from '../utils/sanitize';
import { isOrgAdmin } from '../utils/agentHelpers';
import OrgAdminRoute from '../components/auth/OrgAdminRoute';
import { SidebarNav } from '../layouts/SidebarNav';
import KnowledgeBasePage from '../pages/KnowledgeBasePage';
import GuardrailsPage from '../pages/GuardrailsPage';
import { CreateCrawlerModal } from '../components/crawler/CreateCrawlerModal';
import { KnowledgeBaseDetailPanel } from '../components/knowledge-base/KnowledgeBaseDetailPanel';
import { I18nProvider } from '../i18n/I18nProvider';

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  const queryClient = createTestQueryClient();
  return render(
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  );
}

describe('Sanitization Utilities (DOMPurify)', () => {
  it('strips HTML tags and scripts from plain-text input', () => {
    expect(sanitizeInput('<script>alert("xss")</script>Hello World')).toBe('Hello World');
    expect(sanitizeInput('<img src=x onerror=alert(1)>Safe')).toBe('Safe');
    expect(sanitizeInput('  <b>Test</b>  ')).toBe('Test');
  });

  it('sanitizes dangerous HTML while keeping safe tags', () => {
    const clean = sanitizeHtml('<p>Hello</p><script>evil()</script>');
    expect(clean).toContain('<p>Hello</p>');
    expect(clean).not.toContain('<script>');
  });

  it('recursively sanitizes string fields in objects', () => {
    const result = sanitizeRecord({
      name: '<script>x</script>KB Name',
      nested: { tag: '<b>tag1</b>' },
      tags: ['<i>a</i>', 'b'],
    });
    expect(result).toEqual({
      name: 'KB Name',
      nested: { tag: 'tag1' },
      tags: ['a', 'b'],
    });
  });
});

describe('Org-Admin Access Control', () => {
  beforeEach(() => {
    mockAuthState.isOrganization = true;
    mockAuthState.orgRole = 'org:admin';
  });

  it('isOrgAdmin returns true only for org:admin inside an organization', () => {
    expect(isOrgAdmin({ isOrganization: true, orgRole: 'org:admin' })).toBe(true);
    expect(isOrgAdmin({ isOrganization: true, orgRole: 'org:member' })).toBe(false);
    expect(isOrgAdmin({ isOrganization: false, orgRole: 'org:admin' })).toBe(false);
  });

  it('OrgAdminRoute allows org:admin and redirects non-admin members', () => {
    const { rerender } = renderWithProviders(
      <Routes>
        <Route path="/" element={<div>Home View</div>} />
        <Route
          path="/guardrails"
          element={
            <OrgAdminRoute>
              <div>Guardrails Admin</div>
            </OrgAdminRoute>
          }
        />
      </Routes>,
      ['/guardrails']
    );
    expect(screen.getByText('Guardrails Admin')).toBeInTheDocument();

    mockAuthState.orgRole = 'org:member';
    rerender(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter initialEntries={['/guardrails']}>
          <Routes>
            <Route path="/" element={<div>Home View</div>} />
            <Route
              path="/guardrails"
              element={
                <OrgAdminRoute>
                  <div>Guardrails Admin</div>
                </OrgAdminRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByText('Home View')).toBeInTheDocument();
  });

  it('SidebarNav shows Guardrails link only to org admins', () => {
    mockAuthState.orgRole = 'org:admin';
    const { unmount } = renderWithProviders(
      <TooltipProvider>
        <SidebarNav />
      </TooltipProvider>
    );
    expect(screen.getByText('Guardrails')).toBeInTheDocument();
    unmount();

    mockAuthState.orgRole = 'org:member';
    renderWithProviders(
      <TooltipProvider>
        <SidebarNav />
      </TooltipProvider>
    );
    expect(screen.queryByText('Guardrails')).not.toBeInTheDocument();
  });
});

describe('KnowledgeBasePage Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCrawlerApi.getAll.mockResolvedValue([]);
    mockKbApi.list.mockResolvedValue([
      {
        id: 'kb-1',
        scope: 'WORKSPACE',
        workspaceId: 'org-1',
        ownerUserId: 'user-1',
        name: 'Security Docs',
        description: 'Internal security guidelines',
        qdrantCollection: 'kb_security_docs',
        retrievalDefaults: { topK: 5, scoreThreshold: 0.5 },
        status: 'ACTIVE',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        _count: { documents: 3, crawlers: 1 },
      },
    ]);
    mockKbApi.getById.mockResolvedValue({
      id: 'kb-1',
      scope: 'WORKSPACE',
      workspaceId: 'org-1',
      ownerUserId: 'user-1',
      name: 'Security Docs',
      description: 'Internal security guidelines',
      qdrantCollection: 'kb_security_docs',
      retrievalDefaults: { topK: 5, scoreThreshold: 0.5 },
      status: 'ACTIVE',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      _count: { documents: 3, crawlers: 1 },
    });
    mockKbApi.listDocuments.mockResolvedValue([]);
    mockKbApi.listCrawlRuns.mockResolvedValue([]);
    mockKbApi.testRetrieval.mockResolvedValue([
      {
        content: 'Always sanitize user inputs.',
        score: 0.92,
        title: 'XSS Prevention',
        trustLevel: 'TRUSTED',
        provenanceSource: 'workspace-doc',
        scanStatus: 'VERIFIED_CLEAN',
        untrustedData: false,
      },
    ]);
  });

  it('lists knowledge bases, opens detail panel, and runs guardrail-verified retrieval test', async () => {
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeBasePage />);

    await waitFor(() => {
      expect(screen.getByText('Security Docs')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Security Docs'));

    await waitFor(() => {
      expect(screen.getByText('Guardrail-Verified Retrieval Test')).toBeInTheDocument();
    });

    const queryInput = screen.getByPlaceholderText(/Enter a test query/i);
    await user.type(queryInput, '<script>alert(1)</script>XSS prevention');
    await user.click(screen.getByRole('button', { name: 'Test Retrieval' }));

    await waitFor(() => {
      expect(mockKbApi.testRetrieval).toHaveBeenCalledWith('kb-1', {
        query: 'XSS prevention',
        topK: 5,
      });
      expect(screen.getByText('VERIFIED_CLEAN')).toBeInTheDocument();
      expect(screen.getByText('TRUSTED')).toBeInTheDocument();
    });
  });

  it('CreateCrawlerModal toggles Sitemap URL / Paste Sitemap XML, defaults autoStart to false, and calls createWithCrawler', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();
    mockKbApi.createWithCrawler.mockResolvedValue({
      knowledgeBase: { id: 'kb-new', name: 'XML KB' },
      crawler: { id: 'cr-1' },
    });

    renderWithProviders(
      <CreateCrawlerModal
        open={true}
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
      />
    );

    await user.type(screen.getByLabelText(/Knowledge Base Name/i), 'XML KB');
    const autoStartCheckbox = screen.getByLabelText(/Auto-start crawl immediately/i) as HTMLInputElement;
    expect(autoStartCheckbox.checked).toBe(false);

    await user.click(screen.getByRole('tab', { name: /Paste Sitemap XML/i }));
    const xmlArea = screen.getByPlaceholderText(/<urlset/i);
    await user.type(xmlArea, '<urlset><url><loc>https://example.com</loc></url></urlset>');
    await user.click(autoStartCheckbox);

    await user.click(screen.getByRole('button', { name: /Create Knowledge Base/i }));

    await waitFor(() => {
      expect(mockKbApi.createWithCrawler).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'XML KB',
          sitemapXml: '<urlset><url><loc>https://example.com</loc></url></urlset>',
          autoStart: true,
        })
      );
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ knowledgeBase: { id: 'kb-new', name: 'XML KB' } })
      );
    });
  });

  it('KnowledgeBaseDetailPanel triggers unified startCrawl/cancelCrawl and displays crawl run history', async () => {
    const user = userEvent.setup();
    mockKbApi.getById.mockResolvedValue({
      id: 'kb-1',
      scope: 'WORKSPACE',
      workspaceId: 'org-1',
      ownerUserId: 'user-1',
      name: 'Docs KB',
      description: 'Crawled docs',
      qdrantCollection: 'kb_docs',
      retrievalDefaults: { topK: 5, scoreThreshold: 0.5 },
      status: 'ACTIVE',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      _count: { documents: 2, crawlers: 1 },
      crawlers: [
        {
          id: 'cr-1',
          name: 'Docs Crawler',
          sitemapUrl: 'https://docs.example.com/sitemap.xml',
          isRunning: false,
        },
      ],
    });
    mockKbApi.listCrawlRuns.mockResolvedValue([
      {
        id: 'run-1',
        crawlerId: 'cr-1',
        status: 'COMPLETED',
        totalPages: 12,
        discoveredPages: 12,
        queuedPages: 0,
        processingPages: 0,
        fetchedPages: 11,
        cleanedPages: 10,
        skippedPages: 1,
        failedPages: 1,
        totalChunks: 45,
        embeddedChunks: 45,
        storedChunks: 45,
        storageUsedBytes: 2048,
        averageFetchTimeMs: 120,
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:01:00Z',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:01:00Z',
      },
    ]);
    mockKbApi.startCrawl.mockResolvedValue({
      success: true,
      message: 'Started',
      crawlRunId: 'run-2',
      status: 'RUNNING',
    });

    renderWithProviders(
      <KnowledgeBaseDetailPanel kbId="kb-1" onClose={vi.fn()} />
    );

    await waitFor(() => {
      expect(screen.getByText('Website Crawler Source')).toBeInTheDocument();
      expect(screen.getByText('Crawl Run History (1)')).toBeInTheDocument();
      expect(screen.getByText('COMPLETED')).toBeInTheDocument();
      expect(screen.getByText('45')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Full Crawl/i }));
    await waitFor(() => {
      expect(mockKbApi.startCrawl).toHaveBeenCalledWith('kb-1', true);
    });
  });
});

describe('GuardrailsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGuardrailsApi.getConfig.mockResolvedValue({
      enabled: true,
      mode: 'HYBRID',
      azureEndpoint: 'https://example.cognitiveservices.azure.com',
      hasAzureApiKey: true,
      timeoutMs: 5000,
      providers: [
        {
          providerKey: 'azure-prompt-shields',
          enabled: true,
          endpoint: 'https://example.cognitiveservices.azure.com',
          hasApiKey: true,
          timeoutMs: 5000,
        },
      ],
    });
    mockGuardrailsApi.listPolicies.mockResolvedValue([
      {
        id: 'pol-1',
        version: 2,
        policy: { enabled: true, mode: 'HYBRID', blockThreshold: 0.8, approvalThreshold: 0.5 },
        approvalRequiredTools: ['delete_file'],
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    mockGuardrailsApi.getStats.mockResolvedValue({
      totalScans: 42,
      totalEvents: 5,
      blockedCount: 2,
      byRiskLevel: { HIGH: 2, LOW: 3 },
    });
    mockGuardrailsApi.listApprovals.mockResolvedValue([
      {
        id: 'app-1',
        toolName: 'delete_file',
        status: 'PENDING',
        riskLevel: 'HIGH',
        reason: 'Destructive action',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    mockGuardrailsApi.listEvents.mockResolvedValue([
      {
        id: 'evt-1',
        eventType: 'PROMPT_INJECTION',
        riskLevel: 'HIGH',
        blocked: true,
        provider: 'azure-prompt-shields',
        reason: 'Injection detected',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    mockGuardrailsApi.resolveApproval.mockResolvedValue({ id: 'app-1', status: 'APPROVED' });
    mockAgentApi.list.mockResolvedValue([]);
  });

  it('renders guardrails config, stats, approvals, and allows resolving approvals', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuardrailsPage />);

    await waitFor(() => {
      expect(screen.getByText('Guardrails & Security')).toBeInTheDocument();
      expect(screen.getByText('42')).toBeInTheDocument();
      expect(screen.getByText('Configured')).toBeInTheDocument();
      expect(screen.getByText('delete_file')).toBeInTheDocument();
      expect(screen.getByText('PROMPT_INJECTION')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Approve/i }));

    await waitFor(() => {
      expect(mockGuardrailsApi.resolveApproval).toHaveBeenCalledWith('app-1', true);
    });
  });
});
