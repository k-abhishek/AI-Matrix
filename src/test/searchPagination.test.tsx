import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SearchPage from '../pages/SearchPage';
import { searchApi } from '../api';
import { I18nProvider } from '../i18n/I18nProvider';

vi.mock('../components/PromptInput', () => ({
  default: ({
    value,
    onChange,
    onSubmit,
  }: {
    value: string;
    onChange: (v: string) => void;
    onSubmit: (v: string) => void;
  }) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value);
      }}
    >
      <input
        aria-label="Search input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="submit">Search</button>
    </form>
  ),
}));

function renderSearchRoute(initialEntry: string) {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
}

describe('SearchPage pagination and scroll-to-top', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Element.prototype.scrollTo = vi.fn();
  });

  it('calculates pages from data.total (limit 10), navigates pages, and scrolls to top on page/query change', async () => {
    const user = userEvent.setup();
    const searchSpy = vi.spyOn(searchApi, 'search').mockImplementation(async (params) => ({
      query: params.query,
      total: 25,
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      results: [
        {
          id: `res-${params.page ?? 1}`,
          score: 0.9,
          content: `Content for ${params.query} page ${params.page ?? 1}`,
          metadata: {
            title: `Result ${params.query} P${params.page ?? 1}`,
            source: 'web',
          },
        },
      ],
    }));

    renderSearchRoute('/search?q=matrix');

    await waitFor(() => {
      expect(screen.getByText('Result matrix P1')).toBeInTheDocument();
    });

    expect(searchSpy).toHaveBeenCalledWith({
      query: 'matrix',
      limit: 10,
      page: 1,
    });

    // 25 total / 10 per page = 3 pages
    expect(screen.getByRole('link', { name: '1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '2' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '3' })).toBeInTheDocument();

    // Navigate to page 2
    await user.click(screen.getByRole('link', { name: '2' }));

    await waitFor(() => {
      expect(screen.getByText('Result matrix P2')).toBeInTheDocument();
    });
    expect(searchSpy).toHaveBeenLastCalledWith({
      query: 'matrix',
      limit: 10,
      page: 2,
    });
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: 'smooth',
    });

    // Submit a new query -> resets to page 1 and scrolls to top
    const input = screen.getByLabelText('Search input');
    await user.clear(input);
    await user.type(input, 'agents');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(screen.getByText('Result agents P1')).toBeInTheDocument();
    });
    expect(searchSpy).toHaveBeenLastCalledWith({
      query: 'agents',
      limit: 10,
      page: 1,
    });
  });
});
