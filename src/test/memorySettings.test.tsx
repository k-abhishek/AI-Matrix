import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '../components/ui/tooltip';
import UserSettingsPage from '../pages/UserSettingsPage';

vi.mock('../components/ui/PageHeader', () => ({
  default: ({
    title,
    description,
    actions,
  }: {
    title: string;
    description?: string;
    actions?: React.ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {actions}
    </header>
  ),
}));

const { mockMemoryApi, mockAgentApi, mockAuthState } = vi.hoisted(() => ({
  mockAuthState: {
    isLoaded: true,
    isSignedIn: true,
    hasPendingSession: false,
    sessionStatus: 'active',
    userId: 'user-1',
    orgId: 'org-1',
    orgRole: 'org:member',
    orgPermissions: [],
    isOrganization: false,
    user: null,
    token: 'test-token',
    getToken: vi.fn(async () => 'test-token'),
    signOut: vi.fn(async () => {}),
    openUserProfile: vi.fn(),
  },
  mockAgentApi: {
    list: vi.fn(),
  },
  mockMemoryApi: {
    getImportProviders: vi.fn(),
    createImport: vi.fn(),
    listImports: vi.fn(),
    getImportJob: vi.fn(),
    cancelImport: vi.fn(),
    deleteImport: vi.fn(),
    getImportPreview: vi.fn(),
    updateCandidate: vi.fn(),
    approveAllSafe: vi.fn(),
    getPersona: vi.fn(),
    updatePersona: vi.fn(),
    toggleAdaptiveLearning: vi.fn(),
    exportPersona: vi.fn(),
    resetPersona: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => mockAuthState,
}));

vi.mock('../api/agent', () => ({
  agentApi: mockAgentApi,
}));

vi.mock('../api/memory', () => ({
  memoryApi: mockMemoryApi,
  default: mockMemoryApi,
}));

function renderSettingsPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <MemoryRouter>
          <UserSettingsPage />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

describe('My AI Memory Settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockAgentApi.list.mockResolvedValue([
      { id: 'agent-1', name: 'Research Assistant' },
    ]);

    mockMemoryApi.getImportProviders.mockResolvedValue([
      {
        id: 'chatgpt',
        name: 'ChatGPT / OpenAI',
        description: 'OpenAI export archive',
        supportedFormats: ['.zip', '.json'],
        exportInstructions: ['Go to ChatGPT Settings > Data controls > Export data.'],
      },
      {
        id: 'claude',
        name: 'Claude / Anthropic',
        description: 'Anthropic data export',
        supportedFormats: ['.zip', '.json'],
        exportInstructions: ['Go to Claude Settings > Privacy > Export Data.'],
      },
      {
        id: 'gemini',
        name: 'Gemini / Google',
        description: 'Google Takeout Gemini export',
        supportedFormats: ['.zip', '.json', '.txt'],
        exportInstructions: ['Open Google Takeout and select Gemini Apps.'],
      },
      {
        id: 'generic',
        name: 'Generic JSON / MD / TXT',
        description: 'Plain text or JSON notes',
        supportedFormats: ['.json', '.jsonl', '.md', '.txt'],
        exportInstructions: ['Upload your .json, .jsonl, .md, or .txt file directly.'],
      },
    ]);

    mockMemoryApi.listImports.mockResolvedValue([
      {
        importJobId: 'job-1',
        filename: 'chatgpt-export.json',
        provider: 'chatgpt',
        status: 'AWAITING_APPROVAL',
        filesScanned: 3,
        totalCandidates: 12,
        duplicateCount: 2,
        conflictCount: 1,
        rejectedCount: 0,
        importedCount: 4,
        createdAt: '2026-12-14T10:00:00Z',
      },
    ]);

    mockMemoryApi.getImportJob.mockResolvedValue({
      importJobId: 'job-1',
      filename: 'chatgpt-export.json',
      provider: 'chatgpt',
      status: 'AWAITING_APPROVAL',
      filesScanned: 3,
      totalCandidates: 12,
      duplicateCount: 2,
      conflictCount: 1,
      rejectedCount: 0,
      importedCount: 4,
      createdAt: '2026-12-14T10:00:00Z',
    });

    mockMemoryApi.getImportPreview.mockResolvedValue({
      candidates: [
        {
          importId: 'cand-1',
          content: 'Prefers concise TypeScript examples with Vitest unit tests.',
          category: 'response_preferences',
          conflictDecision: 'NEW_MEMORY',
          status: 'PENDING',
          confidence: 0.94,
        },
        {
          importId: 'cand-2',
          content: 'Uses dark mode by default in IDEs.',
          category: 'working_style',
          conflictDecision: 'POTENTIAL_CONFLICT',
          status: 'PENDING',
          existingMemory: 'Prefers light mode during daytime.',
        },
      ],
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
      categories: ['response_preferences', 'working_style'],
    });

    mockMemoryApi.getPersona.mockResolvedValue({
      communicationStyle: 'Direct and technical',
      responsePreferences: 'Concise bullet points',
      workingStyle: 'Test-driven',
      interests: ['React', 'AI Systems'],
      professionalContext: 'Senior Frontend Engineer',
      adaptiveLearningEnabled: true,
      provenance: [
        {
          source: 'chatgpt-import',
          field: 'communicationStyle',
          summary: 'Extracted from 5 conversations',
          confidence: 0.91,
        },
      ],
      updatedAt: '2026-12-14T12:00:00Z',
    });
  });

  it('displays provider instructions without credential inputs and uploads a text file', async () => {
    const user = userEvent.setup();
    mockMemoryApi.createImport.mockResolvedValue({
      importJobId: 'job-new',
      filename: 'notes.md',
      provider: 'claude',
      status: 'AWAITING_APPROVAL',
      filesScanned: 1,
      totalCandidates: 2,
      duplicateCount: 0,
      conflictCount: 0,
      rejectedCount: 0,
      importedCount: 0,
      createdAt: '2026-12-14T12:30:00Z',
    });

    const { container } = renderSettingsPage();

    expect(await screen.findByText('My AI Memory')).toBeInTheDocument();
    expect(
      await screen.findByText('Go to ChatGPT Settings > Data controls > Export data.')
    ).toBeInTheDocument();

    // Ensure no password input is ever rendered
    expect(container.querySelector('input[type="password"]')).toBeNull();

    // Switch provider to Claude
    await user.click(screen.getByRole('button', { name: /Claude \/ Anthropic/i }));
    expect(
      screen.getByText('Go to Claude Settings > Privacy > Export Data.')
    ).toBeInTheDocument();

    // Upload a markdown file
    const fileInput = screen.getByLabelText('Upload memory export file') as HTMLInputElement;
    const mdFile = new File(['# Memory\nLikes clean code.'], 'notes.md', {
      type: 'text/markdown',
    });
    await user.upload(fileInput, mdFile);

    await user.click(screen.getByRole('button', { name: /Start Memory Import/i }));

    await waitFor(() => {
      expect(mockMemoryApi.createImport).toHaveBeenCalledWith({
        filename: 'notes.md',
        provider: 'claude',
        targetAgentId: undefined,
        contentText: '# Memory\nLikes clean code.',
      });
    });
  });

  it('displays import job counts, supports cancel and delete', async () => {
    const user = userEvent.setup();
    mockMemoryApi.cancelImport.mockResolvedValue({
      importJobId: 'job-1',
      filename: 'chatgpt-export.json',
      status: 'CANCELLED',
      filesScanned: 3,
      totalCandidates: 12,
      duplicateCount: 2,
      conflictCount: 1,
      rejectedCount: 0,
      importedCount: 4,
      createdAt: '2026-12-14T10:00:00Z',
    });
    mockMemoryApi.deleteImport.mockResolvedValue({ deleted: true });

    renderSettingsPage();

    expect(await screen.findByText('chatgpt-export.json')).toBeInTheDocument();
    expect(screen.getByText('AWAITING_APPROVAL')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument(); // totalCandidates
    expect(screen.getByText('3')).toBeInTheDocument(); // filesScanned

    await user.click(screen.getByRole('button', { name: /^Cancel$/i }));
    await waitFor(() => {
      expect(mockMemoryApi.cancelImport).toHaveBeenCalledWith('job-1');
    });

    await user.click(screen.getByRole('button', { name: /Delete import chatgpt-export\.json/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    await waitFor(() => {
      expect(mockMemoryApi.deleteImport).toHaveBeenCalledWith('job-1');
    });
  });

  it('reviews, edits, approves, rejects candidates, and approves all safe', async () => {
    const user = userEvent.setup();
    mockMemoryApi.updateCandidate.mockResolvedValue({
      importId: 'cand-1',
      content: 'Updated preference',
      category: 'response_preferences',
      conflictDecision: 'NEW_MEMORY',
      status: 'APPROVED',
    });
    mockMemoryApi.approveAllSafe.mockResolvedValue({
      importJobId: 'job-1',
      approvedCount: 5,
    });

    renderSettingsPage();

    await user.click(await screen.findByRole('button', { name: /Review Candidates/i }));

    expect(
      await screen.findByText('Prefers concise TypeScript examples with Vitest unit tests.')
    ).toBeInTheDocument();
    expect(screen.getByText('Existing memory:')).toBeInTheDocument();

    // Edit candidate 1
    await user.click(screen.getByRole('button', { name: /Edit candidate cand-1/i }));
    const textarea = screen.getByLabelText('Edit candidate content');
    await user.clear(textarea);
    await user.type(textarea, 'Updated preference');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(mockMemoryApi.updateCandidate).toHaveBeenCalledWith('job-1', 'cand-1', {
        action: 'edit',
        content: 'Updated preference',
        category: 'response_preferences',
      });
    });

    // Reject candidate 2
    await user.click(screen.getByRole('button', { name: /Reject candidate cand-2/i }));
    await waitFor(() => {
      expect(mockMemoryApi.updateCandidate).toHaveBeenCalledWith('job-1', 'cand-2', {
        action: 'reject',
        status: 'REJECTED',
      });
    });

    // Approve All Safe
    await user.click(screen.getByRole('button', { name: /Approve All Safe/i }));
    await waitFor(() => {
      expect(mockMemoryApi.approveAllSafe).toHaveBeenCalledWith('job-1');
    });
  });

  it('edits persona, displays provenance, toggles adaptive learning, exports, and resets', async () => {
    const user = userEvent.setup();
    mockMemoryApi.updatePersona.mockResolvedValue({
      communicationStyle: 'Very concise',
      responsePreferences: 'Concise bullet points',
      workingStyle: 'Test-driven',
      interests: ['React', 'AI Systems', 'Rust'],
      professionalContext: 'Senior Frontend Engineer',
      adaptiveLearningEnabled: true,
    });
    mockMemoryApi.toggleAdaptiveLearning.mockResolvedValue({
      communicationStyle: 'Direct and technical',
      responsePreferences: 'Concise bullet points',
      workingStyle: 'Test-driven',
      interests: ['React', 'AI Systems'],
      professionalContext: 'Senior Frontend Engineer',
      adaptiveLearningEnabled: false,
    });
    mockMemoryApi.exportPersona.mockResolvedValue({
      communicationStyle: 'Direct and technical',
    });
    mockMemoryApi.resetPersona.mockResolvedValue({
      communicationStyle: '',
      responsePreferences: '',
      workingStyle: '',
      interests: [],
      professionalContext: '',
      adaptiveLearningEnabled: false,
    });

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:persona-export');
    URL.revokeObjectURL = vi.fn();

    renderSettingsPage();

    await user.click(screen.getByRole('tab', { name: /My AI Persona & Privacy/i }));

    expect(await screen.findByDisplayValue('Direct and technical')).toBeInTheDocument();
    expect(screen.getByText('chatgpt-import')).toBeInTheDocument();

    // Edit communication style & add interest
    const commInput = screen.getByLabelText('Communication Style');
    await user.clear(commInput);
    await user.type(commInput, 'Very concise');

    const interestInput = screen.getByLabelText('Interests & Focus Areas');
    await user.type(interestInput, 'Rust');
    await user.click(screen.getByRole('button', { name: /^Add$/i }));

    await user.click(screen.getByRole('button', { name: /Save Persona/i }));
    await waitFor(() => {
      expect(mockMemoryApi.updatePersona).toHaveBeenCalledWith({
        communicationStyle: 'Very concise',
        responsePreferences: 'Concise bullet points',
        workingStyle: 'Test-driven',
        interests: ['React', 'AI Systems', 'Rust'],
        professionalContext: 'Senior Frontend Engineer',
      });
    });

    // Toggle adaptive learning
    const learningSwitch = screen.getByRole('switch', {
      name: /Toggle adaptive learning/i,
    });
    fireEvent.click(learningSwitch);
    await waitFor(() => {
      expect(mockMemoryApi.toggleAdaptiveLearning).toHaveBeenCalledWith({
        enabled: false,
      });
    });

    // Export persona
    await user.click(screen.getByRole('button', { name: /Export Persona/i }));
    await waitFor(() => {
      expect(mockMemoryApi.exportPersona).toHaveBeenCalled();
    });
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;

    // Reset persona
    await user.click(screen.getByRole('button', { name: /Reset Persona/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Reset/i }));
    await waitFor(() => {
      expect(mockMemoryApi.resetPersona).toHaveBeenCalled();
    });
  });
});
