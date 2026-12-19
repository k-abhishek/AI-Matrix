import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PromptBar from '../components/PromptBar';
import PromptInput from '../components/PromptInput';
import { I18nProvider } from '../i18n/I18nProvider';

const sampleModels = [
  { key: '__default__', name: 'Default Agent', tag: 'Default' },
  { key: 'agent-1', name: 'Indian Legal Research Agent', tag: 'Team' },
];

describe('PromptBar menus and click handling', () => {
  it('opens the plus menu on the first click even when textarea is unfocused', async () => {
    const user = userEvent.setup();
    render(<PromptBar models={sampleModels} selectedModel="__default__" />);

    const textarea = screen.getByRole('textbox', { name: 'Prompt' });
    expect(textarea).not.toHaveFocus();

    const plusBtn = screen.getByRole('button', { name: 'Add files and sources' });
    await user.click(plusBtn);

    expect(screen.getByRole('listbox', { name: 'Sources' })).toBeInTheDocument();
    expect(plusBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(plusBtn);
    expect(screen.queryByRole('listbox', { name: 'Sources' })).not.toBeInTheDocument();
    expect(plusBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the agent dropdown below the selector on the first click when space is available below', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);

    render(<PromptBar models={sampleModels} selectedModel="__default__" />);

    const agentBtn = screen.getByRole('button', { name: 'Select agent' });
    vi.spyOn(agentBtn, 'getBoundingClientRect').mockReturnValue({
      top: 300,
      bottom: 328,
      left: 500,
      right: 620,
      width: 120,
      height: 28,
      x: 500,
      y: 300,
      toJSON: () => ({}),
    });

    await user.click(agentBtn);

    const listbox = screen.getByRole('listbox', { name: 'Agents' });
    expect(listbox).toBeInTheDocument();
    expect(listbox.className).toContain('top-[calc(100%+8px)]');
    expect(listbox.className).toContain('right-0');
    expect(listbox.parentElement).toContainElement(agentBtn);
  });

  it('flips the agent dropdown above the selector when near the bottom of the viewport', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);

    render(<PromptBar models={sampleModels} selectedModel="__default__" />);

    const agentBtn = screen.getByRole('button', { name: 'Select agent' });
    vi.spyOn(agentBtn, 'getBoundingClientRect').mockReturnValue({
      top: 840,
      bottom: 868,
      left: 500,
      right: 620,
      width: 120,
      height: 28,
      x: 500,
      y: 840,
      toJSON: () => ({}),
    });

    await user.click(agentBtn);

    const listbox = screen.getByRole('listbox', { name: 'Agents' });
    expect(listbox.className).toContain('bottom-[calc(100%+8px)]');
    expect(listbox.className).toContain('right-0');
  });

  it('shows the plus menu below the prompt bar on home (/) and above on chat (/chat)', async () => {
    const user = userEvent.setup();
    const renderWithRoute = (initialEntry: string) => {
      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      return render(
        <I18nProvider>
          <QueryClientProvider client={qc}>
            <MemoryRouter initialEntries={[initialEntry]}>
              <PromptInput />
            </MemoryRouter>
          </QueryClientProvider>
        </I18nProvider>
      );
    };

    const home = renderWithRoute('/');
    await user.click(screen.getByRole('button', { name: 'Add files and sources' }));
    const homeMenu = screen.getByRole('listbox', { name: 'Sources' });
    expect(homeMenu.className).toContain('top-[calc(100%+8px)]');
    home.unmount();

    renderWithRoute('/chat/123');
    await user.click(screen.getByRole('button', { name: 'Add files and sources' }));
    const chatMenu = screen.getByRole('listbox', { name: 'Sources' });
    expect(chatMenu.className).toContain('bottom-[calc(100%+8px)]');
  });
});
